import type { WorldTilePosition } from '../game';

export type ZonePresence = {
  playerId: string;
  name: string;
  zoneId: string;
  worldTile: WorldTilePosition;
  faction: string;
  updatedAt: number;
};

export type ZonePresenceCallbacks = {
  onSync?: (players: ZonePresence[]) => void;
  onJoin?: (player: ZonePresence) => void;
  onLeave?: (playerId: string) => void;
  onUpdate?: (player: ZonePresence) => void;
};

// Presence transport is intentionally disabled until the Hostinger-backed
// multiplayer gateway is implemented. No external realtime provider is used.
export async function joinZonePresence(
  _zoneId: string,
  _player: ZonePresence,
  _callbacks: ZonePresenceCallbacks = {},
): Promise<{ channel: null; stop: () => Promise<void> }> {
  return { channel: null, stop: async () => {} };
}

export async function updateZonePresence(_channel: null, _player: ZonePresence): Promise<void> {
  // Hostinger presence transport will be added in a separate server-authoritative phase.
}
