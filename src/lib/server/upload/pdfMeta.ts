/**
 * Lightweight PDF metadata sniffer.
 * Avoids loading pdf.js (heavy WASM) at the upload step — we only need page count
 * and an encrypted-flag check to gate uploads. Full rasterization happens later
 * in the extractor pipeline if needed.
 */

export interface PdfMeta {
  pageCount: number;
  encrypted: boolean;
}

const TEXT_DECODER = new TextDecoder('latin1');

export function readPdfMeta(bytes: Uint8Array): PdfMeta {
  // Latin1 decode is safe enough for the structural keywords we need.
  const text = TEXT_DECODER.decode(bytes);

  const encrypted = /\/Encrypt\s+\d+\s+\d+\s+R/.test(text);

  // Count "/Type /Page" entries (not "/Pages"). Two patterns are common:
  //   /Type /Page <whitespace or non-letter>
  //   /Type/Page<EOL>
  // Negative lookahead to exclude "/Pages".
  const pageMatches = text.match(/\/Type\s*\/Page(?![a-zA-Z])/g);
  const pageCount = pageMatches ? pageMatches.length : 0;

  return { pageCount, encrypted };
}
