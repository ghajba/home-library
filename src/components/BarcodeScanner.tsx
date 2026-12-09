import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Flashlight,
  Keyboard,
  Layers,
  Loader2,
  MapPin,
  Plus,
  Sparkles,
} from 'lucide-react';
import { isBookEan13, isValidIsbn, normalizeIsbn } from '../lib/isbn';
import { lookupBookByIsbn } from '../lib/lookup';
import { findDuplicateBooks } from '../lib/search';
import type { Book, BookInput } from '../types/book';

interface BarcodeScannerProps {
  existingBooks: Book[];
  knownShelves: string[];
  onBookScannedForForm: (prefill: Partial<BookInput>) => void;
  onQuickSaveBook: (input: BookInput) => Promise<Book>;
  onSelectExistingBook: (book: Book) => void;
}

interface SerialScanEntry {
  id: string;
  isbn: string;
  title: string;
  status: 'saved' | 'duplicate' | 'needs-manual';
  message: string;
}

function playSuccessBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch {
    // Hang nem támogatott / tiltott -> figyelmen kívül hagyjuk
  }
}

export function BarcodeScanner({
  existingBooks,
  knownShelves,
  onBookScannedForForm,
  onQuickSaveBook,
  onSelectExistingBook,
}: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const lastScannedRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
  const processingRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const [serialMode, setSerialMode] = useState(false);
  const [defaultShelf, setDefaultShelf] = useState(knownShelves[0] ?? '');
  const [manualIsbn, setManualIsbn] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<string | null>(null);
  const [serialLog, setSerialLog] = useState<SerialScanEntry[]>([]);

  const serialModeRef = useRef(serialMode);
  const defaultShelfRef = useRef(defaultShelf);
  const existingBooksRef = useRef(existingBooks);
  const processCodeRef = useRef<(rawCode: string) => Promise<void>>(async () => {});

  useEffect(() => {
    serialModeRef.current = serialMode;
    defaultShelfRef.current = defaultShelf;
    existingBooksRef.current = existingBooks;
  }, [serialMode, defaultShelf, existingBooks]);

  async function processCode(rawCode: string) {
    const normalized = normalizeIsbn(rawCode);
    if (!normalized) return;

    // Csak valós könyv-vonalkódot vagy érvényes ISBN-t fogadunk el kamerából
    if (!isValidIsbn(normalized) && !isBookEan13(normalized)) {
      return;
    }

    const now = Date.now();
    if (
      lastScannedRef.current.code === normalized &&
      now - lastScannedRef.current.time < 2800
    ) {
      return;
    }
    if (processingRef.current) return;

    lastScannedRef.current = { code: normalized, time: now };
    processingRef.current = true;

    if (navigator.vibrate) {
      navigator.vibrate(70);
    }
    playSuccessBeep();

    setLookingUp(true);
    setScanFeedback(`ISBN felismerve: ${normalized} — adatok lekérése...`);

    try {
      const duplicates = findDuplicateBooks(existingBooksRef.current, normalized);
      if (serialModeRef.current && duplicates.length > 0) {
        setSerialLog((prev) => [
          {
            id: `${normalized}-${now}`,
            isbn: normalized,
            title: duplicates[0].title,
            status: 'duplicate',
            message: `Már megvan (${duplicates[0].shelfLocation || 'polc nélkül'})`,
          },
          ...prev.slice(0, 14),
        ]);
        setScanFeedback(`Már szerepel a polcon: ${duplicates[0].title}`);
        return;
      }

      const metadata = await lookupBookByIsbn(normalized);

      if (serialModeRef.current) {
        if (metadata && metadata.title) {
          const saved = await onQuickSaveBook({
            isbn: metadata.isbn ?? normalized,
            title: metadata.title,
            subtitle: metadata.subtitle,
            authors: metadata.authors,
            publisher: metadata.publisher,
            publishedYear: metadata.publishedYear,
            pageCount: metadata.pageCount,
            language: metadata.language,
            coverUrl: metadata.coverUrl,
            tags: metadata.tags,
            notes: metadata.notes,
            shelfLocation: defaultShelfRef.current.trim() || null,
            readStatus: 'unread',
          });
          setSerialLog((prev) => [
            {
              id: saved.id,
              isbn: normalized,
              title: saved.title,
              status: 'saved',
              message: saved.shelfLocation
                ? `Mentve: ${saved.shelfLocation}`
                : 'Mentve a könyvtárba',
            },
            ...prev.slice(0, 14),
          ]);
          setScanFeedback(`Elmentve: ${saved.title}`);
        } else {
          setSerialLog((prev) => [
            {
              id: `${normalized}-${now}`,
              isbn: normalized,
              title: `ISBN ${normalized}`,
              status: 'needs-manual',
              message: 'Nincs online adat — nyisd meg kézi kitöltéshez',
            },
            ...prev.slice(0, 14),
          ]);
          setScanFeedback('Ehhez az ISBN-hez nem volt online adat, nyisd meg kézi felvételhez.');
        }
        return;
      }

      // Egyszeri mód: megnyitjuk az előre kitöltött űrlapot
      if (duplicates.length > 0 && !metadata) {
        onSelectExistingBook(duplicates[0]);
        return;
      }

      onBookScannedForForm({
        isbn: metadata?.isbn ?? normalized,
        title: metadata?.title ?? '',
        subtitle: metadata?.subtitle ?? null,
        authors: metadata?.authors ?? [],
        publisher: metadata?.publisher ?? null,
        publishedYear: metadata?.publishedYear ?? null,
        pageCount: metadata?.pageCount ?? null,
        language: metadata?.language ?? 'hu',
        coverUrl: metadata?.coverUrl ?? null,
        tags: metadata?.tags ?? [],
        notes: metadata?.notes ?? null,
        shelfLocation: defaultShelfRef.current.trim() || null,
      });
      setScanFeedback(null);
    } catch {
      setScanFeedback('Hiba történt az adatok lekérésekor.');
    } finally {
      setLookingUp(false);
      processingRef.current = false;
    }
  }

  useEffect(() => {
    processCodeRef.current = processCode;
  });

  useEffect(() => {
    if (!cameraActive || !videoRef.current) return;

    let cancelled = false;
    const clearTimer = window.setTimeout(() => {
      if (!cancelled) {
        setCameraError(null);
        setTorchSupported(false);
        setTorchOn(false);
      }
    }, 0);

    const hints = new Map<DecodeHintType, unknown>();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.CODE_128,
    ]);
    const reader = new BrowserMultiFormatReader(hints, {
      delayBetweenScanAttempts: 180,
      delayBetweenScanSuccess: 900,
    });

    async function start() {
      if (!videoRef.current) return;
      try {
        const controls = await reader.decodeFromConstraints(
          {
            audio: false,
            video: {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
          },
          videoRef.current,
          (result) => {
            if (!cancelled && result) {
              void processCodeRef.current(result.getText());
            }
          },
        );
        if (cancelled) {
          controls.stop();
          return;
        }
        controlsRef.current = controls;
        if (typeof controls.switchTorch === 'function') {
          const stream = videoRef.current?.srcObject as MediaStream | null;
          const track = stream?.getVideoTracks()[0];
          const caps = track?.getCapabilities?.() as { torch?: boolean } | undefined;
          if (caps?.torch) {
            setTorchSupported(true);
          }
        }
      } catch (err) {
        if (cancelled) return;
        const msg =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'A kamera hozzáférés le van tiltva. Engedélyezd a böngészőben, vagy írd be az ISBN-t kézzel.'
            : 'Nem sikerült elindítani a kamerát ezen az eszközön. Használd a lenti kézi ISBN mezőt.';
        setCameraError(msg);
      }
    }

    void start();

    return () => {
      cancelled = true;
      window.clearTimeout(clearTimer);
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
  }, [cameraActive]);

  async function toggleTorch() {
    const controls = controlsRef.current;
    if (!controls?.switchTorch) return;
    try {
      const next = !torchOn;
      await controls.switchTorch(next);
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  }

  function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    if (!manualIsbn.trim()) return;
    const code = manualIsbn.trim();
    setManualIsbn('');
    void processCode(code);
  }

  return (
    <div className="space-y-4">
      {/* Módválasztó + Alapértelmezett polc */}
      <div className="bg-white rounded-2xl border border-stone-200 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-stone-900">Sorozatszkennelés mód</p>
              <p className="text-xs text-stone-500">
                Egymás után menti a könyveket a kiválasztott polcra
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={serialMode}
            onClick={() => setSerialMode((v) => !v)}
            className={`w-12 h-7 rounded-full transition p-0.5 shrink-0 ${
              serialMode ? 'bg-amber-800' : 'bg-stone-300'
            }`}
          >
            <span
              className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                serialMode ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-amber-700 shrink-0" />
          <input
            type="text"
            value={defaultShelf}
            onChange={(e) => setDefaultShelf(e.target.value)}
            placeholder="Cél polc szkenneléshez (pl. Nappali · 2. polc)"
            list="scanner-shelves-list"
            className="flex-1 px-3 py-2 rounded-xl border border-stone-200 bg-stone-50/70 text-sm focus:outline-none focus:ring-2 focus:ring-amber-600/30"
          />
          <datalist id="scanner-shelves-list">
            {knownShelves.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
      </div>

      {/* Kamera nézet */}
      <div className="relative rounded-3xl overflow-hidden bg-stone-900 border border-stone-800 aspect-[4/3] sm:aspect-video flex items-center justify-center">
        {cameraActive && !cameraError ? (
          <>
            <video
              ref={videoRef}
              muted
              playsInline
              autoPlay
              className="w-full h-full object-cover"
            />
            {/* Célzókeret */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="w-[74%] max-w-xs h-28 rounded-2xl border-2 border-amber-400/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)] flex items-center justify-center">
                <div className="w-[88%] h-0.5 bg-amber-400/80 animate-pulse" />
              </div>
            </div>
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
              <span className="text-[11px] font-medium text-white bg-black/55 backdrop-blur-sm px-2.5 py-1 rounded-full">
                Tartsd a vonalkódhoz
              </span>
              <div className="flex items-center gap-2">
                {torchSupported && (
                  <button
                    type="button"
                    onClick={() => void toggleTorch()}
                    aria-label="Vaku"
                    className={`p-2 rounded-full backdrop-blur-sm transition ${
                      torchOn ? 'bg-amber-500 text-stone-950' : 'bg-black/55 text-white'
                    }`}
                  >
                    <Flashlight className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCameraActive(false)}
                  aria-label="Kamera leállítása"
                  className="p-2 rounded-full bg-black/55 text-white backdrop-blur-sm"
                >
                  <CameraOff className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="p-6 text-center text-stone-300 space-y-3 max-w-xs">
            <CameraOff className="w-9 h-9 mx-auto text-stone-400" />
            <p className="text-xs leading-relaxed">
              {cameraError ?? 'A kamera ki van kapcsolva.'}
            </p>
            <button
              type="button"
              onClick={() => setCameraActive(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
            >
              <Camera className="w-4 h-4" />
              Kamera indítása
            </button>
          </div>
        )}

        {lookingUp && (
          <div className="absolute inset-x-3 bottom-3 bg-stone-950/85 text-white px-3.5 py-2.5 rounded-2xl flex items-center gap-2 text-xs">
            <Loader2 className="w-4 h-4 animate-spin text-amber-400 shrink-0" />
            <span>{scanFeedback}</span>
          </div>
        )}
      </div>

      {scanFeedback && !lookingUp && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl px-3.5 py-2.5 text-xs flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-700 shrink-0" />
          <span>{scanFeedback}</span>
        </div>
      )}

      {/* Kézi ISBN bevitel vagy kézi új könyv */}
      <form
        onSubmit={handleManualSubmit}
        className="bg-white rounded-2xl border border-stone-200 p-3.5 space-y-2.5"
      >
        <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
          <Keyboard className="w-4 h-4 text-stone-500" />
          Kézi ISBN beírás (vagy USB vonalkód-olvasó)
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            inputMode="numeric"
            value={manualIsbn}
            onChange={(e) => setManualIsbn(e.target.value)}
            placeholder="pl. 9789630797894"
            className="flex-1 px-3 py-2.5 rounded-xl border border-stone-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-amber-600/30"
          />
          <button
            type="submit"
            disabled={!manualIsbn.trim() || lookingUp}
            className="px-4 py-2.5 rounded-xl bg-amber-800 hover:bg-amber-900 text-white text-xs font-semibold disabled:opacity-50"
          >
            Keresés
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            onBookScannedForForm({
              shelfLocation: defaultShelf.trim() || null,
            })
          }
          className="w-full py-2.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Nincs rajta vonalkód — kézi felvétel
        </button>
      </form>

      {/* Sorozatszkennelési napló */}
      {serialLog.length > 0 && (
        <div className="bg-white rounded-2xl border border-stone-200 p-3.5 space-y-2">
          <p className="text-xs font-semibold text-stone-700">
            Legutóbb beolvasott könyvek ({serialLog.length})
          </p>
          <div className="divide-y divide-stone-100">
            {serialLog.map((entry) => (
              <div key={entry.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-stone-900 truncate">{entry.title}</p>
                  <p className="text-[11px] text-stone-500">{entry.message}</p>
                </div>
                {entry.status === 'needs-manual' ? (
                  <button
                    type="button"
                    onClick={() =>
                      onBookScannedForForm({
                        isbn: entry.isbn,
                        shelfLocation: defaultShelf.trim() || null,
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-semibold shrink-0"
                  >
                    Kitöltés
                  </button>
                ) : (
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      entry.status === 'saved' ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
