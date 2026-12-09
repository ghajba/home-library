const PIN_HASH_KEY = 'konyvespolc.localPinHash';
const REMEMBERED_EMAIL_KEY = 'konyvespolc.rememberedEmail';
const LOCAL_UNLOCKED_KEY = 'konyvespolc.localUnlockedSession';

export async function hashPin(pin: string): Promise<string> {
  const normalized = pin.trim();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(`konyvespolc:${normalized}`);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback nem-HTTPS környezethez
  let h = 5381;
  for (let i = 0; i < normalized.length; i++) {
    h = (h * 33) ^ normalized.charCodeAt(i);
  }
  return `fb-${(h >>> 0).toString(16)}`;
}

export function hasLocalPin(): boolean {
  return Boolean(localStorage.getItem(PIN_HASH_KEY));
}

export async function setLocalPin(pin: string): Promise<void> {
  const hash = await hashPin(pin);
  localStorage.setItem(PIN_HASH_KEY, hash);
  sessionStorage.setItem(LOCAL_UNLOCKED_KEY, '1');
}

export function clearLocalPin(): void {
  localStorage.removeItem(PIN_HASH_KEY);
  sessionStorage.removeItem(LOCAL_UNLOCKED_KEY);
}

export async function verifyLocalPin(pin: string): Promise<boolean> {
  const saved = localStorage.getItem(PIN_HASH_KEY);
  if (!saved) return true;
  const candidate = await hashPin(pin);
  if (candidate === saved) {
    sessionStorage.setItem(LOCAL_UNLOCKED_KEY, '1');
    return true;
  }
  return false;
}

export function isLocalSessionUnlocked(): boolean {
  if (!hasLocalPin()) return true;
  return sessionStorage.getItem(LOCAL_UNLOCKED_KEY) === '1';
}

export function lockLocalSession(): void {
  sessionStorage.removeItem(LOCAL_UNLOCKED_KEY);
}

export function getRememberedEmail(): string {
  return localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? '';
}

export function setRememberedEmail(email: string): void {
  if (email.trim()) {
    localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim());
  }
}
