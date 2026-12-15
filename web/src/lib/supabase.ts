import type { PlayerState } from '../game';

// Supabase persistence has been retired from the active runtime.
// Kept as a compatibility shim for older imports during the migration window.
export const supabase = null;
export const isSupabaseConfigured = false;

export async function getPlayerAccessToken(): Promise<null> {
  return null;
}

export async function syncPlayerRemote(_player: PlayerState) {
  return { player: null, error: new Error('Supabase persistence is disabled; use Hostinger API') };
}

export async function loadOrCreatePlayerRemote(_localPlayer: PlayerState) {
  return { player: null, error: new Error('Supabase persistence is disabled; use Hostinger API') };
}
