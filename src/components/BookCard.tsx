import { BookMarked, MapPin, Star, UserCheck } from 'lucide-react';
import { READ_STATUS_LABELS, type Book } from '../types/book';

interface BookCardProps {
  book: Book;
  onSelect: (book: Book) => void;
}

const SPINE_COLORS = [
  'from-amber-800 to-amber-950',
  'from-emerald-800 to-emerald-950',
  'from-slate-700 to-slate-900',
  'from-rose-800 to-rose-950',
  'from-indigo-800 to-indigo-950',
  'from-stone-700 to-stone-900',
];

function pickSpineColor(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) | 0;
  }
  return SPINE_COLORS[Math.abs(hash) % SPINE_COLORS.length];
}

const STATUS_BADGE_STYLES: Record<Book['readStatus'], string> = {
  read: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  reading: 'bg-amber-50 text-amber-800 border-amber-200',
  unread: 'bg-stone-100 text-stone-600 border-stone-200',
  wishlist: 'bg-sky-50 text-sky-800 border-sky-200',
};

export function BookCard({ book, onSelect }: BookCardProps) {
  const spineGradient = pickSpineColor(book.title);

  return (
    <button
      type="button"
      onClick={() => onSelect(book)}
      className="w-full text-left bg-white hover:bg-stone-50/70 active:scale-[0.995] transition rounded-2xl border border-stone-200/90 p-3 flex gap-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      {/* Borító vagy könyvgerinc helyőrző */}
      <div className="w-16 h-24 shrink-0 rounded-xl overflow-hidden border border-stone-200/70 bg-stone-100">
        {book.coverUrl ? (
          <img
            src={book.coverUrl}
            alt={book.title}
            loading="lazy"
            className="w-full h-full object-cover"
          />
        ) : (
          <div
            className={`w-full h-full bg-gradient-to-br ${spineGradient} text-amber-50 p-1.5 flex flex-col justify-between`}
          >
            <BookMarked className="w-3.5 h-3.5 opacity-60" />
            <span className="text-[10px] font-semibold leading-tight line-clamp-3">
              {book.title}
            </span>
          </div>
        )}
      </div>

      {/* Adatok */}
      <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-stone-900 text-[15px] leading-snug line-clamp-2">
              {book.title}
            </h3>
            {book.rating ? (
              <span className="inline-flex items-center gap-0.5 text-xs font-medium text-amber-700 shrink-0">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                {book.rating}
              </span>
            ) : null}
          </div>

          <p className="text-xs text-stone-600 mt-0.5 truncate">
            {book.authors.length > 0 ? book.authors.join(', ') : 'Ismeretlen szerző'}
            {book.publishedYear ? ` · ${book.publishedYear}` : ''}
          </p>
        </div>

        {/* Címkék / Polc / Kölcsönzés */}
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          <span
            className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${STATUS_BADGE_STYLES[book.readStatus]}`}
          >
            {READ_STATUS_LABELS[book.readStatus]}
          </span>

          {book.shelfLocation && (
            <span className="inline-flex items-center gap-1 text-[11px] text-stone-600 bg-stone-100 px-2 py-0.5 rounded-full max-w-[160px] truncate">
              <MapPin className="w-3 h-3 shrink-0 text-amber-700" />
              <span className="truncate">{book.shelfLocation}</span>
            </span>
          )}

          {book.lentTo && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
              <UserCheck className="w-3 h-3 shrink-0" />
              Kölcsön: {book.lentTo}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
