import { readFile, appendFile } from 'node:fs/promises';

const [catalogText, migration] = await Promise.all([
  readFile('catalogs/items.json', 'utf8'),
  readFile('backend/migrations/004_spawn_items_economy.sql', 'utf8'),
]);
const catalog = JSON.parse(catalogText);
const errors = [];
const rarities = new Set(['common', 'uncommon', 'rare', 'epic', 'legendary']);
const categories = new Set(['material', 'consumable', 'equipment']);
const ids = new Set();
const items = Array.isArray(catalog.items) ? catalog.items : [];

if (catalog.catalogId !== 'freedom-arena.items') errors.push('catalogId invalide');
if (!Number.isInteger(catalog.version) || catalog.version < 1) errors.push('version invalide');
if (items.length === 0) errors.push('items doit être un tableau non vide');

for (const [index, item] of items.entries()) {
  const label = `items[${index}]`;
  if (!item || typeof item !== 'object') { errors.push(`${label}: objet invalide`); continue; }
  if (typeof item.itemId !== 'string' || !/^[a-z0-9-]{2,64}$/.test(item.itemId)) errors.push(`${label}: itemId invalide`);
  else if (ids.has(item.itemId)) errors.push(`${label}: itemId dupliqué ${item.itemId}`);
  else ids.add(item.itemId);
  if (typeof item.displayName !== 'string' || item.displayName.trim().length < 2) errors.push(`${label}: displayName manquant`);
  if (typeof item.description !== 'string' || item.description.trim().length < 20) errors.push(`${label}: description trop courte`);
  if (!rarities.has(item.rarity)) errors.push(`${label}: rareté inconnue`);
  if (!categories.has(item.category)) errors.push(`${label}: catégorie inconnue`);
  if (!Number.isSafeInteger(item.baseValue) || item.baseValue < 0 || item.baseValue > 1000000) errors.push(`${label}: baseValue hors limites`);
  if (!Number.isSafeInteger(item.stackLimit) || item.stackLimit < 1 || item.stackLimit > 9999) errors.push(`${label}: stackLimit hors limites`);
  if (typeof item.tradeable !== 'boolean') errors.push(`${label}: tradeable doit être booléen`);

  const seed = `('${item.itemId}', '${item.displayName}', '${item.rarity}', '${item.category}', ${item.baseValue}, ${item.stackLimit}, ${item.tradeable ? 1 : 0})`;
  if (!migration.includes(seed)) errors.push(`${label}: seed SQL absent ou divergent pour ${item.itemId}`);
}
const seedBlock = migration.match(/INSERT OR IGNORE INTO item_catalog[\s\S]*?VALUES([\s\S]*?);/u)?.[1] ?? '';
const seedIds = [...seedBlock.matchAll(/\('([a-z0-9-]+)'\s*,/gu)].map(match => match[1]);
for (const seedId of seedIds) if (!ids.has(seedId)) errors.push(`seed SQL sans entrée catalogue: ${seedId}`);
if (seedIds.length !== ids.size) errors.push(`nombre de seeds SQL (${seedIds.length}) différent du catalogue (${items.length})`);

const summary = [
  '# Freedom Arena — contrôle du catalogue items', '',
  `- Catalogue: ${catalog.catalogId} v${catalog.version}`,
  `- Entrées: ${items.length}`,
  `- Identifiants uniques: ${ids.size}`,
  `- Cohérence migration 004: ${errors.length === 0 ? 'CONFORME' : 'ÉCHEC'}`, '',
  ...(errors.length ? errors.map(error => `- ❌ ${error}`) : ['- Schéma, bornes, unicité et seeds SQL conformes.']),
].join('\n');
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
if (errors.length) process.exitCode = 1;
