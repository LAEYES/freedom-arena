import type { PlayerState } from '../game';
import { supabase } from './supabase';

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
  };
}

async function getAuthorizationHeader(): Promise<string> {
  if (!supabase) throw new Error('Supabase Auth is not configured');

  let { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  if (!data.session) {
    const anonymous = await supabase.auth.signInAnonymously();
    if (anonymous.error || !anonymous.data.session) {
      throw anonymous.error ?? new Error('Supabase anonymous sign-in failed');
    }
    data = { ...data, session: anonymous.data.session };
  }

  return `Bearer ${data.session!.access_token}`;
}

export async function loadPlayerApi(): Promise<{ player: PlayerState | null; error: Error | null }> {
  try {
    const authorization = await getAuthorizationHeader();
    const response = await fetch(`${API_URL}/player`, {
      headers: { accept: 'application/json', authorization },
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
    const authorization = await getAuthorizationHeader();
    const response = await fetch(`${API_URL}/player`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json', authorization },
      body: JSON.stringify({ player }),
    });
    if (!response.ok) throw new Error(`Player API POST failed: ${response.status}`);
    const body = await response.json() as { player?: PlayerState | null };
    return { player: body.player ? normalizeApiPlayer(body.player) : null, error: null };
  } catch (error) {
    return { player: null, error: error instanceof Error ? error : new Error('Player API unavailable') };
  }
}
