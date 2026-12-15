import type { PlayerState } from '../game';

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '')
  || new URL('./api', window.location.href).toString().replace(/\/$/, '');

const SESSION_KEY = 'freedomarena:hostinger:session';

type PlayerSession = { playerId: string; accessToken: string };

function readSession(): PlayerSession | null {
  try {
    const value = window.localStorage.getItem(SESSION_KEY);
    if (!value) return null;
    const parsed = JSON.parse(value) as Partial<PlayerSession>;
    return typeof parsed.playerId === 'string' && typeof parsed.accessToken === 'string'
      ? { playerId: parsed.playerId, accessToken: parsed.accessToken }
      : null;
  } catch {
    return null;
  }
}

async function ensureSession(forceNew = false): Promise<PlayerSession> {
  const existing = forceNew ? null : readSession();
  if (existing) return existing;
  const response = await fetch(`${API_URL}/auth/guest`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: '{}',
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Hostinger guest authentication failed: ${response.status}`);
  const session = await response.json() as PlayerSession;
  if (!session.playerId || !session.accessToken) throw new Error('Invalid Hostinger session response');
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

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

async function playerRequest(path: string, init: RequestInit = {}) {
  let session = await ensureSession();
  const send = (current: PlayerSession) => fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      authorization: `Bearer ${current.accessToken}`,
      accept: 'application/json',
    },
    cache: 'no-store',
  });
  let response = await send(session);
  if (response.status === 401) {
    session = await ensureSession(true);
    response = await send(session);
  }
  return response;
}

export async function loadPlayerApi(): Promise<{ player: PlayerState | null; error: Error | null }> {
  try {
    const response = await playerRequest('/player');
    if (!response.ok) throw new Error(`Hostinger Player API GET failed: ${response.status}`);
    const body = await response.json() as { player?: PlayerState | null };
    return { player: body.player ? normalizeApiPlayer(body.player) : null, error: null };
  } catch (error) {
    return { player: null, error: error instanceof Error ? error : new Error('Hostinger API unavailable') };
  }
}

export async function savePlayerApi(player: PlayerState): Promise<{ player: PlayerState | null; error: Error | null }> {
  try {
    const response = await playerRequest('/player', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ player }),
    });
    if (!response.ok) throw new Error(`Hostinger Player API POST failed: ${response.status}`);
    const body = await response.json() as { player?: PlayerState | null };
    return { player: body.player ? normalizeApiPlayer(body.player) : null, error: null };
  } catch (error) {
    return { player: null, error: error instanceof Error ? error : new Error('Hostinger API unavailable') };
  }
}
