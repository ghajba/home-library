import { useState, type FormEvent } from 'react';
import { BookOpen, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { getRememberedEmail, setRememberedEmail, verifyLocalPin } from '../lib/auth';
import { getSupabaseClient, resolveSupabaseConfig } from '../lib/supabase';

interface AuthGateProps {
  mode: 'supabase-login' | 'local-pin';
  onAuthenticated: () => void;
  onUseLocalOffline?: () => void;
}

export function AuthGate({ mode, onAuthenticated, onUseLocalOffline }: AuthGateProps) {
  const cfg = resolveSupabaseConfig();
  const presetEmail = cfg?.familyEmail ?? '';
  const [email, setEmail] = useState(() => presetEmail || getRememberedEmail());
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSupabaseSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const client = getSupabaseClient();
    if (!client) {
      setError('A Supabase kapcsolat nincs beállítva.');
      return;
    }

    const targetEmail = (presetEmail || email).trim();
    if (!targetEmail || !password) {
      setError('Add meg az e-mail címet és a jelszót.');
      return;
    }

    setLoading(true);
    try {
      const { error: authError } = await client.auth.signInWithPassword({
        email: targetEmail,
        password,
      });
      if (authError) {
        setError('Hibás belépési adatok vagy jelszó.');
        return;
      }
      setRememberedEmail(targetEmail);
      onAuthenticated();
    } catch {
      setError('Hálózati hiba a belépés közben.');
    } finally {
      setLoading(false);
    }
  }

  async function handlePinSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const ok = await verifyLocalPin(pin);
      if (!ok) {
        setError('Hibás PIN kód.');
        setPin('');
        return;
      }
      onAuthenticated();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[#faf7f2] flex flex-col items-center justify-center p-5">
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-sm border border-stone-200/80 p-6 sm:p-7">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mb-3 shadow-inner">
            <BookOpen className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">Könyvespolc</h1>
          <p className="text-sm text-stone-500 mt-1">
            {mode === 'supabase-login'
              ? 'Családi könyvtár belépés'
              : 'Add meg a családi PIN kódot a feloldáshoz'}
          </p>
        </div>

        {mode === 'supabase-login' ? (
          <form onSubmit={handleSupabaseSubmit} className="space-y-4">
            {presetEmail ? (
              <div className="flex items-center gap-2 text-xs text-stone-600 bg-stone-50 border border-stone-200 rounded-xl px-3 py-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span className="truncate">Családi fiók: {presetEmail}</span>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1.5">
                  E-mail cím
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="csalad@pelda.hu"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-700"
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1.5">
                Családi jelszó / PIN
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-700"
                  required
                />
              </div>
            </div>

            {error && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-amber-800 hover:bg-amber-900 active:scale-[0.99] text-white font-semibold text-sm transition disabled:opacity-60"
            >
              {loading ? 'Belépés...' : 'Belépés a könyvtárba'}
            </button>

            {onUseLocalOffline && (
              <button
                type="button"
                onClick={onUseLocalOffline}
                className="w-full py-2 text-xs text-stone-500 hover:text-stone-700 transition"
              >
                Folytatás csak ezen az eszközön (helyi mód)
              </button>
            )}
          </form>
        ) : (
          <form onSubmit={handlePinSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1.5">
                PIN kód
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="••••"
                  className="w-full pl-10 pr-3.5 py-3 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-900 text-center text-lg tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-700"
                  required
                />
              </div>
            </div>

            {error && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-amber-800 hover:bg-amber-900 text-white font-semibold text-sm transition disabled:opacity-60"
            >
              {loading ? 'Ellenőrzés...' : 'Feloldás'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
