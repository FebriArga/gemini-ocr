import { describe, it, expect } from 'vitest';
import { bucketConfidence, computeDocConfidence } from './confidence';

describe('bucketConfidence', () => {
  it('null -> low + needsReview', () => {
    expect(bucketConfidence(null)).toEqual({ bucket: 'low', needsReview: true });
  });
  it('0.49 -> low', () => {
    expect(bucketConfidence(0.49)).toEqual({ bucket: 'low', needsReview: true });
  });
  it('0.5 -> medium', () => {
    expect(bucketConfidence(0.5)).toEqual({ bucket: 'medium', needsReview: false });
  });
  it('0.84 -> medium', () => {
    expect(bucketConfidence(0.84)).toEqual({ bucket: 'medium', needsReview: false });
  });
  it('0.85 -> high', () => {
    expect(bucketConfidence(0.85)).toEqual({ bucket: 'high', needsReview: false });
  });
  it('1.0 -> high', () => {
    expect(bucketConfidence(1.0)).toEqual({ bucket: 'high', needsReview: false });
  });
});

describe('computeDocConfidence', () => {
  it('returns 0 for all nulls and empty items', () => {
    const m = new Map<any, number | null>([
      ['vendor', null],
      ['total', null],
      ['invoice_date', null],
      ['currency', null]
    ]);
    expect(computeDocConfidence(m, [])).toBe(0);
  });
  it('hits 1 when everything is perfect', () => {
    const m = new Map<any, number | null>([
      ['vendor', 1],
      ['total', 1],
      ['invoice_date', 1],
      ['currency', 1]
    ]);
    expect(computeDocConfidence(m, [1, 1])).toBeCloseTo(1, 5);
  });
});
