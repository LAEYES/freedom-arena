import { describe, expect, it } from 'vitest';
import { applyNpcInteraction, applyPoiReward, buildWorkshop, craftArtifact, createStarterPlayer, getMarketQuote, fuseCards, getCardFusionCost, getNextRarity, isValidPlayerState, normalizePlayer, upgradeCard, type Card } from './game';
import { generateWorldEvent, getSpawnTile, getWorldEventPhase, getWorldEventPoint, getWorldEventProgress, zones } from './world';

describe('RPGQG core', () => {
  const base = createStarterPlayer('Test');
  const a: Card = { id: 'a', name: 'A', rarity: 'Common', power: 10, defense: 5, vitality: 20, xp: 50, level: 1 };
  const b: Card = { id: 'b', name: 'B', rarity: 'Common', power: 14, defense: 7, vitality: 30, xp: 100, level: 2 };

  it('spawns new players on walkable terrain and repairs legacy blocked spawn coordinates', () => {
    expect(base.worldTile).toEqual(getSpawnTile());
    const { worldSchemaVersion: _currentSchema, ...legacySave } = base;
    const legacy = normalizePlayer({ ...legacySave, worldTile: { x: 0, y: 0 } });
    expect(legacy.worldTile).toEqual(getSpawnTile());
    const valid = normalizePlayer({ ...base, worldTile: getSpawnTile() });
    expect(valid.worldTile).toEqual(getSpawnTile());
  });

  it('migrates an unversioned legacy save without changing progression or inventory', () => {
    const legacy = normalizePlayer({ name: 'Legacy', worldTile: { x: 30, y: 20 }, xp: 240, inventory: [{ itemId: 'wood', quantity: 7 }] });
    expect(legacy).toMatchObject({ worldSchemaVersion: 2, name: 'Legacy', xp: 240, inventory: [{ itemId: 'wood', quantity: 7 }] });
    expect(legacy.worldTile).toEqual(getSpawnTile());
  });

  it('validates starter state and rarity progression', () => {
    expect(isValidPlayerState(base)).toBe(true);
    expect(getNextRarity('Common')).toBe('Rare');
    expect(getNextRarity('Legendary')).toBeNull();
    expect(getCardFusionCost('Common')).toBe(2);
  });

  it('fuses funded cards and transfers equipment', () => {
    const fused = fuseCards({ ...base, cards: [a, b], fusionMaterials: 2, equippedCardId: 'a' }, 'a', 'b');
    expect(fused.cards).toHaveLength(1);
    expect(fused.cards[0].rarity).toBe('Rare');
    expect(fused.fusionMaterials).toBe(0);
    expect(fused.equippedCardId).toBe(fused.cards[0].id);
  });

  it('blocks underfunded fusion and rejects duplicate ids', () => {
    expect(fuseCards({ ...base, cards: [a, b], fusionMaterials: 1, equippedCardId: 'a' }, 'a', 'b').cards).toHaveLength(2);
    const legacy = normalizePlayer({ ...base, cards: [{ ...a, id: 'x' }, { ...a, id: 'x' }] });
    expect(isValidPlayerState(legacy)).toBe(false);
  });

  it('applies a single card upgrade', () => {
    expect(upgradeCard(a, 100)).toMatchObject({ level: 2, power: 13, defense: 7, vitality: 25 });
  });

  it('collects biome materials and advances the matching profession from POI loot', () => {
    const next = applyPoiReward({ ...base, zoneId: 'dustlands' }, 'loot', { resourceYield: 2 }, 'dustlands:1');
    expect(next.inventory).toEqual([{ itemId: 'iron_ore', quantity: 2 }, { itemId: 'stone', quantity: 2 }]);
    expect(next.professions.find(p => p.profession === 'mining')).toMatchObject({ level: 1, xp: 10 });
  });

  it('crafts artifacts only when all recipe materials are available', () => {
    const insufficient = craftArtifact(base, 'iron_relic');
    expect(insufficient).toBe(base);
    const funded = { ...base, inventory: [{ itemId: 'iron_ore' as const, quantity: 4 }, { itemId: 'stone' as const, quantity: 2 }], buildings: [{ id: 'w1', type: 'workshop' as const, zoneId: 'outpost', x: 0, y: 0, level: 1, createdAt: 1 }] };
    const crafted = craftArtifact(funded, 'iron_relic');
    expect(crafted.artifacts).toHaveLength(1);
    expect(crafted.artifacts[0]).toMatchObject({ name: 'Relique de fer', rarity: 'Rare', power: 10 });
    expect(crafted.inventory).toHaveLength(0);
    expect(crafted.professions.find(p => p.profession === 'crafting')?.xp).toBe(25);
  });

  it('quotes deterministic market prices from local supply and player stock', () => {
    const outpost = getMarketQuote(base, 'wood');
    const dustlands = getMarketQuote({ ...base, zoneId: 'dustlands' }, 'wood');
    expect(outpost.buyPrice).toBeGreaterThanOrEqual(1);
    expect(outpost.sellPrice).toBeLessThan(outpost.buyPrice);
    expect(dustlands.scarcity).toBeGreaterThan(outpost.scarcity);
    expect(getMarketQuote(base, 'wood')).toEqual(outpost);
  });

  it('builds one workshop per zone and charges its material cost', () => {
    const stocked = { ...base, inventory: [{ itemId: 'wood' as const, quantity: 8 }, { itemId: 'stone' as const, quantity: 5 }] };
    const built = buildWorkshop(stocked);
    expect(built.buildings).toHaveLength(1);
    expect(built.inventory).toEqual([{ itemId: 'wood', quantity: 2 }, { itemId: 'stone', quantity: 1 }]);
    expect(buildWorkshop(built)).toBe(built);
  });

  it('prevents artifact crafting outside a workshop zone', () => {
    const funded = { ...base, inventory: [{ itemId: 'iron_ore' as const, quantity: 4 }, { itemId: 'stone' as const, quantity: 2 }] };
    expect(craftArtifact(funded, 'iron_relic')).toBe(funded);
  });

  it('normalizes legacy saves with empty economy collections', () => {
    const legacy = normalizePlayer({ ...base, inventory: undefined, professions: undefined, artifacts: undefined });
    expect(legacy.inventory).toEqual([]);
    expect(legacy.professions).toHaveLength(4);
    expect(legacy.artifacts).toEqual([]);
    expect(legacy.buildings).toEqual([]);
    expect(isValidPlayerState(legacy)).toBe(true);
  });

  it('persists NPC interaction into XP, faction state and relationship memory', () => {
    const next = applyNpcInteraction({ ...base, quests: base.quests.map(q => q.id === 'faction-1' ? { ...q, progress: 2 } : q) }, 'Nomads', 'dialogue', 'dustlands:npc:1');
    expect(next.xp).toBe(23);
    expect(next.factionStates.find(f => f.faction === 'Nomads')).toMatchObject({ influence: 102, reputation: 2 });
    expect(next.npcMemories).toHaveLength(1);
    expect(next.npcMemories[0]).toMatchObject({ npcId: 'dustlands:npc:1', trust: 2, encounters: 1 });
    expect(next.quests.find(q => q.id === 'faction-1')).toMatchObject({ progress: 3, completed: true, rewardClaimed: true });
    expect(next.worldResources).toBe(4);
  });
});

describe('world events', () => {
  it('keeps event points inside map bounds', () => {
    const event = generateWorldEvent(zones[0], 4, 10, 2, 100);
    const point = getWorldEventPoint(event);
    expect(point.x).toBeGreaterThanOrEqual(4);
    expect(point.x).toBeLessThanOrEqual(59);
    expect(point.y).toBeGreaterThanOrEqual(4);
    expect(point.y).toBeLessThanOrEqual(59);
  });

  it('clamps progress and exposes lifecycle phases', () => {
    const event = generateWorldEvent(zones[0], 4, 10, 2, 100);
    expect(getWorldEventProgress(event, 0)).toBe(0);
    expect(getWorldEventProgress(event, event.duration)).toBe(100);
    expect(getWorldEventProgress(event, event.duration + 99)).toBe(100);
    const phased = { ...event, duration: 10 };
    expect(getWorldEventPhase(phased, 1)).toBe('active');
    expect(getWorldEventPhase(phased, 5)).toBe('urgent');
    expect(getWorldEventPhase(phased, 8)).toBe('expiring');
  });
});
