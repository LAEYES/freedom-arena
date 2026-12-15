# Catalogues de données — Freedom Arena

## Source actuelle

- `items.json` : catalogue éditorial et économique des objets de base.
- `backend/migrations/004_spawn_items_economy.sql` : seed SQL d'initialisation D1.
- `scripts/validate-catalogs.mjs` : contrôle de structure, bornes, identifiants uniques et cohérence JSON/SQL.

Le JSON est la référence de revue éditoriale. La migration reste la référence d'initialisation D1 tant que la génération de migrations depuis catalogue n'est pas implémentée.

## Règles d'enrichissement

Chaque objet doit disposer d'un identifiant stable, d'un nom localisé, d'une description, d'une rareté, d'une catégorie, d'une valeur de base, d'une limite de stack et d'une règle d'échange. Les valeurs sont des crédits entiers. Les identifiants publiés ne sont jamais renommés ou réutilisés.

Les enrichissements proposés documentent : provenance dans le monde (biome, zone, ressource ou rencontre), usages, rareté/fréquence cible, valeur économique et risque d'inflation, dépendances de recette/progression, localisation FR/EN, cohérence du lore et compatibilité migrations/API.

## Gouvernance

Les workflows vérifient les données à chaque changement et produisent un audit périodique. Les enrichissements sont soumis sous forme de propositions/reviews ; aucun workflow ne modifie automatiquement le catalogue ou une base distante. Toute modification du seed SQL doit rester synchronisée avec le JSON et être validée par CI.
