import { describe, expect, it } from 'vitest';
import { createGameState, dispatchCommand, findPath, getMarketUnitPrice, getTile } from './SimulationKernel';

describe('Freedom Arena simulation kernel', () => {
  it('generates the same 64×64 world from the same seed', () => {
    const a = createGameState(42);
    const b = createGameState(42);
    expect(a.world).toEqual(b.world);
    expect(a.resources).toEqual(b.resources);
    expect(a.world.width).toBe(64);
    expect(a.world.height).toBe(64);
  });

  it('finds a walkable path and never routes through blocking terrain', () => {
    const state = createGameState(7);
    const goal = { x: state.player.position.x + 3, y: state.player.position.y };
    const path = findPath(state, state.player.position, goal);
    expect(path.length).toBeGreaterThan(0);
    expect(path[path.length - 1]).toEqual(goal);
    expect(path.every(position => getTile(state, position)?.walkable)).toBe(true);
  });

  it('rejects non-adjacent and blocked movement without mutating state', () => {
    const state = createGameState(11);
    const result = dispatchCommand(state, { type: 'move', to: { x: 0, y: 0 } });
    expect(result.accepted).toBe(false);
    expect(result.state).toBe(state);
    expect(state.tick).toBe(0);
  });

  it('applies movement as a deterministic state transition', () => {
    const state = createGameState(12);
    const target = { x: state.player.position.x + 1, y: state.player.position.y };
    const result = dispatchCommand(state, { type: 'move', to: target });
    expect(result.accepted).toBe(true);
    if (!result.accepted) return;
    expect(result.state.player.position).toEqual(target);
    expect(result.state.tick).toBe(1);
    expect(result.events[0].type).toBe('moved');
  });

  it('rejects resource collection outside interaction range', () => {
    const state = createGameState(99);
    const node = state.resources[0];
    const result = dispatchCommand(state, { type: 'gather', nodeId: node.id });
    expect(result.accepted).toBe(false);
    expect(result.state).toBe(state);
  });

  it('changes market price in response to available player-market stock', () => {
    const state = createGameState(15);
    const before = getMarketUnitPrice(state, 'iron_ore', 'buy');
    const result = dispatchCommand(state, { type: 'trade', side: 'buy', itemId: 'iron_ore', quantity: 5 });
    expect(result.accepted).toBe(true);
    if (!result.accepted) return;
    expect(getMarketUnitPrice(result.state, 'iron_ore', 'buy')).toBeGreaterThan(before);
    expect(result.state.player.coins).toBeLessThan(state.player.coins);
  });

  it('does not permit crafting when materials are missing', () => {
    const state = createGameState(17);
    const result = dispatchCommand(state, { type: 'craft', recipeId: 'field_blade' });
    expect(result.accepted).toBe(false);
    expect(result.state).toBe(state);
  });
});
