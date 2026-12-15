# Catalogues de données — Freedom Arena

## Sources versionnées

- `items.json` : objets de base.
- `raw-materials.json` : matières récoltables, biomes, métier requis, niveaux, rendements et réapparition.
- `processed-materials.json` : composants issus de la transformation.
- `professions.json` : métiers, outils, attributs de progression et niveaux maximum.
- `recipes.json` : recettes, intrants, sorties, niveau requis et temps de fabrication.
- `artifacts.json` : emplacement d'équipement, effets structurés et méthode d'acquisition.
- `backend/migrations/004_spawn_items_economy.sql` : base items, inventaire et marché.
- `backend/migrations/005_gathering_professions_artifacts.sql` : extension additive récolte, métiers, recettes et artefacts.
- `scripts/validate-catalogs.mjs` : cohérence des références, bornes et seeds SQL.

## Modèle de progression

Les matières premières ont une provenance par biome et un type de source : filon, dépôt de surface, arbre, plante, zone de pêche ou site de récupération. Chaque source référence un métier, un niveau minimal, un rendement et un délai de réapparition.

Les métiers sont indépendants du niveau général du personnage. Leur progression est stockée par joueur dans `player_professions`. La migration définit les tables de catalogue et de progression, mais le calcul serveur d'expérience, la protection contre la récolte répétée et l'instanciation des nœuds doivent être raccordés au Worker avant toute mise en service.

Les recettes définissent les intrants, la profession et le niveau requis, la sortie et le temps de fabrication. Les artefacts sont des objets d'équipement dont les effets sont décrits en JSON ; leurs effets doivent être appliqués par le serveur, jamais acceptés comme statistiques fournies par le client.

## Gouvernance et sécurité

Le JSON est la référence de revue éditoriale ; les migrations SQL sont les seeds de base de données. Le workflow qualité vérifie les identifiants, les références croisées, les bornes et la présence des seeds SQL. Les workflows ne modifient pas automatiquement les catalogues et n'appliquent aucune migration distante.

Toute extension doit préserver les identifiants déjà publiés, documenter son impact économique et fournir tests et note de migration. La revue humaine reste obligatoire avant fusion ou déploiement.
