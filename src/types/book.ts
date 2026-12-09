export type ReadStatus = 'unread' | 'reading' | 'read' | 'wishlist';

export interface Book {
  id: string;
  isbn: string | null;
  title: string;
  subtitle: string | null;
  authors: string[];
  publisher: string | null;
  publishedYear: number | null;
  pageCount: number | null;
  language: string;
  coverUrl: string | null;
  shelfLocation: string | null;
  readStatus: ReadStatus;
  rating: number | null;
  tags: string[];
  notes: string | null;
  lentTo: string | null;
  lentAt: string | null;
  copies: number;
  createdAt: string;
  updatedAt: string;
}

export interface BookInput {
  isbn?: string | null;
  title: string;
  subtitle?: string | null;
  authors: string[];
  publisher?: string | null;
  publishedYear?: number | null;
  pageCount?: number | null;
  language?: string;
  coverUrl?: string | null;
  shelfLocation?: string | null;
  readStatus?: ReadStatus;
  rating?: number | null;
  tags?: string[];
  notes?: string | null;
  lentTo?: string | null;
  lentAt?: string | null;
  copies?: number;
}

export interface IsbnLookupResult {
  isbn: string | null;
  title: string;
  subtitle: string | null;
  authors: string[];
  publisher: string | null;
  publishedYear: number | null;
  pageCount: number | null;
  language: string;
  coverUrl: string | null;
  tags: string[];
  notes: string | null;
  source: 'google' | 'openlibrary' | 'merged';
}

export type SortOrder = 'updated_desc' | 'title_asc' | 'author_asc' | 'year_desc';

export interface BookFilter {
  query: string;
  shelf: string;
  readStatus: ReadStatus | 'all';
  lentOnly: boolean;
  tag: string;
  sortBy: SortOrder;
}

export const READ_STATUS_LABELS: Record<ReadStatus, string> = {
  unread: 'Olvasatlan',
  reading: 'Most olvasom',
  read: 'Elolvasva',
  wishlist: 'Kívánságlista',
};
