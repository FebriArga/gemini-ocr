import type { ExtractionResult } from '$lib/schemas';

export interface ExtractorInput {
  bytes: Uint8Array;
  mime: string;
}

export interface ExtractorOutput {
  result: ExtractionResult;
  raw: string;
  costCents: number;
}

export interface Extractor {
  name: string;
  extract(input: ExtractorInput): Promise<ExtractorOutput>;
}

export class ExtractorInvalidJsonError extends Error {
  raw: string;
  constructor(raw: string, message = 'extractor_invalid_json') {
    super(message);
    this.raw = raw;
  }
}

export class ExtractorTimeoutError extends Error {
  constructor() {
    super('extractor_timeout');
  }
}

export class ExtractorTransientError extends Error {
  status: number | null;
  constructor(status: number | null, message = 'extractor_transient') {
    super(message);
    this.status = status;
  }
}
