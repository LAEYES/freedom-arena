-- Freedom Arena: gathering, professions, recipes and artifact definitions.
-- Apply after 004_spawn_items_economy.sql. Additive only; does not rewrite player data.

INSERT OR IGNORE INTO item_catalog
  (item_id,display_name,rarity,category,base_value,stack_limit,tradeable)
VALUES
  ('iron-ore', 'Minerai de fer', 'common', 'material', 7, 999, 1),
  ('copper-ore', 'Minerai de cuivre', 'common', 'material', 6, 999, 1),
  ('crystal-sand', 'Sable cristallin', 'uncommon', 'material', 13, 500, 1),
  ('sunwood', 'Bois solaire', 'common', 'material', 5, 999, 1),
  ('dusk-herb', 'Herbe du crépuscule', 'uncommon', 'material', 11, 500, 1),
  ('deep-fiber', 'Fibre abyssale', 'uncommon', 'material', 9, 500, 1),
  ('storm-fish', 'Poisson d''orage', 'rare', 'material', 24, 100, 1),
  ('ancient-scrap', 'Débris antiques', 'rare', 'material', 31, 200, 1),
  ('alloy-ingot', 'Lingot composite', 'uncommon', 'material', 32, 200, 1),
  ('herbal-tonic', 'Tonique végétal', 'uncommon', 'consumable', 26, 20, 1),
  ('relic-lens', 'Lentille de relique', 'rare', 'material', 74, 50, 1),
  ('atlas-compass', 'Boussole de l''Atlas', 'epic', 'equipment', 450, 1, 1),
  ('void-lantern', 'Lanterne du Vide', 'epic', 'equipment', 520, 1, 1),
  ('heart-of-ember', 'Cœur de braise', 'legendary', 'equipment', 900, 1, 1),
  ('chronicle-seal', 'Sceau des chroniques', 'epic', 'equipment', 610, 1, 1),
  ('titan-core', 'Noyau du Titan', 'legendary', 'equipment', 1200, 1, 1),
  ('aeon-crown', 'Couronne d''Éon', 'legendary', 'equipment', 1800, 1, 1);

CREATE TABLE IF NOT EXISTS profession_catalog (
  profession_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  description TEXT NOT NULL,
  max_level INTEGER NOT NULL CHECK(max_level BETWEEN 1 AND 100),
  tool_id TEXT NOT NULL
);

INSERT OR IGNORE INTO profession_catalog
  (profession_id,display_name,description,max_level,tool_id)
VALUES
  ('mining','Mineur','Extrait minerais et dépôts minéraux.',50,'pickaxe'),
  ('herbalism','Herboriste','Identifie et récolte plantes et fibres naturelles.',50,'sickle'),
  ('forestry','Sylviculteur','Abat les arbres et prépare les bois de construction.',50,'axe'),
  ('fishing','Pêcheur','Capture les espèces aquatiques et ressources des eaux.',50,'fishing_rod'),
  ('salvaging','Récupérateur','Démonte les vestiges et récupère leurs composants.',50,'salvage_kit'),
  ('crafting','Artisan','Transforme les matières premières en composants et artefacts.',50,'workbench');

