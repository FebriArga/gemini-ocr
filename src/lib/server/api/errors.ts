import { json } from '@sveltejs/kit';
import type { ZodIssue } from 'zod';

export type ApiErrorCode =
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'validation'
  | 'unsupported_mime'
  | 'too_large'
  | 'too_many_pages'
  | 'corrupt'
  | 'pdf_encrypted'
  | 'extractor_timeout'
  | 'extractor_invalid_json'
  | 'extractor_transient'
  | 'rate_limited'
  | 'conflict'
  | 'internal';

const STATUS_FOR: Record<ApiErrorCode, number> = {
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  validation: 422,
  unsupported_mime: 400,
  too_large: 400,
  too_many_pages: 400,
  corrupt: 400,
  pdf_encrypted: 400,
  extractor_timeout: 502,
  extractor_invalid_json: 502,
  extractor_transient: 502,
  rate_limited: 429,
  conflict: 409,
  internal: 500
};

export interface ApiErrorBody {
  error: ApiErrorCode;
  message: string;
  issues?: ZodIssue[];
}

export function errorResponse(
  code: ApiErrorCode,
  message?: string,
  opts: { status?: number; issues?: ZodIssue[] } = {}
): Response {
  const body: ApiErrorBody = { error: code, message: message ?? code };
  if (opts.issues) body.issues = opts.issues;
  return json(body, { status: opts.status ?? STATUS_FOR[code] });
}
