const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function csvCell(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return '';
  let s = typeof v === 'number' ? String(v) : v;
  // Defuse formula injection: Excel/Sheets parse leading =,+,-,@ as formulas.
  // Prefix with an apostrophe so the cell renders as literal text.
  if (typeof v === 'string' && FORMULA_PREFIX.test(s)) s = `'${s}`;
  if (/[,"\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function csvLine(values: (string | number | null | undefined)[]): string {
  return values.map(csvCell).join(',') + '\r\n';
}

export const CSV_BOM = '﻿';
