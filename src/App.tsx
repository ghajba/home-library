import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Library,
  Plus,
  ScanBarcode,
  Search,
  Settings,
  SlidersHorizontal,
  WifiOff,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { BarcodeScanner } from './components/BarcodeScanner';
import { BookCard } from './components/BookCard';
import { BookDetailModal } from './components/BookDetailModal';
import { BookFormModal } from './components/BookFormModal';
import { SettingsView } from './components/SettingsView';
import { ShelvesAndLoansView } from './components/ShelvesAndLoansView';
import { isLocalSessionUnlocked } from './lib/auth';
import { SAMPLE_BOOKS } from './lib/sampleBooks';
import { filterAndSortBooks, findDuplicateBooks } from './lib/search';
import {
  bulkImportBooks,
  createBook,
  deleteBook,
  loadBooks,
  updateBook,
} from './lib/storage';
import { getSupabaseClient, resolveSupabaseConfig } from './lib/supabase';
import {
  READ_STATUS_LABELS,
  type Book,
  type BookFilter,
  type BookInput,
  type SortOrder,
} from './types/book';

type TabKey = 'catalog' | 'scan' | 'shelves' | 'settings';

export function App() {
  const [hasSupabaseConfig, setHasSupabaseConfig] = useState(() =>
    Boolean(resolveSupabaseConfig()),
  );
  const [supabaseUserEmail, setSupabaseUserEmail] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(() => !resolveSupabaseConfig());
  const [forceLocalMode, setForceLocalMode] = useState(false);
  const [pinUnlocked, setPinUnlocked] = useState(() => isLocalSessionUnlocked());

  const [tab, setTab] = useState<TabKey>('catalog');
  const [books, setBooks] = useState<Book[]>([]);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [fromOfflineCache, setFromOfflineCache] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filter, setFilter] = useState<BookFilter>({
    query: '',
    shelf: 'all',
    readStatus: 'all',
    lentOnly: false,
    tag: 'all',
    sortBy: 'updated_desc',
  });
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [formPrefill, setFormPrefill] = useState<Partial<BookInput> | null>(null);

  const useSupabase = hasSupabaseConfig && !forceLocalMode && Boolean(supabaseUserEmail);

  // Supabase auth figyelése
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;

    let active = true;
    void client.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSupabaseUserEmail(data.session?.user?.email ?? null);
      setAuthChecked(true);
    });

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      setSupabaseUserEmail(session?.user?.email ?? null);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [hasSupabaseConfig]);

  const refreshBooks = useCallback(async () => {
    setLoadingBooks(true);
    setLoadError(null);
    try {
      const res = await loadBooks(useSupabase);
      setBooks(res.books);
      setFromOfflineCache(res.fromOfflineCache);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Nem sikerült betölteni a könyveket.',
      );
    } finally {
      setLoadingBooks(false);
    }
  }, [useSupabase]);

  useEffect(() => {
    if (!authChecked) return;
    if (hasSupabaseConfig && !forceLocalMode && !supabaseUserEmail) return;
    if (!pinUnlocked) return;
    let active = true;
    void loadBooks(useSupabase)
      .then((res) => {
        if (!active) return;
        setBooks(res.books);
        setFromOfflineCache(res.fromOfflineCache);
        setLoadError(null);
        setLoadingBooks(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : 'Nem sikerült betölteni a könyveket.',
        );
        setLoadingBooks(false);
      });
    return () => {
      active = false;
    };
  }, [authChecked, hasSupabaseConfig, forceLocalMode, supabaseUserEmail, pinUnlocked, useSupabase]);

  const knownShelves = useMemo(() => {
    const set = new Set<string>();
    for (const b of books) {
      if (b.shelfLocation?.trim()) set.add(b.shelfLocation.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'hu'));
  }, [books]);

  const knownTags = useMemo(() => {
    const set = new Set<string>();
    for (const b of books) {
      for (const t of b.tags) {
        if (t.trim()) set.add(t.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'hu'));
  }, [books]);

  const visibleBooks = useMemo(() => filterAndSortBooks(books, filter), [books, filter]);

  async function handleSaveBook(input: BookInput, existingId?: string) {
    if (existingId) {
      const existing = books.find((b) => b.id === existingId);
      const updated = await updateBook(existingId, input, existing, useSupabase);
      setBooks((prev) => prev.map((b) => (b.id === existingId ? updated : b)));
      if (selectedBook?.id === existingId) setSelectedBook(updated);
      return;
    }

    const created = await createBook(input, useSupabase);
    setBooks((prev) => [created, ...prev]);
  }

  async function handleQuickSaveFromScanner(input: BookInput): Promise<Book> {
    const created = await createBook(input, useSupabase);
    setBooks((prev) => [created, ...prev]);
    return created;
  }

  async function handleDeleteBook(book: Book) {
    await deleteBook(book.id, useSupabase);
    setBooks((prev) => prev.filter((b) => b.id !== book.id));
    setSelectedBook(null);
  }

  async function handleImportBooks(items: BookInput[]): Promise<number> {
    const freshItems = items.filter(
      (item) => findDuplicateBooks(books, item.isbn, item.title).length === 0,
    );
    if (freshItems.length === 0) return 0;
    const created = await bulkImportBooks(freshItems, useSupabase);
    setBooks((prev) => [...created, ...prev]);
    return created.length;
  }

  async function handleLoadSampleBooks() {
    await handleImportBooks(SAMPLE_BOOKS);
  }

  async function handleSignOut() {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    setSupabaseUserEmail(null);
    setForceLocalMode(false);
  }

  if (!authChecked) {
    return (
      <div className="min-h-dvh bg-[#faf7f2] flex items-center justify-center text-sm text-stone-500">
        Könyvtár betöltése...
      </div>
    );
  }

  if (hasSupabaseConfig && !forceLocalMode && !supabaseUserEmail) {
    return (
      <AuthGate
        mode="supabase-login"
        onAuthenticated={() => setForceLocalMode(false)}
        onUseLocalOffline={() => setForceLocalMode(true)}
      />
    );
  }

  if (!pinUnlocked) {
    return <AuthGate mode="local-pin" onAuthenticated={() => setPinUnlocked(true)} />;
  }

  const activeFilterCount =
    (filter.shelf !== 'all' ? 1 : 0) +
    (filter.tag !== 'all' ? 1 : 0) +
    (filter.readStatus !== 'all' ? 1 : 0) +
    (filter.lentOnly ? 1 : 0);

  return (
    <div className="min-h-dvh bg-[#faf7f2] text-stone-900 pb-24">
      {/* Felső sáv */}
      <header className="sticky top-0 z-30 bg-[#faf7f2]/95 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-800 text-amber-50 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-stone-900 truncate">
                  Könyvespolc
                </h1>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-stone-200/80 text-stone-700">
                  {books.length}
                </span>
              </div>
              {fromOfflineCache && (
                <p className="text-[11px] text-amber-800 flex items-center gap-1">
                  <WifiOff className="w-3 h-3" />
                  Offline gyorsítótár
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingBook(null);
              setFormPrefill(null);
              setFormOpen(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-amber-800 hover:bg-amber-900 active:scale-[0.98] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Új könyv</span>
          </button>
        </div>

        {/* Keresősáv csak a Katalógus fülön */}
        {tab === 'catalog' && (
          <div className="max-w-3xl mx-auto px-4 pb-3 space-y-2.5">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  inputMode="search"
                  value={filter.query}
                  onChange={(e) => setFilter((f) => ({ ...f, query: e.target.value }))}
                  placeholder="Keresés cím, szerző, ISBN, polc alapján..."
                  className="w-full pl-10 pr-9 py-2.5 rounded-2xl bg-white border border-stone-200/90 text-sm focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-700 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                />
                {filter.query && (
                  <button
                    type="button"
                    aria-label="Keresés törlése"
                    onClick={() => setFilter((f) => ({ ...f, query: '' }))}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-stone-400 hover:text-stone-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowMoreFilters((v) => !v)}
                aria-label="Részletes szűrők"
                className={`px-3 rounded-2xl border flex items-center gap-1.5 text-xs font-semibold transition ${
                  showMoreFilters || activeFilterCount > 0
                    ? 'bg-amber-100 border-amber-300 text-amber-900'
                    : 'bg-white border-stone-200 text-stone-700'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                {activeFilterCount > 0 && <span>{activeFilterCount}</span>}
              </button>
            </div>

            {/* Gyors szűrő chipek */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() =>
                  setFilter((f) => ({ ...f, readStatus: 'all', lentOnly: false }))
                }
                className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 border transition ${
                  filter.readStatus === 'all' && !filter.lentOnly
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-white text-stone-600 border-stone-200'
                }`}
              >
                Összes
              </button>
              {(['reading', 'unread', 'read', 'wishlist'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() =>
                    setFilter((f) => ({
                      ...f,
                      readStatus: f.readStatus === status ? 'all' : status,
                    }))
                  }
                  className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 border transition ${
                    filter.readStatus === status
                      ? 'bg-amber-800 text-white border-amber-800'
                      : 'bg-white text-stone-600 border-stone-200'
                  }`}
                >
                  {READ_STATUS_LABELS[status]}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setFilter((f) => ({ ...f, lentOnly: !f.lentOnly }))}
                className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 border transition ${
                  filter.lentOnly
                    ? 'bg-rose-700 text-white border-rose-700'
                    : 'bg-white text-stone-600 border-stone-200'
                }`}
              >
                Kölcsönadva
              </button>
            </div>

            {showMoreFilters && (
              <div className="bg-white rounded-2xl border border-stone-200 p-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  value={filter.shelf}
                  onChange={(e) => setFilter((f) => ({ ...f, shelf: e.target.value }))}
                  className="px-3 py-2 rounded-xl border border-stone-200 text-xs bg-stone-50"
                >
                  <option value="all">Minden polc</option>
                  {knownShelves.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                  <option value="__unassigned__">Polc nélkül</option>
                </select>

                <select
                  value={filter.tag}
                  onChange={(e) => setFilter((f) => ({ ...f, tag: e.target.value }))}
                  className="px-3 py-2 rounded-xl border border-stone-200 text-xs bg-stone-50"
                >
                  <option value="all">Minden címke</option>
                  {knownTags.map((t) => (
                    <option key={t} value={t}>
                      #{t}
                    </option>
                  ))}
                </select>

                <select
                  value={filter.sortBy}
                  onChange={(e) =>
                    setFilter((f) => ({ ...f, sortBy: e.target.value as SortOrder }))
                  }
                  className="px-3 py-2 rounded-xl border border-stone-200 text-xs bg-stone-50"
                >
                  <option value="updated_desc">Legutóbb módosítva</option>
                  <option value="title_asc">Cím szerint (A–Z)</option>
                  <option value="author_asc">Szerző szerint (A–Z)</option>
                  <option value="year_desc">Kiadás éve</option>
                </select>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Fő tartalom */}
      <main className="max-w-3xl mx-auto px-4 pt-4">
        {loadError && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-800 rounded-2xl p-3.5 text-xs">
            {loadError}
          </div>
        )}

        {tab === 'catalog' && (
          <div className="space-y-2.5">
            {loadingBooks ? (
              <div className="py-12 text-center text-sm text-stone-500">
                Könyvek betöltése...
              </div>
            ) : books.length === 0 ? (
              <div className="bg-white rounded-3xl border border-stone-200 p-7 text-center space-y-4 my-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto">
                  <Library className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-stone-900">
                    Még üres a könyvespolcod
                  </h2>
                  <p className="text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">
                    Olvasd be a könyvek hátulján lévő vonalkódot telefonnal, vagy adj hozzá egyet
                    kézzel.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setTab('scan')}
                    className="px-4 py-2.5 rounded-xl bg-amber-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <ScanBarcode className="w-4 h-4" />
                    Vonalkód szkennelése
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBook(null);
                      setFormPrefill(null);
                      setFormOpen(true);
                    }}
                    className="px-4 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-800 text-xs font-semibold"
                  >
                    Kézi felvétel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLoadSampleBooks()}
                    className="px-4 py-2.5 rounded-xl bg-amber-50 text-amber-900 text-xs font-semibold"
                  >
                    Minta könyvek betöltése
                  </button>
                </div>
              </div>
            ) : visibleBooks.length === 0 ? (
              <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center space-y-2">
                <p className="text-sm font-semibold text-stone-800">Nincs találat</p>
                <p className="text-xs text-stone-500">
                  Próbálj más keresőszót, vagy töröld a szűrőket.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setFilter({
                      query: '',
                      shelf: 'all',
                      readStatus: 'all',
                      lentOnly: false,
                      tag: 'all',
                      sortBy: 'updated_desc',
                    })
                  }
                  className="text-xs font-semibold text-amber-800 hover:underline pt-1"
                >
                  Szűrők alaphelyzetbe
                </button>
              </div>
            ) : (
              <>
                <p className="text-xs text-stone-500 px-1">
                  {visibleBooks.length === books.length
                    ? `${books.length} könyv a polcon`
                    : `${visibleBooks.length} találat (összesen ${books.length})`}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {visibleBooks.map((book) => (
                    <BookCard
                      key={book.id}
                      book={book}
                      onSelect={(b) => setSelectedBook(b)}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'scan' && (
          <BarcodeScanner
            existingBooks={books}
            knownShelves={knownShelves}
            onBookScannedForForm={(prefill) => {
              setEditingBook(null);
              setFormPrefill(prefill);
              setFormOpen(true);
            }}
            onQuickSaveBook={handleQuickSaveFromScanner}
            onSelectExistingBook={(b) => setSelectedBook(b)}
          />
        )}

        {tab === 'shelves' && (
          <ShelvesAndLoansView
            books={books}
            onOpenShelf={(shelfName) => {
              setFilter((f) => ({
                ...f,
                shelf: shelfName,
                readStatus: 'all',
                lentOnly: false,
              }));
              setShowMoreFilters(true);
              setTab('catalog');
            }}
            onSelectBook={(b) => setSelectedBook(b)}
            onReturnLoan={(book, input) => handleSaveBook(input, book.id)}
          />
        )}

        {tab === 'settings' && (
          <SettingsView
            books={books}
            usingSupabase={useSupabase}
            fromOfflineCache={fromOfflineCache}
            userEmail={supabaseUserEmail}
            onRefresh={refreshBooks}
            onImportBooks={handleImportBooks}
            onLoadSampleBooks={handleLoadSampleBooks}
            onSignOut={handleSignOut}
            onLockNow={() => setPinUnlocked(false)}
            onSupabaseConfigChanged={() => {
              const configured = Boolean(resolveSupabaseConfig());
              setForceLocalMode(false);
              setSupabaseUserEmail(null);
              setAuthChecked(!configured);
              setHasSupabaseConfig(configured);
            }}
          />
        )}
      </main>

      {/* Alsó mobil navigáció */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-stone-200 pb-safe">
        <div className="max-w-3xl mx-auto grid grid-cols-4 px-2 pt-1.5">
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`flex flex-col items-center justify-center py-1.5 gap-0.5 text-[11px] font-medium transition ${
              tab === 'catalog' ? 'text-amber-800' : 'text-stone-500'
            }`}
          >
            <BookOpen className="w-5 h-5" />
            <span>Könyvek</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('scan')}
            className={`flex flex-col items-center justify-center py-1.5 gap-0.5 text-[11px] font-semibold transition ${
              tab === 'scan' ? 'text-amber-800' : 'text-stone-600'
            }`}
          >
            <span
              className={`px-3 py-1 rounded-full transition ${
                tab === 'scan' ? 'bg-amber-800 text-white' : 'bg-amber-100 text-amber-900'
              }`}
            >
              <ScanBarcode className="w-5 h-5" />
            </span>
            <span>Szkennelés</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('shelves')}
            className={`flex flex-col items-center justify-center py-1.5 gap-0.5 text-[11px] font-medium transition ${
              tab === 'shelves' ? 'text-amber-800' : 'text-stone-500'
            }`}
          >
            <Library className="w-5 h-5" />
            <span>Polcok</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`flex flex-col items-center justify-center py-1.5 gap-0.5 text-[11px] font-medium transition ${
              tab === 'settings' ? 'text-amber-800' : 'text-stone-500'
            }`}
          >
            <Settings className="w-5 h-5" />
            <span>Beállítások</span>
          </button>
        </div>
      </nav>

      {/* Részletező modal */}
      {selectedBook && (
        <BookDetailModal
          book={selectedBook}
          onClose={() => setSelectedBook(null)}
          onEdit={() => {
            setEditingBook(selectedBook);
            setFormPrefill(null);
            setSelectedBook(null);
            setFormOpen(true);
          }}
          onQuickUpdate={(input) => handleSaveBook(input, selectedBook.id)}
          onDelete={() => handleDeleteBook(selectedBook)}
        />
      )}

      {/* Felvétel / Szerkesztés modal */}
      {formOpen && (
        <BookFormModal
          initialBook={editingBook}
          prefill={formPrefill}
          existingBooks={books}
          knownShelves={knownShelves}
          knownTags={knownTags}
          onSave={handleSaveBook}
          onClose={() => {
            setFormOpen(false);
            setEditingBook(null);
            setFormPrefill(null);
          }}
        />
      )}
    </div>
  );
}

export default App;
