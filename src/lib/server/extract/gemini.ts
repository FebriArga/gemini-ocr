import { ExtractionResultSchema, type ExtractionResult } from '$lib/schemas';
import { buildExtractionPrompt } from './prompt';
import {
  ExtractorInvalidJsonError,
  ExtractorTimeoutError,
  ExtractorTransientError,
  type Extractor,
  type ExtractorInput,
  type ExtractorOutput
} from './types';

// Vision-capable Gemini model via the Generative Language API.
// Default: gemini-2.5-flash. Override with env var GEMINI_MODEL
// (e.g. "gemini-2.5-flash-lite", "gemini-flash-latest") if a quota bucket is exhausted.
const DEFAULT_MODEL = 'gemini-2.5-flash';
function endpointFor(model: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}
const TIMEOUT_MS = 30_000;
// Rough cost estimate for Gemini Flash; serves the cost-cap guard, not invoicing.
const COST_PER_DOC_CENTS = 0.3;

function bytesToBase64(bytes: Uint8Array): string {
  // Workers runtime exposes btoa.
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\n?/, '').replace(/```$/, '').trim();
  }
  return trimmed;
}

async function callGemini(
  apiKey: string,
  model: string,
  prompt: string,
  bytes: Uint8Array,
  mime: string,
  signal: AbortSignal
): Promise<string> {
  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: prompt },
          { inlineData: { mimeType: mime, data: bytesToBase64(bytes) } }
        ]
      }
    ],
    generationConfig: {
      temperature: 0,
      responseMimeType: 'application/json'
    }
  };

  const res = await fetch(`${endpointFor(model)}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    if (res.status === 429) {
      throw new ExtractorTransientError(429, `gemini 429 quota: ${text}`);
    }
    if (res.status >= 500) {
      throw new ExtractorTransientError(res.status, `gemini ${res.status}: ${text}`);
    }
    throw new Error(`gemini ${res.status}: ${text}`);
  }

  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  return text;
}

async function withTimeout<T>(p: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), ms);
  try {
    return await p(ac.signal);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ExtractorTimeoutError();
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function parseResult(raw: string): ExtractionResult {
  const stripped = stripJsonFences(raw);
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripped);
  } catch {
    throw new ExtractorInvalidJsonError(raw);
  }
  const result = ExtractionResultSchema.safeParse(parsed);
  if (!result.success) {
    throw new ExtractorInvalidJsonError(raw, 'extractor_schema_invalid');
  }
  return result.data;
}

export function createGeminiExtractor(apiKey: string, model?: string): Extractor {
  const resolvedModel = model ?? DEFAULT_MODEL;
  return {
    name: resolvedModel,
    async extract({ bytes, mime }: ExtractorInput): Promise<ExtractorOutput> {
      const prompt = buildExtractionPrompt();

      // First attempt
      let raw = await withTimeout(
        (signal) => callGemini(apiKey, resolvedModel, prompt, bytes, mime, signal),
        TIMEOUT_MS
      );
      try {
        const result = parseResult(raw);
        return { result, raw, costCents: COST_PER_DOC_CENTS };
      } catch (err) {
        if (!(err instanceof ExtractorInvalidJsonError)) throw err;
        // Reprompt once: model returned non-JSON or schema-invalid.
        const reprompt =
          prompt +
          '\n\nYour previous output was invalid. Return JSON only, no markdown fences, no prose.';
        raw = await withTimeout(
          (signal) => callGemini(apiKey, resolvedModel, reprompt, bytes, mime, signal),
          TIMEOUT_MS
        );
        const result = parseResult(raw); // throws again -> caller catches
        return { result, raw, costCents: COST_PER_DOC_CENTS * 2 };
      }
    }
  };
}
