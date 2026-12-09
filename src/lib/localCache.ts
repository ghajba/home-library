import { openDB, type IDBPDatabase } from 'idb';
import type { Book } from '../types/book';

const DB_NAME = 'konyvespolc-db';
const DB_VERSION = 1;
const STORE_BOOKS = 'books';

interface KonyvespolcDb {
  books: {
    key: string;
    value: Book;
  };
}

let dbPromise: Promise<IDBPDatabase<KonyvespolcDb>> | null = null;

function getDb(): Promise<IDBPDatabase<KonyvespolcDb>> {
  if (!dbPromise) {
    dbPromise = openDB<KonyvespolcDb>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_BOOKS)) {
          db.createObjectStore(STORE_BOOKS, { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function getCachedBooks(): Promise<Book[]> {
  try {
    const db = await getDb();
    return await db.getAll(STORE_BOOKS);
  } catch {
    return [];
  }
}

export async function replaceCachedBooks(books: Book[]): Promise<void> {
  try {
    const db = await getDb();
    const tx = db.transaction(STORE_BOOKS, 'readwrite');
    await tx.store.clear();
    for (const book of books) {
      await tx.store.put(book);
    }
    await tx.done;
  } catch {
    // IndexedDB hiba esetén (pl. privát böngésző) némán továbblépünk
  }
}

export async function putCachedBook(book: Book): Promise<void> {
  try {
    const db = await getDb();
    await db.put(STORE_BOOKS, book);
  } catch {
    // no-op
  }
}

export async function removeCachedBook(id: string): Promise<void> {
  try {
    const db = await getDb();
    await db.delete(STORE_BOOKS, id);
  } catch {
    // no-op
  }
}

export async function clearCachedBooks(): Promise<void> {
  try {
    const db = await getDb();
    await db.clear(STORE_BOOKS);
  } catch {
    // no-op
  }
}
