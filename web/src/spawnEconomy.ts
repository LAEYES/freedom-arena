/**
 * Server-authoritative domain primitives for world spawn, loot and player trade.
 * Pure deterministic functions: callers must persist results transactionally on the server.
 */

export type Biome = 'grassland' | 'desert' | 'ruins' | 'eclipse';
export type SpawnKind = 'creature' | 'resource' | 'elite';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic';
export type SpawnPoint = { id: string; zoneId: string; x: number; y: number; kind: SpawnKind; level: number; despawnAt: number };
export type SpawnRequest = {
  zoneId: string; biome: Biome; zoneLevel: number; tick: number; activePlayers: number;
  maxActive?: number; existing?: SpawnPoint[];
};
export type ItemDefinition = {
  id: string; name: string; rarity: Rarity; category: 'material' | 'consumable' | 'equipment';
  baseValue: number; stackLimit: number;
};
export type LootDrop = { itemId: string; quantity: number };
export type InventoryStack = { itemId: string; quantity: number };
export type Wallet = { playerId: string; credits: number };
export type Listing = { id: string; sellerId: string; itemId: string; quantity: number; unitPrice: number; createdAt: number };
export type TradeResult =
  | { ok: true; buyer: Wallet; seller: Wallet; buyerInventory: InventoryStack[]; sellerInventory: InventoryStack[]; listing: Listing; charged: number }
  | { ok: false; reason: 'invalid_listing' | 'self_trade' | 'insufficient_funds' | 'insufficient_stock' | 'invalid_inventory' };

export const ITEM_CATALOG: readonly ItemDefinition[] = [
  { id: 'scrap-metal', name: 'Métal récupéré', rarity: 'common', category: 'material', baseValue: 4, stackLimit: 999 },
  { id: 'fiber-reed', name: 'Fibre des dunes', rarity: 'common', category: 'material', baseValue: 3, stackLimit: 999 },
  { id: 'eclipse-shard', name: 'Éclat d’éclipse', rarity: 'rare', category: 'material', baseValue: 28, stackLimit: 99 },
  { id: 'field-medkit', name: 'Kit médical', rarity: 'uncommon', category: 'consumable', baseValue: 18, stackLimit: 20 },
  { id: 'relic-core', name: 'Noyau relique', rarity: 'epic', category: 'material', baseValue: 120, stackLimit: 20 },
] as const;

const hash = (input: string): number => {
  let value = 2166136261;
  for (let i = 0; i < input.length; i++) value = Math.imul(value ^ input.charCodeAt(i), 16777619);
  return value >>> 0;
};
const unit = (seed: string): number => hash(seed) / 0x100000000;

export function getSpawnBudget(activePlayers: number, maxActive = 18): number {
  if (!Number.isFinite(activePlayers) || activePlayers < 0) return 0;
  return Math.max(0, Math.min(Math.floor(maxActive), Math.ceil(activePlayers * 2.5)));
}

/** Stable spawn set for a zone/tick. Persist spawned IDs and enforce uniqueness in storage. */
export function generateSpawnWave(request: SpawnRequest): SpawnPoint[] {
  const { zoneId, biome, zoneLevel, tick } = request;
  if (!zoneId.trim() || !Number.isInteger(tick) || tick < 0 || !Number.isFinite(zoneLevel) || zoneLevel < 1) return [];
  const existing = request.existing ?? [];
  const budget = Math.max(0, getSpawnBudget(request.activePlayers, request.maxActive));
  const remaining = Math.max(0, budget - existing.filter(s => s.zoneId === zoneId && s.despawnAt > tick).length);
  const count = Math.min(remaining, 6);
  const result: SpawnPoint[] = [];
  for (let i = 0; i < count; i++) {
    const seed = zoneId + ':' + tick + ':' + i;
    const roll = unit(seed + ':kind');
    const kind: SpawnKind = roll > 0.94 && zoneLevel >= 3 ? 'elite' : roll > 0.68 ? 'resource' : 'creature';
    const x = 2 + Math.floor(unit(seed + ':x') * 56);
    const y = 2 + Math.floor(unit(seed + ':y') * 36);
    result.push({
      id: 'spawn-' + hash(seed).toString(16),
      zoneId, x, y, kind,
      level: Math.max(1, Math.floor(zoneLevel + (kind === 'elite' ? 2 : 0) + unit(seed + ':level') * 2)),
      despawnAt: tick + (kind === 'elite' ? 8 : 5),
    });
  }
  return result.filter(point => !existing.some(s => s.id === point.id));
}

