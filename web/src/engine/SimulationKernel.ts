export const GAME_ENGINE_VERSION = 1 as const;
export const WORLD_SIZE = 64 as const;

export type Position = { x: number; y: number };
export type Terrain = 'grass' | 'forest' | 'water' | 'rock' | 'wall';
export type ResourceId = 'wood' | 'stone' | 'iron_ore' | 'crystal_shard' | 'fiber';
export type EnemyKind = 'scout' | 'raider' | 'warden';

export type Tile = {
  x: number;
  y: number;
  terrain: Terrain;
  walkable: boolean;
  movementCost: number;
};
export type ResourceNode = { id: string; itemId: ResourceId; position: Position; amount: number };
export type Enemy = {
  id: string;
  kind: EnemyKind;
  name: string;
  position: Position;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  xpReward: number;
};
export type Inventory = Partial<Record<ResourceId, number>>;
export type GameState = {
  engineVersion: typeof GAME_ENGINE_VERSION;
  seed: number;
  tick: number;
  status: 'running' | 'defeat';
  world: { width: number; height: number; tiles: Tile[] };
  player: {
    position: Position;
    hp: number;
    maxHp: number;
    stamina: number;
    maxStamina: number;
    level: number;
    xp: number;
    coins: number;
    weaponPower: number;
    inventory: Inventory;
  };
  resources: ResourceNode[];
  enemies: Enemy[];
  market: { stock: Record<ResourceId, number>; basePrice: Record<ResourceId, number> };
  journal: string[];
};
export type GameCommand =
  | { type: 'move'; to: Position }
  | { type: 'gather'; nodeId: string }
  | { type: 'attack'; enemyId: string }
  | { type: 'craft'; recipeId: 'field_blade' }
  | { type: 'trade'; side: 'buy' | 'sell'; itemId: ResourceId; quantity: number };
export type GameEvent =
  | { type: 'moved'; from: Position; to: Position }
  | { type: 'gathered'; itemId: ResourceId; quantity: number }
  | { type: 'damage'; target: 'player' | 'enemy'; amount: number }
  | { type: 'enemy-defeated'; enemyId: string; xp: number }
  | { type: 'level-up'; level: number }
  | { type: 'crafted'; itemId: 'field_blade' }
  | { type: 'trade'; side: 'buy' | 'sell'; itemId: ResourceId; quantity: number; unitPrice: number };
export type CommandResult = { accepted: true; state: GameState; events: GameEvent[] } | { accepted: false; state: GameState; events: []; reason: string };

const RESOURCE_IDS: ResourceId[] = ['wood', 'stone', 'iron_ore', 'crystal_shard', 'fiber'];
const BASE_PRICES: Record<ResourceId, number> = { wood: 4, stone: 3, iron_ore: 9, crystal_shard: 16, fiber: 5 };
const NEIGHBORS: Position[] = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];

