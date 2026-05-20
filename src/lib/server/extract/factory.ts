import type { Extractor } from './types';
import { createGeminiExtractor } from './gemini';

export function getExtractor(env: App.Platform['env']): Extractor {
  const choice = (env.EXTRACTOR ?? 'gemini').toLowerCase();
  if (choice === 'gemini') {
    if (!env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY secret is not set');
    }
    return createGeminiExtractor(env.GEMINI_API_KEY, env.GEMINI_MODEL);
  }
  // Tesseract fallback is P2; defer until then.
  throw new Error(`Unknown extractor: ${choice}`);
}
