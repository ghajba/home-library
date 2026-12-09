import { describe, expect, it } from 'vitest';
import {
  buildSetupUrl,
  decodeSetupPayload,
  encodeSetupPayload,
} from '../supabase';

describe('setup link encoding', () => {
  it('round-trips Supabase config with family email', () => {
    const token = encodeSetupPayload({
      url: 'https://demo-project.supabase.co',
      anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.demo_key_123456',
      familyEmail: 'csalad@pelda.hu',
    });

    const decoded = decodeSetupPayload(token);
    expect(decoded).toEqual({
      url: 'https://demo-project.supabase.co',
      anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.demo_key_123456',
      familyEmail: 'csalad@pelda.hu',
    });
  });

  it('builds a fragment-based setup URL and rejects invalid payloads', () => {
    const url = buildSetupUrl('https://ghajba.github.io/home-library/', {
      url: 'https://demo-project.supabase.co',
      anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.demo_key_123456',
    });
    expect(url.startsWith('https://ghajba.github.io/home-library/#setup=')).toBe(true);
    expect(decodeSetupPayload('not-valid-base64')).toBeNull();
  });
});
