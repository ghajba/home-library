import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Loader2, Search, Star, X } from 'lucide-react';
import { lookupBookByIsbn, searchBooksOnline } from '../lib/lookup';
import { findDuplicateBooks } from '../lib/search';
import {
  READ_STATUS_LABELS,
  type Book,
  type BookInput,
  type IsbnLookupResult,
  type ReadStatus,
} from '../types/book';

interface BookFormModalProps {
  initialBook?: Book | null;
  prefill?: Partial<BookInput> | null;
  existingBooks: Book[];
  knownShelves: string[];
  knownTags: string[];
  onSave: (input: BookInput, existingId?: string) => Promise<void>;
  onClose: () => void;
}

const DEFAULT_SHELF_SUGGESTIONS = [
  'Nappali · 1. polc',
  'Nappali · 2. polc',
  'Hálószoba',
  'Dolgozószoba',
  'Gyerekszoba',
];

export function BookFormModal({
  initialBook,
  prefill,
  existingBooks,
  knownShelves,
  knownTags,
  onSave,
  onClose,
}: BookFormModalProps) {
  const isEditing = Boolean(initialBook);

  const [title, setTitle] = useState(initialBook?.title ?? prefill?.title ?? '');
  const [subtitle, setSubtitle] = useState(initialBook?.subtitle ?? prefill?.subtitle ?? '');
  const [authorsText, setAuthorsText] = useState(
    (initialBook?.authors ?? prefill?.authors ?? []).join(', '),
  );
  const [isbn, setIsbn] = useState(initialBook?.isbn ?? prefill?.isbn ?? '');
  const [publisher, setPublisher] = useState(initialBook?.publisher ?? prefill?.publisher ?? '');
  const [publishedYear, setPublishedYear] = useState(
    initialBook?.publishedYear?.toString() ?? prefill?.publishedYear?.toString() ?? '',
  );
  const [pageCount, setPageCount] = useState(
    initialBook?.pageCount?.toString() ?? prefill?.pageCount?.toString() ?? '',
  );
  const [coverUrl, setCoverUrl] = useState(initialBook?.coverUrl ?? prefill?.coverUrl ?? '');
  const [shelfLocation, setShelfLocation] = useState(
    initialBook?.shelfLocation ?? prefill?.shelfLocation ?? '',
  );
  const [readStatus, setReadStatus] = useState<ReadStatus>(
    initialBook?.readStatus ?? prefill?.readStatus ?? 'unread',
  );
  const [rating, setRating] = useState<number | null>(initialBook?.rating ?? prefill?.rating ?? null);
  const [tagsText, setTagsText] = useState((initialBook?.tags ?? prefill?.tags ?? []).join(', '));
  const [lentTo, setLentTo] = useState(initialBook?.lentTo ?? prefill?.lentTo ?? '');
  const [lentAt, setLentAt] = useState(initialBook?.lentAt ?? prefill?.lentAt ?? '');
  const [copies, setCopies] = useState(String(initialBook?.copies ?? prefill?.copies ?? 1));
  const [notes, setNotes] = useState(initialBook?.notes ?? prefill?.notes ?? '');

  const [onlineQuery, setOnlineQuery] = useState('');
  const [onlineResults, setOnlineResults] = useState<IsbnLookupResult[]>([]);
  const [searchingOnline, setSearchingOnline] = useState(false);
  const [lookingUpIsbn, setLookingUpIsbn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shelfSuggestions = useMemo(() => {
    const merged = new Set([...knownShelves, ...DEFAULT_SHELF_SUGGESTIONS]);
    return Array.from(merged).slice(0, 8);
  }, [knownShelves]);

  const duplicates = useMemo(() => {
    if (isEditing) return [];
    return findDuplicateBooks(existingBooks, isbn, title);
  }, [existingBooks, isbn, title, isEditing]);

  function applyLookup(res: IsbnLookupResult) {
    if (res.isbn) setIsbn(res.isbn);
    if (res.title) setTitle(res.title);
    if (res.subtitle) setSubtitle(res.subtitle);
    if (res.authors.length > 0) setAuthorsText(res.authors.join(', '));
    if (res.publisher) setPublisher(res.publisher);
    if (res.publishedYear) setPublishedYear(String(res.publishedYear));
    if (res.pageCount) setPageCount(String(res.pageCount));
    if (res.coverUrl) setCoverUrl(res.coverUrl);
    if (res.tags.length > 0 && !tagsText.trim()) setTagsText(res.tags.join(', '));
    if (res.notes && !notes.trim()) setNotes(res.notes);
    setOnlineResults([]);
  }

  async function handleOnlineSearch() {
    if (!onlineQuery.trim()) return;
    setSearchingOnline(true);
    setError(null);
    try {
      const results = await searchBooksOnline(onlineQuery);
      setOnlineResults(results);
      if (results.length === 0) {
        setError('Nem található találat az online adatbázisokban. Írd be az adatokat kézzel.');
      }
    } finally {
      setSearchingOnline(false);
    }
  }

  async function handleIsbnLookup() {
    if (!isbn.trim()) return;
    setLookingUpIsbn(true);
    setError(null);
    try {
      const res = await lookupBookByIsbn(isbn);
      if (!res) {
        setError('Ehhez az ISBN-hez nem található adat online — töltsd ki kézzel.');
      } else {
        applyLookup(res);
      }
    } finally {
      setLookingUpIsbn(false);
    }
  }

  function addTagChip(tag: string) {
    const current = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!current.includes(tag)) {
      setTagsText([...current, tag].join(', '));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('A könyv címe kötelező.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const parsedYear = publishedYear.trim() ? Number(publishedYear.trim()) : null;
      const parsedPages = pageCount.trim() ? Number(pageCount.trim()) : null;
      const parsedCopies = Math.max(1, Number(copies) || 1);

      await onSave(
        {
          isbn: isbn.trim() || null,
          title: title.trim(),
          subtitle: subtitle.trim() || null,
          authors: authorsText
            .split(',')
            .map((a) => a.trim())
            .filter(Boolean),
          publisher: publisher.trim() || null,
          publishedYear: Number.isFinite(parsedYear) ? parsedYear : null,
          pageCount: Number.isFinite(parsedPages) ? parsedPages : null,
          coverUrl: coverUrl.trim() || null,
          shelfLocation: shelfLocation.trim() || null,
          readStatus,
          rating,
          tags: tagsText
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          lentTo: lentTo.trim() || null,
          lentAt: lentTo.trim() ? lentAt || new Date().toISOString().slice(0, 10) : null,
          copies: parsedCopies,
          notes: notes.trim() || null,
        },
        initialBook?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mentési hiba történt.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-[#faf7f2] w-full sm:max-w-xl max-h-[92dvh] rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        {/* Fejléc */}
        <div className="bg-white px-5 py-4 border-b border-stone-200 flex items-center justify-between shrink-0">
          <h2 className="text-lg font-bold text-stone-900">
            {isEditing ? 'Könyv szerkesztése' : 'Új könyv felvétele'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Bezárás"
            className="p-1.5 rounded-full text-stone-500 hover:bg-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Görgethető űrlap */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          {!isEditing && (
            <div className="bg-white rounded-2xl border border-stone-200 p-3 space-y-2">
              <label className="block text-xs font-semibold text-stone-700">
                Gyors online kitöltés cím vagy szerző alapján
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={onlineQuery}
                  onChange={(e) => setOnlineQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleOnlineSearch();
                    }
                  }}
                  placeholder="pl. Egri csillagok Gárdonyi"
                  className="flex-1 px-3 py-2 rounded-xl border border-stone-300 text-sm bg-stone-50/60 focus:outline-none focus:ring-2 focus:ring-amber-600/30"
                />
                <button
                  type="button"
                  onClick={() => void handleOnlineSearch()}
                  disabled={searchingOnline}
                  className="px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                >
                  {searchingOnline ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                  Keresés
                </button>
              </div>

              {onlineResults.length > 0 && (
                <div className="max-h-48 overflow-y-auto divide-y divide-stone-100 border-t border-stone-100 pt-1">
                  {onlineResults.map((res, idx) => (
                    <button
                      key={`${res.isbn ?? res.title}-${idx}`}
                      type="button"
                      onClick={() => applyLookup(res)}
                      className="w-full text-left py-2 px-1.5 hover:bg-amber-50/70 rounded-lg flex items-center gap-2.5"
                    >
                      {res.coverUrl ? (
                        <img
                          src={res.coverUrl}
                          alt=""
                          className="w-8 h-11 object-cover rounded border border-stone-200 shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-11 rounded bg-stone-200 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-stone-900 truncate">{res.title}</p>
                        <p className="text-[11px] text-stone-500 truncate">
                          {res.authors.join(', ') || 'Ismeretlen szerző'}
                          {res.publishedYear ? ` · ${res.publishedYear}` : ''}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {duplicates.length > 0 && (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3 flex items-start gap-2.5 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Ez a könyv már szerepel a könyvtáradban:</p>
                <p className="mt-0.5 text-amber-800">
                  {duplicates[0].title}
                  {duplicates[0].shelfLocation ? ` (${duplicates[0].shelfLocation})` : ''}
                </p>
              </div>
            </div>
          )}

          {/* Cím + Szerző */}
          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Cím *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Könyv címe"
                className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-600/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Szerző(k) <span className="font-normal text-stone-400">(vesszővel elválasztva)</span>
              </label>
              <input
                type="text"
                value={authorsText}
                onChange={(e) => setAuthorsText(e.target.value)}
                placeholder="pl. Molnár Ferenc"
                className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-600/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">ISBN</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={isbn}
                  onChange={(e) => setIsbn(e.target.value)}
                  placeholder="978963..."
                  className="flex-1 px-3 py-2 rounded-xl border border-stone-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-600/30"
                />
                <button
                  type="button"
                  onClick={() => void handleIsbnLookup()}
                  disabled={lookingUpIsbn || !isbn.trim()}
                  className="px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold shrink-0 disabled:opacity-50"
                >
                  {lookingUpIsbn ? 'Keresés...' : 'Adatok lekérése'}
                </button>
              </div>
            </div>
          </div>

          {/* Polc & Státusz */}
          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Polc / Helyszín
              </label>
              <input
                type="text"
                value={shelfLocation}
                onChange={(e) => setShelfLocation(e.target.value)}
                placeholder="pl. Nappali · 2. polc"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-600/30"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {shelfSuggestions.map((shelf) => (
                  <button
                    key={shelf}
                    type="button"
                    onClick={() => setShelfLocation(shelf)}
                    className={`text-[11px] px-2.5 py-1 rounded-full border transition ${
                      shelfLocation === shelf
                        ? 'bg-amber-800 text-white border-amber-800'
                        : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {shelf}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Olvasási státusz
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(Object.keys(READ_STATUS_LABELS) as ReadStatus[]).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setReadStatus(status)}
                    className={`py-2 px-2.5 rounded-xl text-xs font-medium border transition ${
                      readStatus === status
                        ? 'bg-amber-800 text-white border-amber-800'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {READ_STATUS_LABELS[status]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">Értékelés</label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(rating === star ? null : star)}
                    className="p-1 rounded-lg hover:bg-stone-100"
                  >
                    <Star
                      className={`w-6 h-6 ${
                        rating && star <= rating
                          ? 'fill-amber-500 text-amber-500'
                          : 'text-stone-300'
                      }`}
                    />
                  </button>
                ))}
                {rating && (
                  <span className="text-xs text-stone-500 ml-1">{rating} / 5</span>
                )}
              </div>
            </div>
          </div>

          {/* Kölcsönadás & Címkék */}
          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Kölcsönadva (kinek)
                </label>
                <input
                  type="text"
                  value={lentTo}
                  onChange={(e) => setLentTo(e.target.value)}
                  placeholder="Üres = nálunk van"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-600/30"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Kölcsönadás dátuma
                </label>
                <input
                  type="date"
                  value={lentAt}
                  disabled={!lentTo.trim()}
                  onChange={(e) => setLentAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm disabled:bg-stone-100 disabled:text-stone-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Címkék <span className="font-normal text-stone-400">(vesszővel elválasztva)</span>
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="pl. sci-fi, kedvenc, ajándék"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-600/30"
              />
              {knownTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {knownTags.slice(0, 8).map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => addTagChip(tag)}
                      className="text-[11px] px-2 py-0.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700"
                    >
                      + {tag}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Megjegyzés</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Saját jegyzet, kiadás megjegyzés..."
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-amber-600/30"
              />
            </div>
          </div>

          {/* További adatok */}
          <details className="bg-white rounded-2xl border border-stone-200 p-4">
            <summary className="text-xs font-semibold text-stone-700 cursor-pointer select-none">
              További kiadási adatok (kiadó, év, oldalszám, borító)
            </summary>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div className="col-span-2">
                <label className="block text-xs text-stone-600 mb-1">Alcím</label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs text-stone-600 mb-1">Kiadó</label>
                <input
                  type="text"
                  value={publisher}
                  onChange={(e) => setPublisher(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-600 mb-1">Kiadás éve</label>
                <input
                  type="number"
                  value={publishedYear}
                  onChange={(e) => setPublishedYear(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-600 mb-1">Oldalszám</label>
                <input
                  type="number"
                  value={pageCount}
                  onChange={(e) => setPageCount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-stone-600 mb-1">Példányszám</label>
                <input
                  type="number"
                  min={1}
                  value={copies}
                  onChange={(e) => setCopies(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-stone-600 mb-1">Borítókép URL</label>
                <input
                  type="url"
                  value={coverUrl}
                  onChange={(e) => setCoverUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
              </div>
            </div>
          </details>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex gap-2.5 pt-1 pb-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-xl border border-stone-300 bg-white text-stone-700 font-semibold text-sm hover:bg-stone-50"
            >
              Mégse
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-[2] py-3 rounded-xl bg-amber-800 hover:bg-amber-900 text-white font-semibold text-sm disabled:opacity-60"
            >
              {saving ? 'Mentés...' : isEditing ? 'Változások mentése' : 'Könyv mentése'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
