import { describe, it, expect } from 'vitest';
import { csvCell, csvLine } from './csv';

describe('csvCell', () => {
  it('plain string', () => expect(csvCell('hello')).toBe('hello'));
  it('null -> empty', () => expect(csvCell(null)).toBe(''));
  it('comma -> quoted', () => expect(csvCell('a,b')).toBe('"a,b"'));
  it('quote -> escaped', () => expect(csvCell('a"b')).toBe('"a""b"'));
  it('newline -> quoted', () => expect(csvCell('a\nb')).toBe('"a\nb"'));
  it('number stays bare', () => expect(csvCell(12.5)).toBe('12.5'));
  it('defuses leading = formula', () => expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`));
  it('defuses leading +', () => expect(csvCell('+SUM(A1)')).toBe(`'+SUM(A1)`));
  it('defuses leading -', () => expect(csvCell('-1+1')).toBe(`'-1+1`));
  it('defuses leading @', () => expect(csvCell('@cmd')).toBe(`'@cmd`));
  it('does not defuse negative number', () => expect(csvCell(-1.5)).toBe('-1.5'));
});

describe('csvLine', () => {
  it('joins with crlf', () => {
    expect(csvLine(['a', 'b', null, 1])).toBe('a,b,,1\r\n');
  });
});
