import { readFile, appendFile } from 'node:fs/promises';

const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
const [base, raw, processed, professions, recipes, artifacts, migration4, migration5, migration6, migration7, migration8, migration9] = await Promise.all([
  readJson('catalogs/items.json'),
  readJson('catalogs/raw-materials.json'),
  readJson('catalogs/processed-materials.json'),
  readJson('catalogs/professions.json'),
  readJson('catalogs/recipes.json'),
  readJson('catalogs/artifacts.json'),
  readFile('backend/migrations/004_spawn_items_economy.sql', 'utf8'),
  readFile('backend/migrations/005_gathering_professions_artifacts.sql', 'utf8'),
  readFile('backend/migrations/006_server_authoritative_gathering.sql', 'utf8'),
  readFile('backend/migrations/007_world_resource_provisioning.sql', 'utf8'),
  readFile('backend/migrations/008_authoritative_crafting.sql', 'utf8'),
  readFile('backend/migrations/009_artifact_equipment.sql', 'utf8'),
]);
const errors = [];
const rarities = new Set(['common','uncommon','rare','epic','legendary']);
const categories = new Set(['material','consumable','equipment']);
const itemRows = [
  ...(base.items ?? []),
  ...(raw.items ?? []).map(x => ({...x,category:'material'})),
  ...(processed.items ?? []),
  ...(artifacts.artifacts ?? []).map(x => ({itemId:x.itemId,category:'equipment'})),
];
const ids = new Set();
for (const [i,item] of itemRows.entries()) {
  if (!item.itemId || !/^[a-z0-9-]{2,64}$/.test(item.itemId)) errors.push('itemId invalide à l’index '+i);
  if (ids.has(item.itemId)) errors.push('itemId dupliqué: '+item.itemId);
  ids.add(item.itemId);
  if (item.rarity && !rarities.has(item.rarity)) errors.push('rareté invalide: '+item.itemId);
  if (item.category && !categories.has(item.category)) errors.push('catégorie invalide: '+item.itemId);
  if (item.baseValue !== undefined && (!Number.isSafeInteger(item.baseValue) || item.baseValue < 0 || item.baseValue > 1000000)) errors.push('valeur invalide: '+item.itemId);
  if (item.stackLimit !== undefined && (!Number.isSafeInteger(item.stackLimit) || item.stackLimit < 1 || item.stackLimit > 9999)) errors.push('stack invalide: '+item.itemId);
}
for (const p of professions.professions ?? []) if (!/^[a-z0-9-]+$/.test(p.id) || !Number.isInteger(p.maxLevel) || p.maxLevel < 1 || p.maxLevel > 100) errors.push('profession invalide: '+p.id);
const professionIds = new Set((professions.professions ?? []).map(p=>p.id));
for (const node of raw.items ?? []) {
  if (!ids.has(node.itemId)) errors.push('ressource sans item: '+node.itemId);
  if (!professionIds.has(node.professionId)) errors.push('ressource sans métier: '+node.itemId);
  if (!Number.isInteger(node.requiredLevel) || node.requiredLevel < 1 || !Number.isInteger(node.yieldMin) || !Number.isInteger(node.yieldMax) || node.yieldMin < 1 || node.yieldMax < node.yieldMin || !Number.isInteger(node.respawnSeconds) || node.respawnSeconds < 1) errors.push('paramètres de récolte invalides: '+node.itemId);
}
for (const recipe of recipes.recipes ?? []) {
  if (!professionIds.has(recipe.professionId)) errors.push('recette sans métier: '+recipe.id);
  for (const input of recipe.inputs ?? []) if (!ids.has(input.itemId) || !Number.isInteger(input.quantity) || input.quantity < 1) errors.push('intrant invalide '+input.itemId+' dans '+recipe.id);
  if (!ids.has(recipe.output?.itemId) || !Number.isInteger(recipe.output?.quantity) || recipe.output.quantity < 1) errors.push('sortie invalide dans '+recipe.id);
}
for (const artifact of artifacts.artifacts ?? []) {
  if (!ids.has(artifact.itemId)) errors.push('artefact sans item: '+artifact.itemId);
  if (!artifact.effect || typeof artifact.effect.type !== 'string') errors.push('effet artefact invalide: '+artifact.itemId);
}
const extractSeedIds = sql => {
  const block = sql.match(/INSERT OR IGNORE INTO item_catalog[\s\S]*?VALUES([\s\S]*?);/u)?.[1] ?? '';
  return [...block.matchAll(/\('([a-z0-9-]+)'\s*,/gu)].map(m=>m[1]);
};
const seedIds = [...extractSeedIds(migration4), ...extractSeedIds(migration5)];
for (const id of seedIds) if (!ids.has(id)) errors.push('seed SQL sans définition JSON: '+id);
for (const id of ids) if (!seedIds.includes(id)) errors.push('item JSON absent des seeds SQL: '+id);
if (new Set(seedIds).size !== seedIds.length) errors.push('identifiants dupliqués entre seeds SQL');
const expectedTables = ['profession_catalog','player_professions','gatherable_resource_nodes','crafting_recipe_catalog','artifact_catalog'];
for (const table of expectedTables) if (!migration5.includes('CREATE TABLE IF NOT EXISTS '+table)) errors.push('table SQL manquante: '+table);
for (const table of ['world_resource_node_instances','resource_harvest_claims']) {
  if (!migration6.includes('CREATE TABLE IF NOT EXISTS '+table)) errors.push('table SQL récolte manquante: '+table);
}
for (const invariant of ['UNIQUE(instance_id,node_cycle)','idempotency_key TEXT PRIMARY KEY','last_claim_key TEXT','tile_x BETWEEN 0 AND 63','tile_y BETWEEN 0 AND 63']) {
  if (!migration6.includes(invariant)) errors.push('contrainte récolte manquante: '+invariant);
}
if (!migration7.includes('CREATE TABLE IF NOT EXISTS world_resource_zone_provisioning')) errors.push('table SQL de provisionnement des zones manquante');
if (!migration7.includes('zone_id TEXT PRIMARY KEY') || !migration7.includes('generator_version INTEGER')) errors.push('registre de provisionnement invalide');
if (!migration8.includes('CREATE TABLE IF NOT EXISTS player_crafting_jobs')) errors.push('table des jobs de fabrication manquante');
for (const invariant of ['idempotency_key TEXT NOT NULL UNIQUE','status IN (\'reserved\',\'consuming\',\'running\',\'claiming\',\'completed\',\'cancelled\')','ready_at INTEGER NOT NULL']) {
  if (!migration8.includes(invariant)) errors.push('contrainte fabrication manquante: '+invariant);
}
if (!migration9.includes('CREATE TABLE IF NOT EXISTS player_equipped_artifacts')) errors.push('table équipement artefacts manquante');
if (!migration9.includes('UNIQUE(player_id,item_id)') || !migration9.includes('idempotency_key TEXT PRIMARY KEY')) errors.push('contraintes équipement/idempotence manquantes');
const summary = [
  '# Freedom Arena — validation des catalogues de progression','',
  '- Items définis: '+ids.size,
  '- Matières récoltables: '+(raw.items?.length ?? 0),
  '- Matières transformées: '+(processed.items?.length ?? 0),
  '- Métiers: '+(professions.professions?.length ?? 0),
  '- Recettes: '+(recipes.recipes?.length ?? 0),
  '- Artefacts: '+(artifacts.artifacts?.length ?? 0),
  '- Cohérence JSON / migrations SQL: '+(errors.length ? 'ÉCHEC' : 'CONFORME'),'',
  ...(errors.length ? errors.map(e=>'- ❌ '+e) : ['- Identifiants, références, bornes et tables attendues conformes.']),
].join('\n');
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY,summary+'\n');
if (errors.length) process.exitCode=1;
