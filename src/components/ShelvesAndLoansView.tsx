import { useMemo } from 'react';
import { BookOpen, Check, CheckCircle2, MapPin, UserCheck } from 'lucide-react';
import type { Book, BookInput } from '../types/book';

interface ShelvesAndLoansViewProps {
  books: Book[];
  onOpenShelf: (shelfName: string) => void;
  onSelectBook: (book: Book) => void;
  onReturnLoan: (book: Book, input: BookInput) => Promise<void>;
}

export function ShelvesAndLoansView({
  books,
  onOpenShelf,
  onSelectBook,
  onReturnLoan,
}: ShelvesAndLoansViewProps) {
  const lentBooks = useMemo(
    () => books.filter((b) => Boolean(b.lentTo && b.lentTo.trim() !== '')),
    [books],
  );

  const shelves = useMemo(() => {
    const counts = new Map<string, number>();
    let unassigned = 0;
    for (const book of books) {
      const shelf = book.shelfLocation?.trim();
      if (!shelf) {
        unassigned++;
      } else {
        counts.set(shelf, (counts.get(shelf) ?? 0) + 1);
      }
    }
    const list = Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'hu'));
    return { list, unassigned };
  }, [books]);

  const stats = useMemo(() => {
    const readCount = books.filter((b) => b.readStatus === 'read').length;
    const readingCount = books.filter((b) => b.readStatus === 'reading').length;
    return {
      total: books.length,
      readCount,
      readingCount,
      lentCount: lentBooks.length,
    };
  }, [books, lentBooks.length]);

  return (
    <div className="space-y-5">
      {/* Összesítő kártyák */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-white rounded-2xl border border-stone-200 p-3.5">
          <p className="text-xs text-stone-500">Összes könyv</p>
          <p className="text-2xl font-bold text-stone-900 mt-0.5">{stats.total}</p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-3.5">
          <p className="text-xs text-stone-500">Elolvasva</p>
          <p className="text-2xl font-bold text-emerald-700 mt-0.5">{stats.readCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-3.5">
          <p className="text-xs text-stone-500">Most olvasom</p>
          <p className="text-2xl font-bold text-amber-700 mt-0.5">{stats.readingCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-3.5">
          <p className="text-xs text-stone-500">Kölcsönadva</p>
          <p className="text-2xl font-bold text-rose-700 mt-0.5">{stats.lentCount}</p>
        </div>
      </div>

      {/* Kölcsönadott könyvek */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-stone-800 flex items-center gap-1.5">
          <UserCheck className="w-4 h-4 text-rose-700" />
          Kölcsönadott könyvek ({lentBooks.length})
        </h2>

        {lentBooks.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-4 text-xs text-stone-500 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            Jelenleg minden könyv otthon van.
          </div>
        ) : (
          <div className="space-y-2">
            {lentBooks.map((book) => (
              <div
                key={book.id}
                className="bg-white rounded-2xl border border-rose-200/80 p-3.5 flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => onSelectBook(book)}
                  className="min-w-0 text-left flex-1"
                >
                  <p className="text-sm font-semibold text-stone-900 truncate">{book.title}</p>
                  <p className="text-xs text-rose-800 mt-0.5">
                    Kinél: <strong>{book.lentTo}</strong>
                    {book.lentAt ? ` · ${book.lentAt}` : ''}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void onReturnLoan(book, {
                      ...book,
                      lentTo: null,
                      lentAt: null,
                    })
                  }
                  className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  Visszahozták
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Polcok */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-stone-800 flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-amber-700" />
          Polcok és helyszínek
        </h2>

        {shelves.list.length === 0 && shelves.unassigned === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-4 text-xs text-stone-500 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-stone-400" />
            Még nincsenek könyvek a könyvtárban.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {shelves.list.map((shelf) => (
              <button
                key={shelf.name}
                type="button"
                onClick={() => onOpenShelf(shelf.name)}
                className="bg-white hover:bg-amber-50/40 rounded-2xl border border-stone-200 p-3.5 flex items-center justify-between text-left transition"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-stone-900 truncate">{shelf.name}</p>
                  <p className="text-xs text-stone-500">{shelf.count} könyv</p>
                </div>
                <span className="text-xs font-semibold text-amber-800">Megnyitás →</span>
              </button>
            ))}

            {shelves.unassigned > 0 && (
              <button
                type="button"
                onClick={() => onOpenShelf('__unassigned__')}
                className="bg-stone-100/80 hover:bg-stone-100 rounded-2xl border border-stone-200 p-3.5 flex items-center justify-between text-left transition"
              >
                <div>
                  <p className="text-sm font-semibold text-stone-700">Polc nélkül</p>
                  <p className="text-xs text-stone-500">{shelves.unassigned} könyv</p>
                </div>
                <span className="text-xs font-semibold text-stone-700">Megnyitás →</span>
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
