import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
  familyEmail?: string;
}

const STORAGE_KEY = 'konyvespolc.supabaseConfig';

export function getSavedSupabaseConfig(): SupabaseRuntimeConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SupabaseRuntimeConfig>;
    if (parsed.url && parsed.anonKey) {
      return {
        url: parsed.url.trim(),
        anonKey: parsed.anonKey.trim(),
        familyEmail: parsed.familyEmail?.trim() || undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSupabaseConfig(config: SupabaseRuntimeConfig | null): void {
  if (!config) {
    localStorage.removeItem(STORAGE_KEY);
  } else {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  }
  cachedClient = null;
  cachedKey = '';
}

export function resolveSupabaseConfig(): SupabaseRuntimeConfig | null {
  const override = getSavedSupabaseConfig();
  if (override) return override;

  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  const envEmail = (import.meta.env.VITE_FAMILY_EMAIL as string | undefined)?.trim();

  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey, familyEmail: envEmail || undefined };
  }
  return null;
}

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = resolveSupabaseConfig();
  if (!cfg) return null;
  const key = `${cfg.url}::${cfg.anonKey}`;
  if (cachedClient && cachedKey === key) {
    return cachedClient;
  }
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedKey = key;
  return cachedClient;
}

const SETUP_HASH_PREFIX = '#setup=';

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeSetupPayload(config: SupabaseRuntimeConfig): string {
  const compact: Record<string, string> = {
    u: config.url.trim(),
    k: config.anonKey.trim(),
  };
  if (config.familyEmail?.trim()) {
    compact.e = config.familyEmail.trim();
  }
  return toBase64Url(JSON.stringify(compact));
}

export function decodeSetupPayload(token: string): SupabaseRuntimeConfig | null {
  try {
    const parsed = JSON.parse(fromBase64Url(token.trim())) as {
      u?: unknown;
      k?: unknown;
      e?: unknown;
    };
    if (typeof parsed.u !== 'string' || typeof parsed.k !== 'string') return null;
    const url = parsed.u.trim();
    const anonKey = parsed.k.trim();
    if (!url.startsWith('https://') || anonKey.length < 10) return null;
    return {
      url,
      anonKey,
      familyEmail: typeof parsed.e === 'string' && parsed.e.trim() ? parsed.e.trim() : undefined,
    };
  } catch {
    return null;
  }
}

export function buildSetupUrl(baseUrl: string, config: SupabaseRuntimeConfig): string {
  const cleanBase = baseUrl.split('#')[0];
  return `${cleanBase}${SETUP_HASH_PREFIX}${encodeSetupPayload(config)}`;
}

export function applySetupFromUrlHash(): SupabaseRuntimeConfig | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  if (!hash.startsWith(SETUP_HASH_PREFIX)) return null;

  const token = hash.slice(SETUP_HASH_PREFIX.length);
  const parsed = decodeSetupPayload(token);
  // A hash-t mindenképp eltávolítjuk a címsorból, hogy ne maradjon előzményekben
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  if (!parsed) return null;

  saveSupabaseConfig(parsed);
  return parsed;
}
