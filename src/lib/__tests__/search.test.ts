import { describe, expect, it } from 'vitest';
import type { Book } from '../../types/book';
import { filterAndSortBooks, findDuplicateBooks, normalizeText } from '../search';

const BOOKS: Book[] = [
  {
    id: '1',
    isbn: '9789635093489',
    title: 'A Gyűrűk Ura',
    subtitle: 'A Gyűrű Szövetsége',
    authors: ['J. R. R. Tolkien'],
    publisher: 'Európa',
    publishedYear: 2020,
    pageCount: 612,
    language: 'hu',
    coverUrl: null,
    shelfLocation: 'Nappali · 2. polc',
    readStatus: 'reading',
    rating: 5,
    tags: ['fantasy'],
    notes: 'Göncz Árpád fordítása',
    lentTo: null,
    lentAt: null,
    copies: 1,
    createdAt: '2026-01-01T10:00:00Z',
    updatedAt: '2026-01-02T10:00:00Z',
  },
  {
    id: '2',
    isbn: '9789632449036',
    title: 'Dűne',
    subtitle: null,
    authors: ['Frank Herbert'],
    publisher: 'Gabo',
    publishedYear: 2019,
    pageCount: 688,
    language: 'hu',
    coverUrl: null,
    shelfLocation: 'Dolgozószoba',
    readStatus: 'read',
    rating: 5,
    tags: ['sci-fi'],
    notes: null,
    lentTo: 'Péter',
    lentAt: '2026-11-18',
    copies: 1,
    createdAt: '2026-01-01T10:00:00Z',
    updatedAt: '2026-01-03T10:00:00Z',
  },
];

describe('search and filter utilities', () => {
  it('strips Hungarian accents during normalization', () => {
    expect(normalizeText('A Gyűrűk Ura – Árvíztűrő')).toBe('a gyuruk ura – arvizturo');
  });

  it('finds books without accents and across fields', () => {
    const res = filterAndSortBooks(BOOKS, {
      query: 'gyuruk tolkien',
      shelf: 'all',
      readStatus: 'all',
      lentOnly: false,
      tag: 'all',
      sortBy: 'updated_desc',
    });
    expect(res.map((b) => b.id)).toEqual(['1']);
  });

  it('filters lent books and shelves accurately', () => {
    const res = filterAndSortBooks(BOOKS, {
      query: '',
      shelf: 'all',
      readStatus: 'all',
      lentOnly: true,
      tag: 'all',
      sortBy: 'title_asc',
    });
    expect(res.map((b) => b.id)).toEqual(['2']);
  });

  it('detects duplicates by ISBN or exact normalized title', () => {
    expect(findDuplicateBooks(BOOKS, '978-963-244-903-6')).toHaveLength(1);
    expect(findDuplicateBooks(BOOKS, null, 'a gyuruk ura')).toHaveLength(1);
    expect(findDuplicateBooks(BOOKS, '9789630000000', 'Másik könyv')).toHaveLength(0);
  });
});
