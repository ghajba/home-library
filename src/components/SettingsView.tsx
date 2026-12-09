import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Cloud,
  Copy,
  Database,
  Download,
  HardDrive,
  KeyRound,
  LogOut,
  QrCode,
  RefreshCw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { clearLocalPin, hasLocalPin, lockLocalSession, setLocalPin } from '../lib/auth';
import {
  exportBooksToCsv,
  exportBooksToJson,
  parseImportedJson,
} from '../lib/storage';
import {
  buildSetupUrl,
  resolveSupabaseConfig,
  saveSupabaseConfig,
} from '../lib/supabase';
import type { Book, BookInput } from '../types/book';

interface SettingsViewProps {
  books: Book[];
  usingSupabase: boolean;
  fromOfflineCache: boolean;
  userEmail: string | null;
  onRefresh: () => Promise<void>;
  onImportBooks: (items: BookInput[]) => Promise<number>;
  onLoadSampleBooks: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onLockNow: () => void;
  onSupabaseConfigChanged: () => void;
}

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function SettingsView({
  books,
  usingSupabase,
  fromOfflineCache,
  userEmail,
  onRefresh,
  onImportBooks,
  onLoadSampleBooks,
  onSignOut,
  onLockNow,
  onSupabaseConfigChanged,
}: SettingsViewProps) {
  const currentCfg = resolveSupabaseConfig();
  const [sbUrl, setSbUrl] = useState(currentCfg?.url ?? '');
  const [sbKey, setSbKey] = useState(currentCfg?.anonKey ?? '');
  const [sbEmail, setSbEmail] = useState(currentCfg?.familyEmail ?? '');

  const [newPin, setNewPin] = useState('');
  const [pinSaved, setPinSaved] = useState(hasLocalPin());
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function getActiveSetupTarget() {
    if (sbUrl.trim() && sbKey.trim()) {
      return {
        url: sbUrl.trim(),
        anonKey: sbKey.trim(),
        familyEmail: sbEmail.trim() || undefined,
      };
    }
    return currentCfg;
  }

  async function handleToggleQr() {
    if (qrDataUrl) {
      setQrDataUrl(null);
      return;
    }
    const target = getActiveSetupTarget();
    if (!target) return;
    const setupUrl = buildSetupUrl(window.location.origin + window.location.pathname, target);
    const dataUrl = await QRCode.toDataURL(setupUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#1f1a16', light: '#ffffff' },
    });
    setQrDataUrl(dataUrl);
  }

  async function handleCopySetupLink() {
    const target = getActiveSetupTarget();
    if (!target) return;
    const setupUrl = buildSetupUrl(window.location.origin + window.location.pathname, target);
    await navigator.clipboard.writeText(setupUrl);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2500);
  }

  function handleSaveSupabaseConfig(e: FormEvent) {
    e.preventDefault();
    if (!sbUrl.trim() || !sbKey.trim()) {
      saveSupabaseConfig(null);
      setStatusMessage('Egyéni Supabase kapcsolat törölve — helyi mód aktív.');
      onSupabaseConfigChanged();
      return;
    }
    saveSupabaseConfig({
      url: sbUrl.trim(),
      anonKey: sbKey.trim(),
      familyEmail: sbEmail.trim() || undefined,
    });
    setStatusMessage('Supabase adatok elmentve! Jelentkezz be a szinkronizáláshoz.');
    onSupabaseConfigChanged();
  }

  async function handleSavePin(e: FormEvent) {
    e.preventDefault();
    if (newPin.trim().length < 4) {
      setStatusMessage('A PIN kód legalább 4 karakter legyen.');
      return;
    }
    await setLocalPin(newPin.trim());
    setNewPin('');
    setPinSaved(true);
    setStatusMessage('Családi gyors-PIN beállítva erre az eszközre.');
  }

  function handleClearPin() {
    clearLocalPin();
    setPinSaved(false);
    setStatusMessage('Helyi gyors-PIN kikapcsolva.');
  }

  async function handleFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const items = parseImportedJson(text);
      const added = await onImportBooks(items);
      setStatusMessage(`${added} új könyv importálva a fájlból.`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Importálási hiba.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {statusMessage && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl px-4 py-3 text-xs font-medium">
          {statusMessage}
        </div>
      )}

      {/* Állapot & Szinkron */}
      <section className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                usingSupabase ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-600'
              }`}
            >
              {usingSupabase ? <Cloud className="w-5 h-5" /> : <HardDrive className="w-5 h-5" />}
            </div>
            <div>
              <p className="text-sm font-bold text-stone-900">
                {usingSupabase ? 'Supabase felhős szinkron' : 'Helyi eszköz mód (IndexedDB)'}
              </p>
              <p className="text-xs text-stone-500">
                {usingSupabase
                  ? fromOfflineCache
                    ? 'Offline gyorsítótár aktív'
                    : `Belépve: ${userEmail ?? 'Családi fiók'}`
                  : 'Az adatok jelenleg csak ebben a böngészőben tárolódnak'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onRefresh();
                setStatusMessage('Könyvtár frissítve.');
              } finally {
                setBusy(false);
              }
            }}
            className="p-2.5 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700"
            aria-label="Frissítés"
          >
            <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {usingSupabase && (
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="w-full py-2.5 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-4 h-4" />
            Kijelentkezés a családi fiókból
          </button>
        )}
      </section>

      {/* Családi gyors-PIN */}
      <section className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-amber-700" />
          <h3 className="text-sm font-bold text-stone-900">Helyi gyors-PIN zárolás</h3>
        </div>
        <p className="text-xs text-stone-500">
          Közös tableten vagy telefonon gyors PIN kóddal védheted a felületet.
        </p>

        <form onSubmit={handleSavePin} className="flex gap-2">
          <input
            type="password"
            inputMode="numeric"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
            placeholder={pinSaved ? 'Új PIN megadása...' : 'Legalább 4 számjegy'}
            className="flex-1 px-3 py-2 rounded-xl border border-stone-300 text-sm"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-amber-800 text-white text-xs font-semibold"
          >
            {pinSaved ? 'Csere' : 'Bekapcsolás'}
          </button>
        </form>

        {pinSaved && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                lockLocalSession();
                onLockNow();
              }}
              className="flex-1 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold"
            >
              Zárolás most
            </button>
            <button
              type="button"
              onClick={handleClearPin}
              className="py-2 px-3 rounded-xl border border-stone-200 text-stone-600 text-xs"
            >
              PIN törlése
            </button>
          </div>
        )}
      </section>

      {/* Biztonsági mentés & Import */}
      <section className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
        <h3 className="text-sm font-bold text-stone-900">Export, Import és Minta adatok</h3>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `konyvespolc-${new Date().toISOString().slice(0, 10)}.json`,
                exportBooksToJson(books),
                'application/json',
              )
            }
            className="py-2.5 px-3 rounded-xl border border-stone-200 hover:bg-stone-50 text-xs font-semibold text-stone-800 inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4 text-amber-700" />
            JSON mentés
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `konyvespolc-${new Date().toISOString().slice(0, 10)}.csv`,
                exportBooksToCsv(books),
                'text/csv;charset=utf-8',
              )
            }
            className="py-2.5 px-3 rounded-xl border border-stone-200 hover:bg-stone-50 text-xs font-semibold text-stone-800 inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4 text-emerald-700" />
            CSV (Excel)
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={(e) => void handleFileSelected(e)}
          className="hidden"
        />

        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 py-2.5 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-semibold text-stone-800 inline-flex items-center justify-center gap-1.5"
          >
            <Upload className="w-4 h-4" />
            JSON visszatöltés
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onLoadSampleBooks();
                setStatusMessage('Minta könyvek betöltve.');
              } finally {
                setBusy(false);
              }
            }}
            className="py-2.5 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            Minta könyvek
          </button>
        </div>
      </section>

      {/* Supabase kapcsolat konfiguráció böngészőből */}
      <details className="bg-white rounded-2xl border border-stone-200 p-4">
        <summary className="text-sm font-bold text-stone-900 cursor-pointer flex items-center gap-2">
          <Database className="w-4 h-4 text-amber-700" />
          Supabase kapcsolat beállítása
        </summary>
        <form onSubmit={handleSaveSupabaseConfig} className="space-y-3 mt-3">
          <p className="text-xs text-stone-500 leading-relaxed">
            Ha még nincs `.env` / GitHub Secret beállítva, itt közvetlenül is megadhatod a
            Supabase projekt adatait (a böngészőben tárolódik).
          </p>
          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1">Supabase URL</label>
            <input
              type="url"
              value={sbUrl}
              onChange={(e) => setSbUrl(e.target.value)}
              placeholder="https://xxxxx.supabase.co"
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1">
              Supabase Anon Key
            </label>
            <input
              type="text"
              value={sbKey}
              onChange={(e) => setSbKey(e.target.value)}
              placeholder="eyJhbGci..."
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1">
              Családi e-mail (opcionális, gyorsabb belépéshez)
            </label>
            <input
              type="email"
              value={sbEmail}
              onChange={(e) => setSbEmail(e.target.value)}
              placeholder="csalad@pelda.hu"
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold"
          >
            Kapcsolat mentése
          </button>
        </form>

        {(currentCfg || (sbUrl.trim() && sbKey.trim())) && (
          <div className="mt-4 pt-4 border-t border-stone-200 space-y-3">
            <div>
              <p className="text-xs font-bold text-stone-800">
                Családi beállító link és QR-kód
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5 leading-relaxed">
                Olvasd be egy másik telefonnal vagy küldd el családon belül — az app rögtön
                beállítja ezt a Supabase kapcsolatot (a jelszót külön kell megadni belépéskor).
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleToggleQr()}
                className="flex-1 py-2.5 px-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <QrCode className="w-4 h-4" />
                {qrDataUrl ? 'QR-kód elrejtése' : 'QR-kód mutatása'}
              </button>
              <button
                type="button"
                onClick={() => void handleCopySetupLink()}
                className="flex-1 py-2.5 px-3 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-700" />
                    Másolva!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Link másolása
                  </>
                )}
              </button>
            </div>

            {qrDataUrl && (
              <div className="flex flex-col items-center bg-stone-50 border border-stone-200 rounded-2xl p-4">
                <img
                  src={qrDataUrl}
                  alt="Családi beállító QR-kód"
                  className="w-52 h-52 rounded-xl bg-white p-2 border border-stone-200"
                />
                <p className="text-[11px] text-stone-500 mt-2 text-center">
                  Nyisd meg a telefon kamerájával, majd add meg a családi jelszót.
                </p>
              </div>
            )}
          </div>
        )}
      </details>
    </div>
  );
}
