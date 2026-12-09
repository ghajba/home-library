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
