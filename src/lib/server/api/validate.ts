import type { ZodTypeAny, z } from 'zod';
import { errorResponse } from './errors';

export type ValidateResult<T> = { ok: true; data: T } | { ok: false; response: Response };

export async function validateJson<S extends ZodTypeAny>(
  request: Request,
  schema: S
): Promise<ValidateResult<z.infer<S>>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { ok: false, response: errorResponse('validation', 'Body must be JSON') };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: errorResponse('validation', 'Invalid request body', {
        issues: parsed.error.issues
      })
    };
  }
  return { ok: true, data: parsed.data };
}

export function validateQuery<S extends ZodTypeAny>(
  url: URL,
  schema: S
): ValidateResult<z.infer<S>> {
  const raw: Record<string, string> = {};
  for (const [k, v] of url.searchParams.entries()) raw[k] = v;
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: errorResponse('validation', 'Invalid query params', {
        issues: parsed.error.issues
      })
    };
  }
  return { ok: true, data: parsed.data };
}