CREATE TABLE IF NOT EXISTS player_professions (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  profession_id TEXT NOT NULL REFERENCES profession_catalog(profession_id),
  level INTEGER NOT NULL DEFAULT 1 CHECK(level BETWEEN 1 AND 100),
  experience INTEGER NOT NULL DEFAULT 0 CHECK(experience >= 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(player_id,profession_id)
);

CREATE TABLE IF NOT EXISTS gatherable_resource_nodes (
  node_id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES item_catalog(item_id),
  profession_id TEXT NOT NULL REFERENCES profession_catalog(profession_id),
  biome_id TEXT NOT NULL,
  required_level INTEGER NOT NULL DEFAULT 1 CHECK(required_level BETWEEN 1 AND 100),
  yield_min INTEGER NOT NULL CHECK(yield_min > 0),
  yield_max INTEGER NOT NULL CHECK(yield_max >= yield_min),
  respawn_seconds INTEGER NOT NULL CHECK(respawn_seconds > 0),
  source_type TEXT NOT NULL CHECK(source_type IN ('vein','surface_deposit','tree','plant','fishing_spot','salvage_site'))
);

INSERT OR IGNORE INTO gatherable_resource_nodes
  (node_id,item_id,profession_id,biome_id,required_level,yield_min,yield_max,respawn_seconds,source_type)
VALUES
  ('node-iron-ore','iron-ore','mining','highlands',1,1,4,240,'vein'),
  ('node-copper-ore','copper-ore','mining','highlands',1,1,3,240,'vein'),
  ('node-crystal-sand','crystal-sand','mining','dunes',4,1,3,240,'surface_deposit'),
  ('node-sunwood','sunwood','forestry','sunplains',1,1,4,240,'tree'),
  ('node-dusk-herb','dusk-herb','herbalism','forest',4,1,3,240,'plant'),
  ('node-deep-fiber','deep-fiber','herbalism','marsh',4,1,3,240,'plant'),
  ('node-storm-fish','storm-fish','fishing','storm_coast',8,1,3,420,'fishing_spot'),
  ('node-ancient-scrap','ancient-scrap','salvaging','ruins',12,1,3,900,'salvage_site');

CREATE TABLE IF NOT EXISTS crafting_recipe_catalog (
  recipe_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  profession_id TEXT NOT NULL REFERENCES profession_catalog(profession_id),
  required_level INTEGER NOT NULL CHECK(required_level BETWEEN 1 AND 100),
  inputs_json TEXT NOT NULL CHECK(json_valid(inputs_json)),
  output_item_id TEXT NOT NULL REFERENCES item_catalog(item_id),
  output_quantity INTEGER NOT NULL CHECK(output_quantity > 0),
  craft_seconds INTEGER NOT NULL CHECK(craft_seconds >= 0)
);

INSERT OR IGNORE INTO crafting_recipe_catalog
  (recipe_id,display_name,profession_id,required_level,inputs_json,output_item_id,output_quantity,craft_seconds)
VALUES
  ('smelt-alloy-ingot','Fondre un lingot composite','crafting',3,'[{"itemId":"iron-ore","quantity":2},{"itemId":"copper-ore","quantity":1}]','alloy-ingot',1,30),
  ('brew-herbal-tonic','Préparer un tonique végétal','herbalism',2,'[{"itemId":"dusk-herb","quantity":2},{"itemId":"deep-fiber","quantity":1}]','herbal-tonic',1,20),
  ('assemble-relic-lens','Assembler une lentille de relique','crafting',12,'[{"itemId":"crystal-sand","quantity":3},{"itemId":"ancient-scrap","quantity":2}]','relic-lens',1,90);

CREATE TABLE IF NOT EXISTS artifact_catalog (
  item_id TEXT PRIMARY KEY REFERENCES item_catalog(item_id),
  equipment_slot TEXT NOT NULL CHECK(equipment_slot IN ('relic','core','head','weapon','body')),
  effect_json TEXT NOT NULL CHECK(json_valid(effect_json)),
  acquisition_method TEXT NOT NULL,
  unique_equipped INTEGER NOT NULL DEFAULT 1 CHECK(unique_equipped IN (0,1))
);

INSERT OR IGNORE INTO artifact_catalog
  (item_id,equipment_slot,effect_json,acquisition_method,unique_equipped)
VALUES
  ('atlas-compass','relic','{"type":"poi_reveal","radius":8,"cooldownSeconds":900}','world_discovery',1),
  ('void-lantern','relic','{"type":"hidden_resource_reveal","radius":6,"durationSeconds":120,"cooldownSeconds":1800}','anomaly_reward',1),
  ('heart-of-ember','core','{"type":"environment_resistance","value":0.08}','elite_drop',1),
  ('chronicle-seal','relic','{"type":"discovery_xp_bonus","value":0.05}','quest_reward',1),
  ('titan-core','core','{"type":"craft_quality_bonus","value":0.06}','dungeon_boss',1),
  ('aeon-crown','head','{"type":"adaptive_progression","value":0.03}','world_legend',1);
