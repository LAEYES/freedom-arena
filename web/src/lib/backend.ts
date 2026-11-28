import type { PlayerState } from '../game';
import { loadPlayerApi, savePlayerApi } from './api';

export const isBackendConfigured = Boolean(
  (import.meta.env.VITE_API_URL as string | undefined)?.trim()
);

export async function syncPlayerRemote(player: PlayerState) {
  return savePlayerApi(player);
}

export async function loadOrCreatePlayerRemote(localPlayer: PlayerState) {
  const loaded = await loadPlayerApi();
  if (loaded.error || loaded.player) return loaded;
  return savePlayerApi(localPlayer);
}
