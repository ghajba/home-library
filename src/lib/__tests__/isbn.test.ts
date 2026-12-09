import { describe, expect, it } from 'vitest';
import {
  isBookEan13,
  isSameIsbn,
  isbn10To13,
  isValidIsbn,
  normalizeIsbn,
} from '../isbn';

describe('isbn utilities', () => {
  it('validates and converts ISBN-10 to ISBN-13', () => {
    expect(isValidIsbn('0-306-40615-2')).toBe(true);
    expect(isbn10To13('0306406152')).toBe('9780306406157');
    expect(normalizeIsbn('0-306-40615-2')).toBe('9780306406157');
  });

  it('validates Hungarian ISBN-13 barcodes', () => {
    expect(isBookEan13('978-963-07-9789-4')).toBe(true);
    expect(isValidIsbn('9789630797894')).toBe(true);
    expect(isValidIsbn('9789630797895')).toBe(false);
    expect(isBookEan13('5991234567890')).toBe(false);
  });

  it('matches ISBN-10 and ISBN-13 of the same book', () => {
    expect(isSameIsbn('0306406152', '978-0-306-40615-7')).toBe(true);
    expect(isSameIsbn('9789630797894', '9789635093489')).toBe(false);
  });
});
