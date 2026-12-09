/**
 * ISBN normalizáló, ellenőrző és ISBN-10 <-> ISBN-13 konvertáló segédfüggvények.
 */

export function cleanIsbnRaw(raw: string): string {
  return raw.replace(/[^0-9Xx]/g, '').toUpperCase();
}

export function isValidIsbn10(isbn10: string): boolean {
  if (!/^[0-9]{9}[0-9X]$/.test(isbn10)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(isbn10[i]) * (10 - i);
  }
  const last = isbn10[9] === 'X' ? 10 : Number(isbn10[9]);
  sum += last;
  return sum % 11 === 0;
}

export function isValidIsbn13(isbn13: string): boolean {
  if (!/^[0-9]{13}$/.test(isbn13)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(isbn13[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(isbn13[12]);
}

export function isbn10To13(isbn10: string): string | null {
  const cleaned = cleanIsbnRaw(isbn10);
  if (!/^[0-9]{9}[0-9X]$/.test(cleaned)) return null;
  const core = `978${cleaned.slice(0, 9)}`;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(core[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return `${core}${check}`;
}

export function normalizeIsbn(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = cleanIsbnRaw(raw);
  if (!cleaned) return null;
  if (cleaned.length === 10) {
    return isbn10To13(cleaned) ?? cleaned;
  }
  return cleaned;
}

export function isValidIsbn(raw: string): boolean {
  const cleaned = cleanIsbnRaw(raw);
  if (cleaned.length === 13) return isValidIsbn13(cleaned);
  if (cleaned.length === 10) return isValidIsbn10(cleaned);
  return false;
}

export function isBookEan13(code: string): boolean {
  const cleaned = cleanIsbnRaw(code);
  return (
    cleaned.length === 13 &&
    (cleaned.startsWith('978') || cleaned.startsWith('979')) &&
    isValidIsbn13(cleaned)
  );
}

export function isSameIsbn(a: string | null | undefined, b: string | null | undefined): boolean {
  const normA = normalizeIsbn(a);
  const normB = normalizeIsbn(b);
  if (!normA || !normB) return false;
  return normA === normB;
}