function hash(seed: number, x: number, y: number): number {
  let value = (seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263)) | 0;
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return (value ^ (value >>> 16)) >>> 0;
}
function manhattan(a: Position, b: Position): number { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
function tileIndex(x: number, y: number, width: number): number { return y * width + x; }
export function getTile(state: GameState, position: Position): Tile | undefined {
  if (position.x < 0 || position.y < 0 || position.x >= state.world.width || position.y >= state.world.height) return undefined;
  return state.world.tiles[tileIndex(position.x, position.y, state.world.width)];
}

function generateTerrain(seed: number, x: number, y: number, width: number, height: number): Tile {
  const edge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
  const centerX = Math.floor(width / 2), centerY = Math.floor(height / 2);
  const spawnSafe = Math.abs(x - centerX) <= 4 && Math.abs(y - centerY) <= 4;
  const roll = hash(seed, x, y) % 100;
  const terrain: Terrain = edge ? 'wall' : spawnSafe ? 'grass'
    : roll < 5 ? 'water' : roll < 11 ? 'rock' : roll < 25 ? 'forest' : 'grass';
  return { x, y, terrain, walkable: terrain === 'grass' || terrain === 'forest', movementCost: terrain === 'forest' ? 2 : 1 };
}

export function createGameState(seed = 20261216): GameState {
  const normalizedSeed = Number.isFinite(seed) ? Math.floor(seed) >>> 0 : 20261216;
  const width = WORLD_SIZE, height = WORLD_SIZE;
  const tiles = Array.from({ length: width * height }, (_, index) =>
    generateTerrain(normalizedSeed, index % width, Math.floor(index / width), width, height));
  const center = { x: width >> 1, y: height >> 1 };
  const resources: ResourceNode[] = [];
  for (const tile of tiles) {
    if (!tile.walkable || manhattan(tile, center) < 7 || hash(normalizedSeed ^ 0x51f15e, tile.x, tile.y) % 1000 >= 18) continue;
    const itemId = RESOURCE_IDS[hash(normalizedSeed ^ 0x7f4a7c, tile.x, tile.y) % RESOURCE_IDS.length];
    resources.push({ id: `node-${tile.x}-${tile.y}`, itemId, position: { x: tile.x, y: tile.y }, amount: 2 + hash(normalizedSeed, tile.y, tile.x) % 4 });
  }
  const enemyTile = tiles.find(tile => tile.walkable && manhattan(tile, center) >= 8 && manhattan(tile, center) <= 14);
  const enemy: Enemy = {
    id: 'frontier-scout-01', kind: 'scout', name: 'Éclaireur de la frontière',
    position: enemyTile ? { x: enemyTile.x, y: enemyTile.y } : { x: center.x + 5, y: center.y },
    hp: 42, maxHp: 42, attack: 8, defense: 2, xpReward: 35,
  };
  return {
    engineVersion: GAME_ENGINE_VERSION, seed: normalizedSeed, tick: 0, status: 'running',
    world: { width, height, tiles },
    player: { position: center, hp: 100, maxHp: 100, stamina: 100, maxStamina: 100, level: 1, xp: 0, coins: 50, weaponPower: 0, inventory: {} },
    resources, enemies: [enemy],
    market: { stock: { wood: 30, stone: 25, iron_ore: 16, crystal_shard: 8, fiber: 24 }, basePrice: { ...BASE_PRICES } },
    journal: ['Vous arrivez à l’avant-poste de la Frontière.'],
  };
}

export function findPath(state: GameState, start: Position, goal: Position): Position[] {
  if (!getTile(state, start)?.walkable || !getTile(state, goal)?.walkable) return [];
  const width = state.world.width;
  const key = (p: Position) => tileIndex(p.x, p.y, width);
  const startKey = key(start), goalKey = key(goal);
  const open: Position[] = [start];
  const cameFrom = new Map<number, number>();
  const costs = new Map<number, number>([[startKey, 0]]);
  while (open.length) {
    open.sort((a, b) => (costs.get(key(a))! + manhattan(a, goal)) - (costs.get(key(b))! + manhattan(b, goal)));
    const current = open.shift()!;
    const currentKey = key(current);
    if (currentKey === goalKey) {
      const path: Position[] = [];
      let cursor = goalKey;
      while (cursor !== startKey) {
        path.push({ x: cursor % width, y: Math.floor(cursor / width) });
        const previous = cameFrom.get(cursor);
        if (previous === undefined) return [];
        cursor = previous;
      }
      return path.reverse();
    }
    for (const offset of NEIGHBORS) {
      const next = { x: current.x + offset.x, y: current.y + offset.y };
      const tile = getTile(state, next);
      if (!tile?.walkable) continue;
      const nextKey = key(next), nextCost = costs.get(currentKey)! + tile.movementCost;
      if (nextCost >= (costs.get(nextKey) ?? Number.POSITIVE_INFINITY)) continue;
      costs.set(nextKey, nextCost);
      cameFrom.set(nextKey, currentKey);
      if (!open.some(p => key(p) === nextKey)) open.push(next);
    }
  }
  return [];
}

function reject(state: GameState, reason: string): CommandResult { return { accepted: false, state, events: [], reason }; }
function appendJournal(state: GameState, message: string): GameState {
  return { ...state, journal: [...state.journal.slice(-49), message] };
}
function addXp(state: GameState, amount: number): { state: GameState; events: GameEvent[] } {
  const xp = state.player.xp + amount;
  const level = Math.min(100, 1 + Math.floor(xp / 100));
  const events: GameEvent[] = level > state.player.level ? [{ type: 'level-up', level }] : [];
  return { state: { ...state, player: { ...state.player, xp, level, maxHp: state.player.maxHp + (level - state.player.level) * 8, hp: Math.min(state.player.maxHp + (level - state.player.level) * 8, state.player.hp + (level - state.player.level) * 8) } }, events };
}
function withTick(state: GameState): GameState { return { ...state, tick: state.tick + 1 }; }

export function getMarketUnitPrice(state: GameState, itemId: ResourceId, side: 'buy' | 'sell'): number {
  const stock = state.market.stock[itemId];
  const scarcity = Math.max(0.65, Math.min(2.5, 1.5 - stock / 40));
  const buy = Math.max(1, Math.ceil(state.market.basePrice[itemId] * scarcity));
  return side === 'buy' ? buy : Math.max(1, Math.floor(buy * 0.55));
}

export function dispatchCommand(state: GameState, command: GameCommand): CommandResult {
  if (state.status !== 'running') return reject(state, 'La partie est terminée.');
  const player = state.player;
  if (command.type === 'move') {
    const distance = manhattan(player.position, command.to);
    if (distance !== 1) return reject(state, 'Le déplacement doit viser une case adjacente.');
    const tile = getTile(state, command.to);
    if (!tile?.walkable) return reject(state, 'Terrain infranchissable.');
    if (state.enemies.some(enemy => enemy.position.x === command.to.x && enemy.position.y === command.to.y)) return reject(state, 'Une unité bloque cette case.');
    const cost = tile.movementCost;
    if (player.stamina < cost) return reject(state, 'Endurance insuffisante.');
    const next = withTick({ ...state, player: { ...player, position: command.to, stamina: player.stamina - cost } });
    return { accepted: true, state: appendJournal(next, `Déplacement vers ${command.to.x}, ${command.to.y}.`), events: [{ type: 'moved', from: player.position, to: command.to }] };
  }
  if (command.type === 'gather') {
    const node = state.resources.find(entry => entry.id === command.nodeId);
    if (!node || manhattan(player.position, node.position) > 1) return reject(state, 'Ressource absente ou hors de portée.');
    if (player.stamina < 3) return reject(state, 'Endurance insuffisante pour récolter.');
    const quantity = Math.min(node.amount, 1 + (hash(state.seed, state.tick, node.position.x) % 2));
    const inventory = { ...player.inventory, [node.itemId]: (player.inventory[node.itemId] ?? 0) + quantity };
    const resources = node.amount === quantity ? state.resources.filter(entry => entry.id !== node.id)
      : state.resources.map(entry => entry.id === node.id ? { ...entry, amount: entry.amount - quantity } : entry);
    const next = withTick({ ...state, player: { ...player, inventory, stamina: player.stamina - 3 }, resources });
    const trained = addXp(next, 5);
    return { accepted: true, state: appendJournal(trained.state, `Récolte : +${quantity} ${node.itemId}.`), events: [{ type: 'gathered', itemId: node.itemId, quantity }, ...trained.events] };
  }
  if (command.type === 'attack') {
    const enemy = state.enemies.find(entry => entry.id === command.enemyId);
    if (!enemy || manhattan(player.position, enemy.position) > 1) return reject(state, 'Cible absente ou hors de portée.');
    if (player.stamina < 5) return reject(state, 'Endurance insuffisante pour attaquer.');
    const dealt = Math.max(1, 12 + player.level * 2 + player.weaponPower - enemy.defense);
    const enemyHp = Math.max(0, enemy.hp - dealt);
    const events: GameEvent[] = [{ type: 'damage', target: 'enemy', amount: Math.min(enemy.hp, dealt) }];
    let enemies = state.enemies.map(entry => entry.id === enemy.id ? { ...entry, hp: enemyHp } : entry);
    let next: GameState = { ...state, player: { ...player, stamina: player.stamina - 5 }, enemies };
    if (enemyHp === 0) {
      enemies = enemies.filter(entry => entry.id !== enemy.id);
      next = { ...next, enemies };
      events.push({ type: 'enemy-defeated', enemyId: enemy.id, xp: enemy.xpReward });
      const trained = addXp(next, enemy.xpReward);
      next = trained.state;
      events.push(...trained.events);
      next = appendJournal(next, `${enemy.name} vaincu. +${enemy.xpReward} XP.`);
    } else {
      const received = Math.max(1, enemy.attack - Math.floor((5 + player.level) * 0.5));
      const hp = Math.max(0, player.hp - received);
      next = { ...next, player: { ...next.player, hp }, status: hp === 0 ? 'defeat' : 'running' };
      events.push({ type: 'damage', target: 'player', amount: Math.min(player.hp, received) });
      next = appendJournal(next, `Échange de coups : ${enemy.name} inflige ${received} dégâts.`);
    }
    return { accepted: true, state: withTick(next), events };
  }
  if (command.type === 'craft') {
    if (command.recipeId !== 'field_blade') return reject(state, 'Recette inconnue.');
    const cost: Inventory = { iron_ore: 3, wood: 2, fiber: 1 };
    if (RESOURCE_IDS.some(id => (player.inventory[id] ?? 0) < (cost[id] ?? 0))) return reject(state, 'Matériaux insuffisants pour la lame de terrain.');
    const inventory = { ...player.inventory };
    for (const id of RESOURCE_IDS) inventory[id] = Math.max(0, (inventory[id] ?? 0) - (cost[id] ?? 0));
    const next = withTick({ ...state, player: { ...player, inventory, weaponPower: player.weaponPower + 4 } });
    return { accepted: true, state: appendJournal(next, 'Lame de terrain fabriquée : puissance +4.'), events: [{ type: 'crafted', itemId: 'field_blade' }] };
  }
  if (!Number.isInteger(command.quantity) || command.quantity <= 0 || command.quantity > 99) return reject(state, 'Quantité de transaction invalide.');
  const unitPrice = getMarketUnitPrice(state, command.itemId, command.side);
  const total = unitPrice * command.quantity;
  const stock = state.market.stock[command.itemId];
  if (command.side === 'buy') {
    if (stock < command.quantity) return reject(state, 'Stock marchand insuffisant.');
    if (player.coins < total) return reject(state, 'Fonds insuffisants.');
    const inventory = { ...player.inventory, [command.itemId]: (player.inventory[command.itemId] ?? 0) + command.quantity };
    const next = withTick({ ...state, player: { ...player, inventory, coins: player.coins - total }, market: { ...state.market, stock: { ...state.market.stock, [command.itemId]: stock - command.quantity } } });
    return { accepted: true, state: appendJournal(next, `Achat : ${command.quantity} ${command.itemId} pour ${total} pièces.`), events: [{ type: 'trade', side: 'buy', itemId: command.itemId, quantity: command.quantity, unitPrice }] };
  }
  if ((player.inventory[command.itemId] ?? 0) < command.quantity) return reject(state, 'Stock personnel insuffisant.');
  const inventory = { ...player.inventory, [command.itemId]: (player.inventory[command.itemId] ?? 0) - command.quantity };
  const next = withTick({ ...state, player: { ...player, inventory, coins: player.coins + total }, market: { ...state.market, stock: { ...state.market.stock, [command.itemId]: stock + command.quantity } } });
  return { accepted: true, state: appendJournal(next, `Vente : ${command.quantity} ${command.itemId} pour ${total} pièces.`), events: [{ type: 'trade', side: 'sell', itemId: command.itemId, quantity: command.quantity, unitPrice }] };
}
