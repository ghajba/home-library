import type { IsbnLookupResult } from '../types/book';
import { normalizeIsbn } from './isbn';

interface GoogleVolumeInfo {
  title?: string;
  subtitle?: string;
  authors?: string[];
  publisher?: string;
  publishedDate?: string;
  pageCount?: number;
  language?: string;
  categories?: string[];
  description?: string;
  industryIdentifiers?: Array<{ type: string; identifier: string }>;
  imageLinks?: {
    thumbnail?: string;
    smallThumbnail?: string;
  };
}

interface GoogleBooksResponse {
  items?: Array<{
    volumeInfo?: GoogleVolumeInfo;
  }>;
}

interface OpenLibraryBookData {
  title?: string;
  subtitle?: string;
  authors?: Array<{ name: string }>;
  publishers?: Array<{ name: string }>;
  publish_date?: string;
  number_of_pages?: number;
  subjects?: Array<{ name: string }>;
  cover?: {
    medium?: string;
    large?: string;
    small?: string;
  };
  identifiers?: {
    isbn_13?: string[];
    isbn_10?: string[];
  };
}

function toHttpsUrl(url: string | undefined | null): string | null {
  if (!url) return null;
  return url.replace(/^http:\/\//i, 'https://');
}

function extractYear(dateStr: string | undefined): number | null {
  if (!dateStr) return null;
  const match = dateStr.match(/\b(1[0-9]{3}|20[0-9]{2})\b/);
  return match ? Number(match[1]) : null;
}

async function fetchWithTimeout(url: string, timeoutMs = 6500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function mapGoogleVolume(info: GoogleVolumeInfo, fallbackIsbn: string | null): IsbnLookupResult | null {
  if (!info.title) return null;
  const isbn13 = info.industryIdentifiers?.find((id) => id.type === 'ISBN_13')?.identifier;
  const isbn10 = info.industryIdentifiers?.find((id) => id.type === 'ISBN_10')?.identifier;
  const resolvedIsbn = normalizeIsbn(isbn13 ?? isbn10 ?? fallbackIsbn);

  return {
    isbn: resolvedIsbn,
    title: info.title.trim(),
    subtitle: info.subtitle?.trim() ?? null,
    authors: info.authors?.map((a) => a.trim()).filter(Boolean) ?? [],
    publisher: info.publisher?.trim() ?? null,
    publishedYear: extractYear(info.publishedDate),
    pageCount: typeof info.pageCount === 'number' && info.pageCount > 0 ? info.pageCount : null,
    language: info.language ?? 'hu',
    coverUrl: toHttpsUrl(info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail),
    tags: info.categories?.slice(0, 3).map((c) => c.trim()).filter(Boolean) ?? [],
    notes: info.description ? info.description.slice(0, 400).trim() : null,
    source: 'google',
  };
}

async function fetchGoogleByIsbn(isbn: string): Promise<IsbnLookupResult | null> {
  const res = await fetchWithTimeout(
    `https://www.googleapis.com/books/v1/volumes?q=isbn:${encodeURIComponent(isbn)}`,
  );
  if (!res.ok) return null;
  const data = (await res.json()) as GoogleBooksResponse;
  const info = data.items?.[0]?.volumeInfo;
  if (!info) return null;
  return mapGoogleVolume(info, isbn);
}

async function fetchOpenLibraryByIsbn(isbn: string): Promise<IsbnLookupResult | null> {
  const key = `ISBN:${isbn}`;
  const res = await fetchWithTimeout(
    `https://openlibrary.org/api/books?bibkeys=${encodeURIComponent(key)}&format=json&jscmd=data`,
  );
  if (!res.ok) return null;
  const data = (await res.json()) as Record<string, OpenLibraryBookData>;
  const entry = data[key];
  if (!entry || !entry.title) return null;

  const resolvedIsbn = normalizeIsbn(
    entry.identifiers?.isbn_13?.[0] ?? entry.identifiers?.isbn_10?.[0] ?? isbn,
  );

  return {
    isbn: resolvedIsbn,
    title: entry.title.trim(),
    subtitle: entry.subtitle?.trim() ?? null,
    authors: entry.authors?.map((a) => a.name.trim()).filter(Boolean) ?? [],
    publisher: entry.publishers?.[0]?.name.trim() ?? null,
    publishedYear: extractYear(entry.publish_date),
    pageCount:
      typeof entry.number_of_pages === 'number' && entry.number_of_pages > 0
        ? entry.number_of_pages
        : null,
    language: 'hu',
    coverUrl: toHttpsUrl(entry.cover?.medium ?? entry.cover?.large ?? entry.cover?.small),
    tags: entry.subjects?.slice(0, 3).map((s) => s.name.trim()).filter(Boolean) ?? [],
    notes: null,
    source: 'openlibrary',
  };
}

export async function lookupBookByIsbn(rawIsbn: string): Promise<IsbnLookupResult | null> {
  const isbn = normalizeIsbn(rawIsbn);
  if (!isbn) return null;

  const [googleRes, olRes] = await Promise.allSettled([
    fetchGoogleByIsbn(isbn),
    fetchOpenLibraryByIsbn(isbn),
  ]);

  const google = googleRes.status === 'fulfilled' ? googleRes.value : null;
  const ol = olRes.status === 'fulfilled' ? olRes.value : null;

  if (!google && !ol) return null;
  if (google && !ol) return google;
  if (!google && ol) return ol;

  // Mindkét forrásból megvan: összefésülés a leggazdagabb adatokért
  const g = google!;
  const o = ol!;
  return {
    isbn: g.isbn ?? o.isbn ?? isbn,
    title: g.title || o.title,
    subtitle: g.subtitle ?? o.subtitle,
    authors: g.authors.length > 0 ? g.authors : o.authors,
    publisher: g.publisher ?? o.publisher,
    publishedYear: g.publishedYear ?? o.publishedYear,
    pageCount: g.pageCount ?? o.pageCount,
    language: g.language || o.language,
    coverUrl: g.coverUrl ?? o.coverUrl,
    tags: g.tags.length > 0 ? g.tags : o.tags,
    notes: g.notes ?? o.notes,
    source: 'merged',
  };
}

export async function searchBooksOnline(query: string): Promise<IsbnLookupResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const results: IsbnLookupResult[] = [];
  const seen = new Set<string>();

  try {
    const res = await fetchWithTimeout(
      `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(trimmed)}&maxResults=8`,
    );
    if (res.ok) {
      const data = (await res.json()) as GoogleBooksResponse;
      for (const item of data.items ?? []) {
        if (!item.volumeInfo) continue;
        const mapped = mapGoogleVolume(item.volumeInfo, null);
        if (!mapped) continue;
        const dedupKey = mapped.isbn ?? `${mapped.title.toLowerCase()}::${mapped.authors.join(',')}`;
        if (!seen.has(dedupKey)) {
          seen.add(dedupKey);
          results.push(mapped);
        }
      }
    }
  } catch {
    // Ha a hálózati keresés sikertelen, a gyűjtött eredményekkel térünk vissza
  }

  return results;
}