/** Deterministic loot roll keyed by encounter ID; retrying the same encounter cannot reroll loot. */
export function rollEncounterLoot(encounterId: string, zoneLevel: number, biome: Biome): LootDrop[] {
  if (!encounterId.trim() || !Number.isInteger(zoneLevel) || zoneLevel < 1) return [];
  const drops: LootDrop[] = [];
  const add = (itemId: string, quantity: number) => {
    if (quantity > 0) drops.push({ itemId, quantity });
  };
  const common = biome === 'desert' ? 'fiber-reed' : 'scrap-metal';
  add(common, 1 + Math.floor(unit(encounterId + ':common') * 3));
  if (unit(encounterId + ':medkit') < 0.16) add('field-medkit', 1);
  if (zoneLevel >= 3 && unit(encounterId + ':shard') < 0.12) add('eclipse-shard', 1);
  if (zoneLevel >= 5 && unit(encounterId + ':relic') < 0.025) add('relic-core', 1);
  return drops;
}

export function addItems(inventory: InventoryStack[], drops: LootDrop[]): InventoryStack[] {
  const next = inventory.map(stack => ({ ...stack }));
  for (const drop of drops) {
    const definition = ITEM_CATALOG.find(item => item.id === drop.itemId);
    if (!definition || !Number.isInteger(drop.quantity) || drop.quantity <= 0) continue;
    let left = drop.quantity;
    for (const stack of next.filter(entry => entry.itemId === drop.itemId)) {
      const room = definition.stackLimit - stack.quantity;
      const moved = Math.min(room, left);
      if (moved > 0) { stack.quantity += moved; left -= moved; }
    }
    while (left > 0) {
      const moved = Math.min(definition.stackLimit, left);
      next.push({ itemId: drop.itemId, quantity: moved });
      left -= moved;
    }
  }
  return next;
}

export function quoteMarketPrice(itemId: string, supply: number, demand: number): number {
  const item = ITEM_CATALOG.find(entry => entry.id === itemId);
  if (!item || !Number.isFinite(supply) || !Number.isFinite(demand) || supply < 0 || demand < 0) return 0;
  const pressure = Math.max(0.5, Math.min(2.5, (demand + 1) / (supply + 1)));
  return Math.max(1, Math.round(item.baseValue * pressure));
}

/** Pure transaction calculation. Persist wallet, inventory, listing and transaction ID atomically. */
export function executePlayerTrade(
  buyer: Wallet, seller: Wallet, sellerInventory: InventoryStack[], buyerInventory: InventoryStack[], listing: Listing, quantity: number,
): TradeResult {
  if (!listing.id || !listing.sellerId || !listing.itemId || !Number.isInteger(listing.quantity) ||
      listing.quantity <= 0 || !Number.isInteger(listing.unitPrice) || listing.unitPrice < 1 ||
      !Number.isInteger(quantity) || quantity <= 0) return { ok: false, reason: 'invalid_listing' };
  if (buyer.playerId === seller.playerId || listing.sellerId !== seller.playerId) return { ok: false, reason: 'self_trade' };
  if (listing.quantity < quantity) return { ok: false, reason: 'insufficient_stock' };
  const definition = ITEM_CATALOG.find(item => item.id === listing.itemId);
  if (!definition || [...sellerInventory, ...buyerInventory].some(stack => !Number.isInteger(stack.quantity) || stack.quantity < 0 || !ITEM_CATALOG.some(item => item.id === stack.itemId))) {
    return { ok: false, reason: 'invalid_inventory' };
  }
  if (!Number.isSafeInteger(buyer.credits) || buyer.credits < 0 || !Number.isSafeInteger(seller.credits) || seller.credits < 0) {\n    return { ok: false, reason: 'invalid_inventory' };\n  }\n  const charged = listing.unitPrice * quantity;\n  if (!Number.isSafeInteger(charged) || buyer.credits < charged) return { ok: false, reason: 'insufficient_funds' };\n  if (!Number.isSafeInteger(seller.credits + charged)) return { ok: false, reason: 'invalid_inventory' };
  const remainingInventory = sellerInventory.map(stack => ({ ...stack }));
  let left = quantity;
  for (const stack of remainingInventory.filter(entry => entry.itemId === listing.itemId)) {
    const moved = Math.min(stack.quantity, left);
    stack.quantity -= moved;
    left -= moved;
  }
  if (left > 0) return { ok: false, reason: 'insufficient_stock' };
  const compact = remainingInventory.filter(stack => stack.quantity > 0);
  return {
    ok: true,
    buyer: { ...buyer, credits: buyer.credits - charged },
    seller: { ...seller, credits: seller.credits + charged },
    sellerInventory: compact,
    buyerInventory: addItems(buyerInventory, [{ itemId: listing.itemId, quantity }]),
    listing: { ...listing, quantity: listing.quantity - quantity },
    charged,
  };
}
