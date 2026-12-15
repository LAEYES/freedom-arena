import type { PlayerState } from '../game';
import { getPlayerAccessToken } from './supabase';

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '')
  || 'https://freedom-arena-api.aymericlecloitrematernat.workers.dev';

function normalizeApiPlayer(player: PlayerState): PlayerState {
  return {
    ...player,
    npcMemories: Array.isArray(player.npcMemories) ? player.npcMemories : [],
    visitedPoiIds: Array.isArray(player.visitedPoiIds) ? player.visitedPoiIds : [],
    factionStates: Array.isArray(player.factionStates) ? player.factionStates : [],
    quests: Array.isArray(player.quests) ? player.quests : [],
    cards: Array.isArray(player.cards) ? player.cards : [],
    inventory: Array.isArray(player.inventory) ? player.inventory : [],
    professions: Array.isArray(player.professions) ? player.professions : [],
    artifacts: Array.isArray(player.artifacts) ? player.artifacts : [],
    buildings: Array.isArray(player.buildings) ? player.buildings : [],
  };
}

async function playerHeaders(extra?: HeadersInit): Promise<Headers> {
  const token = await getPlayerAccessToken();
  if (!token) throw new Error('Supabase player session unavailable');
  const headers = new Headers(extra);
  headers.set('authorization', `Bearer ${token}`);
  headers.set('accept', 'application/json');
  return headers;
}

export async function loadPlayerApi(): Promise<{ player: PlayerState | null; error: Error | null }> {
  try {
    const response = await fetch(`${API_URL}/player`, {
      headers: await playerHeaders(),
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`Player API GET failed: ${response.status}`);
    const body = await response.json() as { player?: PlayerState | null };
    return { player: body.player ? normalizeApiPlayer(body.player) : null, error: null };
  } catch (error) {
    return { player: null, error: error instanceof Error ? error : new Error('Player API unavailable') };
  }
}

export async function savePlayerApi(player: PlayerState): Promise<{ player: PlayerState | null; error: Error | null }> {
  try {
    const response = await fetch(`${API_URL}/player`, {
      method: 'POST',
      headers: await playerHeaders({ 'content-type': 'application/json' }),
      body: JSON.stringify({ player }),
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`Player API POST failed: ${response.status}`);
    const body = await response.json() as { player?: PlayerState | null };
    return { player: body.player ? normalizeApiPlayer(body.player) : null, error: null };
  } catch (error) {
    return { player: null, error: error instanceof Error ? error : new Error('Player API unavailable') };
  }
}
