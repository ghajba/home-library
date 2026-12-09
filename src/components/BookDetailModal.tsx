import { useState } from 'react';
import {
  BookMarked,
  Calendar,
  Check,
  Edit3,
  MapPin,
  Star,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { READ_STATUS_LABELS, type Book, type BookInput } from '../types/book';

interface BookDetailModalProps {
  book: Book;
  onEdit: () => void;
  onQuickUpdate: (input: BookInput) => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
}

export function BookDetailModal({
  book,
  onEdit,
  onQuickUpdate,
  onDelete,
  onClose,
}: BookDetailModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lendingOpen, setLendingOpen] = useState(false);
  const [borrowerName, setBorrowerName] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleReturnBook() {
    setBusy(true);
    try {
      await onQuickUpdate({
        ...book,
        lentTo: null,
        lentAt: null,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleLendBook() {
    if (!borrowerName.trim()) return;
    setBusy(true);
    try {
      await onQuickUpdate({
        ...book,
        lentTo: borrowerName.trim(),
        lentAt: new Date().toISOString().slice(0, 10),
      });
      setLendingOpen(false);
      setBorrowerName('');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    setBusy(true);
    try {
      await onDelete();
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-[#faf7f2] w-full sm:max-w-lg max-h-[90dvh] rounded-t-3xl sm:rounded-3xl shadow-xl border border-stone-200 flex flex-col overflow-hidden">
        <div className="bg-white px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">
            Könyv adatlap
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Bezárás"
            className="p-1.5 rounded-full text-stone-500 hover:bg-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          {/* Felső kártya */}
          <div className="flex gap-4">
            <div className="w-24 h-36 rounded-2xl overflow-hidden border border-stone-200 bg-stone-200 shrink-0 shadow-sm">
              {book.coverUrl ? (
                <img src={book.coverUrl} alt={book.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-amber-800 to-amber-950 text-amber-50 p-2.5 flex flex-col justify-between">
                  <BookMarked className="w-4 h-4 opacity-70" />
                  <span className="text-xs font-semibold leading-tight line-clamp-4">
                    {book.title}
                  </span>
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <h2 className="text-lg font-bold text-stone-900 leading-snug">{book.title}</h2>
              {book.subtitle && <p className="text-xs text-stone-600">{book.subtitle}</p>}
              <p className="text-sm font-medium text-stone-700">
                {book.authors.length > 0 ? book.authors.join(', ') : 'Ismeretlen szerző'}
              </p>

              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900">
                  {READ_STATUS_LABELS[book.readStatus]}
                </span>
                {book.rating ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-white border border-stone-200 text-amber-700">
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                    {book.rating}/5
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Kölcsönzés sáv */}
          {book.lentTo ? (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 flex items-center justify-between gap-3">
              <div className="text-xs text-rose-900">
                <p className="font-semibold flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4" />
                  Kölcsönadva: {book.lentTo}
                </p>
                {book.lentAt && (
                  <p className="text-rose-700 mt-0.5 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    Dátum: {book.lentAt}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleReturnBook()}
                className="px-3 py-1.5 rounded-xl bg-white border border-rose-300 text-rose-800 text-xs font-semibold hover:bg-rose-100 inline-flex items-center gap-1 shrink-0"
              >
                <Check className="w-3.5 h-3.5" />
                Visszavéve
              </button>
            </div>
          ) : lendingOpen ? (
            <div className="bg-white border border-stone-200 rounded-2xl p-3.5 space-y-2.5">
              <label className="block text-xs font-semibold text-stone-700">
                Kinek adod kölcsön?
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  autoFocus
                  value={borrowerName}
                  onChange={(e) => setBorrowerName(e.target.value)}
                  placeholder="pl. Anna"
                  className="flex-1 px-3 py-2 rounded-xl border border-stone-300 text-sm"
                />
                <button
                  type="button"
                  disabled={busy || !borrowerName.trim()}
                  onClick={() => void handleLendBook()}
                  className="px-3.5 py-2 rounded-xl bg-amber-800 text-white text-xs font-semibold disabled:opacity-50"
                >
                  Mentés
                </button>
                <button
                  type="button"
                  onClick={() => setLendingOpen(false)}
                  className="px-3 py-2 rounded-xl border border-stone-200 text-xs text-stone-600"
                >
                  Mégse
                </button>
              </div>
            </div>
          ) : null}

          {/* Részletek */}
          <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-500">Helyszín / Polc</span>
              <span className="font-medium text-stone-900 inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-amber-700" />
                {book.shelfLocation || 'Nincs megadva'}
              </span>
            </div>
            {book.isbn && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-500">ISBN</span>
                <span className="font-mono text-stone-800">{book.isbn}</span>
              </div>
            )}
            {(book.publisher || book.publishedYear) && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-500">Kiadás</span>
                <span className="text-stone-800">
                  {[book.publisher, book.publishedYear].filter(Boolean).join(', ')}
                </span>
              </div>
            )}
            {book.pageCount && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-500">Oldalszám</span>
                <span className="text-stone-800">{book.pageCount} oldal</span>
              </div>
            )}
            {book.copies > 1 && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-stone-500">Példányszám</span>
                <span className="text-stone-800">{book.copies} db</span>
              </div>
            )}
          </div>

          {book.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {book.tags.map((tag) => (
                <span
                  key={tag}
                  className="text-xs px-2.5 py-1 rounded-full bg-white border border-stone-200 text-stone-700"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {book.notes && (
            <div className="bg-white rounded-2xl border border-stone-200 p-4">
              <p className="text-xs font-semibold text-stone-500 mb-1">Megjegyzés</p>
              <p className="text-sm text-stone-800 whitespace-pre-line">{book.notes}</p>
            </div>
          )}

          {/* Műveletek */}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={onEdit}
              className="flex-1 py-2.5 px-3 rounded-xl bg-amber-800 hover:bg-amber-900 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Edit3 className="w-4 h-4" />
              Szerkesztés
            </button>
            {!book.lentTo && !lendingOpen && (
              <button
                type="button"
                onClick={() => setLendingOpen(true)}
                className="py-2.5 px-3.5 rounded-xl bg-white border border-stone-300 hover:bg-stone-50 text-stone-800 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <UserCheck className="w-4 h-4" />
                Kölcsönadás
              </button>
            )}
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                aria-label="Könyv törlése"
                className="p-2.5 rounded-xl bg-white border border-stone-200 hover:bg-red-50 hover:border-red-200 text-stone-500 hover:text-red-700"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDelete()}
                className="py-2.5 px-3 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-semibold"
              >
                Biztos törlöd?
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
