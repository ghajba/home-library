import type { Book, BookInput, ReadStatus } from '../types/book';
import { normalizeIsbn } from './isbn';
import {
  getCachedBooks,
  putCachedBook,
  removeCachedBook,
  replaceCachedBooks,
} from './localCache';
import { getSupabaseClient } from './supabase';

interface DbBookRow {
  id: string;
  isbn: string | null;
  title: string;
  subtitle: string | null;
  authors: string[] | null;
  publisher: string | null;
  published_year: number | null;
  page_count: number | null;
  language: string | null;
  cover_url: string | null;
  shelf_location: string | null;
  read_status: ReadStatus;
  rating: number | null;
  tags: string[] | null;
  notes: string | null;
  lent_to: string | null;
  lent_at: string | null;
  copies: number | null;
  created_at: string;
  updated_at: string;
}

function rowToBook(row: DbBookRow): Book {
  return {
    id: row.id,
    isbn: row.isbn,
    title: row.title,
    subtitle: row.subtitle,
    authors: row.authors ?? [],
    publisher: row.publisher,
    publishedYear: row.published_year,
    pageCount: row.page_count,
    language: row.language ?? 'hu',
    coverUrl: row.cover_url,
    shelfLocation: row.shelf_location,
    readStatus: row.read_status ?? 'unread',
    rating: row.rating,
    tags: row.tags ?? [],
    notes: row.notes,
    lentTo: row.lent_to,
    lentAt: row.lent_at,
    copies: row.copies ?? 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function inputToRow(input: BookInput) {
  return {
    isbn: normalizeIsbn(input.isbn),
    title: input.title.trim(),
    subtitle: input.subtitle?.trim() || null,
    authors: input.authors.map((a) => a.trim()).filter(Boolean),
    publisher: input.publisher?.trim() || null,
    published_year: input.publishedYear ?? null,
    page_count: input.pageCount ?? null,
    language: input.language?.trim() || 'hu',
    cover_url: input.coverUrl?.trim() || null,
    shelf_location: input.shelfLocation?.trim() || null,
    read_status: input.readStatus ?? 'unread',
    rating: input.rating ?? null,
    tags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean),
    notes: input.notes?.trim() || null,
    lent_to: input.lentTo?.trim() || null,
    lent_at: input.lentTo?.trim() ? input.lentAt || new Date().toISOString().slice(0, 10) : null,
    copies: input.copies && input.copies >= 1 ? input.copies : 1,
  };
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `book-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface LoadBooksResult {
  books: Book[];
  fromOfflineCache: boolean;
}

export async function loadBooks(useSupabase: boolean): Promise<LoadBooksResult> {
  const client = useSupabase ? getSupabaseClient() : null;
  if (!client) {
    const cached = await getCachedBooks();
    return { books: cached, fromOfflineCache: false };
  }

  try {
    const { data, error } = await client
      .from('books')
      .select('*')
      .order('updated_at', { ascending: false });

    if (error) throw error;
    const mapped = (data as DbBookRow[]).map(rowToBook);
    await replaceCachedBooks(mapped);
    return { books: mapped, fromOfflineCache: false };
  } catch (err) {
    // Offline vagy hálózati hiba esetén az IndexedDB gyorsítótárat adjuk vissza
    const cached = await getCachedBooks();
    if (cached.length > 0 || !navigator.onLine) {
      return { books: cached, fromOfflineCache: true };
    }
    throw err;
  }
}

export async function createBook(input: BookInput, useSupabase: boolean): Promise<Book> {
  const client = useSupabase ? getSupabaseClient() : null;
  if (client) {
    const payload = inputToRow(input);
    const { data, error } = await client
      .from('books')
      .insert(payload)
      .select('*')
      .single();
    if (error) throw error;
    const created = rowToBook(data as DbBookRow);
    await putCachedBook(created);
    return created;
  }

  const now = new Date().toISOString();
  const payload = inputToRow(input);
  const localBook: Book = {
    id: generateId(),
    isbn: payload.isbn,
    title: payload.title,
    subtitle: payload.subtitle,
    authors: payload.authors,
    publisher: payload.publisher,
    publishedYear: payload.published_year,
    pageCount: payload.page_count,
    language: payload.language,
    coverUrl: payload.cover_url,
    shelfLocation: payload.shelf_location,
    readStatus: payload.read_status,
    rating: payload.rating,
    tags: payload.tags,
    notes: payload.notes,
    lentTo: payload.lent_to,
    lentAt: payload.lent_at,
    copies: payload.copies,
    createdAt: now,
    updatedAt: now,
  };
  await putCachedBook(localBook);
  return localBook;
}

export async function updateBook(
  id: string,
  input: BookInput,
  existing: Book | undefined,
  useSupabase: boolean,
): Promise<Book> {
  const client = useSupabase ? getSupabaseClient() : null;
  if (client) {
    const payload = inputToRow(input);
    const { data, error } = await client
      .from('books')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    const updated = rowToBook(data as DbBookRow);
    await putCachedBook(updated);
    return updated;
  }

  const now = new Date().toISOString();
  const payload = inputToRow(input);
  const updated: Book = {
    id,
    isbn: payload.isbn,
    title: payload.title,
    subtitle: payload.subtitle,
    authors: payload.authors,
    publisher: payload.publisher,
    publishedYear: payload.published_year,
    pageCount: payload.page_count,
    language: payload.language,
    coverUrl: payload.cover_url,
    shelfLocation: payload.shelf_location,
    readStatus: payload.read_status,
    rating: payload.rating,
    tags: payload.tags,
    notes: payload.notes,
    lentTo: payload.lent_to,
    lentAt: payload.lent_at,
    copies: payload.copies,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await putCachedBook(updated);
  return updated;
}

export async function deleteBook(id: string, useSupabase: boolean): Promise<void> {
  const client = useSupabase ? getSupabaseClient() : null;
  if (client) {
    const { error } = await client.from('books').delete().eq('id', id);
    if (error) throw error;
  }
  await removeCachedBook(id);
}

export async function bulkImportBooks(items: BookInput[], useSupabase: boolean): Promise<Book[]> {
  if (items.length === 0) return [];
  const client = useSupabase ? getSupabaseClient() : null;
  if (client) {
    const rows = items.map(inputToRow);
    const { data, error } = await client.from('books').insert(rows).select('*');
    if (error) throw error;
    const created = (data as DbBookRow[]).map(rowToBook);
    for (const book of created) {
      await putCachedBook(book);
    }
    return created;
  }

  const created: Book[] = [];
  for (const item of items) {
    created.push(await createBook(item, false));
  }
  return created;
}

export function exportBooksToJson(books: Book[]): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      version: 1,
      count: books.length,
      books,
    },
    null,
    2,
  );
}

export function exportBooksToCsv(books: Book[]): string {
  const headers = [
    'title',
    'subtitle',
    'authors',
    'isbn',
    'publisher',
    'publishedYear',
    'pageCount',
    'shelfLocation',
    'readStatus',
    'rating',
    'tags',
    'lentTo',
    'lentAt',
    'copies',
    'notes',
  ];
  const escape = (val: string | number | null | undefined): string => {
    const s = val == null ? '' : String(val);
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const lines = [headers.join(',')];
  for (const b of books) {
    lines.push(
      [
        escape(b.title),
        escape(b.subtitle),
        escape(b.authors.join('; ')),
        escape(b.isbn),
        escape(b.publisher),
        escape(b.publishedYear),
        escape(b.pageCount),
        escape(b.shelfLocation),
        escape(b.readStatus),
        escape(b.rating),
        escape(b.tags.join('; ')),
        escape(b.lentTo),
        escape(b.lentAt),
        escape(b.copies),
        escape(b.notes),
      ].join(','),
    );
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

export function parseImportedJson(raw: string): BookInput[] {
  const parsed = JSON.parse(raw) as unknown;
  const arr = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { books?: unknown }).books)
      ? (parsed as { books: unknown[] }).books
      : null;
  if (!arr) {
    throw new Error('Érvénytelen JSON formátum: könyvek tömbje nem található.');
  }

  return arr
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      isbn: typeof item.isbn === 'string' ? item.isbn : null,
      title: typeof item.title === 'string' && item.title.trim() ? item.title.trim() : 'Névtelen könyv',
      subtitle: typeof item.subtitle === 'string' ? item.subtitle : null,
      authors: Array.isArray(item.authors)
        ? item.authors.filter((a): a is string => typeof a === 'string')
        : typeof item.authors === 'string'
          ? item.authors.split(/[,;]/).map((s) => s.trim()).filter(Boolean)
          : [],
      publisher: typeof item.publisher === 'string' ? item.publisher : null,
      publishedYear: typeof item.publishedYear === 'number' ? item.publishedYear : null,
      pageCount: typeof item.pageCount === 'number' ? item.pageCount : null,
      language: typeof item.language === 'string' ? item.language : 'hu',
      coverUrl: typeof item.coverUrl === 'string' ? item.coverUrl : null,
      shelfLocation: typeof item.shelfLocation === 'string' ? item.shelfLocation : null,
      readStatus:
        item.readStatus === 'unread' ||
        item.readStatus === 'reading' ||
        item.readStatus === 'read' ||
        item.readStatus === 'wishlist'
          ? item.readStatus
          : 'unread',
      rating: typeof item.rating === 'number' ? item.rating : null,
      tags: Array.isArray(item.tags)
        ? item.tags.filter((t): t is string => typeof t === 'string')
        : [],
      notes: typeof item.notes === 'string' ? item.notes : null,
      lentTo: typeof item.lentTo === 'string' ? item.lentTo : null,
      lentAt: typeof item.lentAt === 'string' ? item.lentAt : null,
      copies: typeof item.copies === 'number' ? item.copies : 1,
    }));
}
