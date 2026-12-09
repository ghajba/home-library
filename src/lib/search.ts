import type { Book, BookFilter } from '../types/book';
import { cleanIsbnRaw, isSameIsbn } from './isbn';

/**
 * Ékezet- és kis/nagybetű-független szövegnormalizálás gyors mobil kereséshez.
 */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function matchesBookQuery(book: Book, rawQuery: string): boolean {
  const trimmed = rawQuery.trim();
  if (!trimmed) return true;

  const cleanedQuery = cleanIsbnRaw(trimmed);
  if (cleanedQuery.length >= 10 && book.isbn && isSameIsbn(book.isbn, cleanedQuery)) {
    return true;
  }

  const tokens = normalizeText(trimmed).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;

  const haystack = normalizeText(
    [
      book.title,
      book.subtitle ?? '',
      book.authors.join(' '),
      book.isbn ?? '',
      book.publisher ?? '',
      book.shelfLocation ?? '',
      book.tags.join(' '),
      book.lentTo ?? '',
      book.notes ?? '',
    ].join(' '),
  );

  return tokens.every((token) => haystack.includes(token));
}

export function filterAndSortBooks(books: Book[], filter: BookFilter): Book[] {
  const filtered = books.filter((book) => {
    if (!matchesBookQuery(book, filter.query)) return false;
    if (filter.shelf && filter.shelf !== 'all') {
      if (filter.shelf === '__unassigned__') {
        if (book.shelfLocation && book.shelfLocation.trim() !== '') return false;
      } else if ((book.shelfLocation ?? '') !== filter.shelf) {
        return false;
      }
    }
    if (filter.readStatus !== 'all' && book.readStatus !== filter.readStatus) {
      return false;
    }
    if (filter.lentOnly && (!book.lentTo || book.lentTo.trim() === '')) {
      return false;
    }
    if (filter.tag && filter.tag !== 'all' && !book.tags.includes(filter.tag)) {
      return false;
    }
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (filter.sortBy) {
      case 'title_asc':
        return a.title.localeCompare(b.title, 'hu');
      case 'author_asc': {
        const authA = a.authors[0] ?? 'zzz';
        const authB = b.authors[0] ?? 'zzz';
        return authA.localeCompare(authB, 'hu') || a.title.localeCompare(b.title, 'hu');
      }
      case 'year_desc':
        return (b.publishedYear ?? 0) - (a.publishedYear ?? 0) || a.title.localeCompare(b.title, 'hu');
      case 'updated_desc':
      default:
        return b.updatedAt.localeCompare(a.updatedAt);
    }
  });
  return sorted;
}

export function findDuplicateBooks(books: Book[], isbn: string | null | undefined, title?: string): Book[] {
  const matches: Book[] = [];
  if (isbn) {
    for (const book of books) {
      if (isSameIsbn(book.isbn, isbn)) {
        matches.push(book);
      }
    }
  }
  if (matches.length === 0 && title && title.trim().length >= 3) {
    const normTitle = normalizeText(title);
    for (const book of books) {
      if (normalizeText(book.title) === normTitle) {
        matches.push(book);
      }
    }
  }
  return matches;
}
