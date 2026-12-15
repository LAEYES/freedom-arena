import { describe, expect, it } from 'vitest';
import { addItems, executePlayerTrade, generateSpawnWave, getSpawnBudget, quoteMarketPrice, rollEncounterLoot } from './spawnEconomy';

describe('spawn director', () => {
  it('scales spawn budget and clamps it', () => {
    expect(getSpawnBudget(0)).toBe(0);
    expect(getSpawnBudget(2)).toBe(5);
    expect(getSpawnBudget(100)).toBe(18);
  });
  it('generates stable bounded spawn IDs and respects existing active spawns', () => {
    const request = { zoneId: 'dustlands', biome: 'desert' as const, zoneLevel: 2, tick: 40, activePlayers: 2 };
    const first = generateSpawnWave(request);
    expect(generateSpawnWave(request)).toEqual(first);
    expect(first).toHaveLength(5);
    expect(first.every(s => s.x >= 2 && s.x <= 57 && s.y >= 2 && s.y <= 37)).toBe(true);
    expect(generateSpawnWave({ ...request, existing: first })).toHaveLength(0);
  });
  it('returns no spawns for invalid input', () => {
    expect(generateSpawnWave({ zoneId: '', biome: 'grassland', zoneLevel: 1, tick: -1, activePlayers: 1 })).toEqual([]);
  });
});

describe('items and player economy', () => {
  it('makes loot deterministic per encounter', () => {
    expect(rollEncounterLoot('encounter-abc', 5, 'eclipse')).toEqual(rollEncounterLoot('encounter-abc', 5, 'eclipse'));
  });
  it('stacks items up to catalog limits', () => {
    expect(addItems([{ itemId: 'scrap-metal', quantity: 998 }], [{ itemId: 'scrap-metal', quantity: 3 }]))
      .toEqual([{ itemId: 'scrap-metal', quantity: 999 }, { itemId: 'scrap-metal', quantity: 2 }]);
  });
  it('prices goods from bounded supply/demand pressure', () => {
    expect(quoteMarketPrice('scrap-metal', 0, 100)).toBe(10);
    expect(quoteMarketPrice('scrap-metal', 100, 0)).toBe(2);
  });
  it('executes a valid trade without minting credits', () => {
    const result = executePlayerTrade(
      { playerId: 'buyer', credits: 100 }, { playerId: 'seller', credits: 10 },
      [{ itemId: 'field-medkit', quantity: 3 }], [],
      { id: 'listing-1', sellerId: 'seller', itemId: 'field-medkit', quantity: 3, unitPrice: 12, createdAt: 1 }, 2,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.buyer.credits).toBe(76);
      expect(result.seller.credits).toBe(34);
      expect(result.listing.quantity).toBe(1);
      expect(result.sellerInventory).toEqual([{ itemId: 'field-medkit', quantity: 1 }]);
      expect(result.buyerInventory).toEqual([{ itemId: 'field-medkit', quantity: 2 }]);
    }
  });
  it('rejects self-trade, overspending and inventory duplication', () => {
    const listing = { id: 'x', sellerId: 'seller', itemId: 'scrap-metal', quantity: 5, unitPrice: 10, createdAt: 1 };
    expect(executePlayerTrade({ playerId: 'seller', credits: 100 }, { playerId: 'seller', credits: 0 }, [{ itemId: 'scrap-metal', quantity: 5 }], [], listing, 1))
      .toMatchObject({ ok: false, reason: 'self_trade' });
    expect(executePlayerTrade({ playerId: 'buyer', credits: 1 }, { playerId: 'seller', credits: 0 }, [{ itemId: 'scrap-metal', quantity: 5 }], [], listing, 1))
      .toMatchObject({ ok: false, reason: 'insufficient_funds' });
    expect(executePlayerTrade({ playerId: 'buyer', credits: 100 }, { playerId: 'seller', credits: 0 }, [{ itemId: 'scrap-metal', quantity: 1 }], [], listing, 2))
      .toMatchObject({ ok: false, reason: 'insufficient_stock' });
    expect(executePlayerTrade({ playerId: 'buyer', credits: -1 }, { playerId: 'seller', credits: 0 }, [{ itemId: 'scrap-metal', quantity: 5 }], [], listing, 1))
      .toMatchObject({ ok: false, reason: 'invalid_inventory' });
  });
});
