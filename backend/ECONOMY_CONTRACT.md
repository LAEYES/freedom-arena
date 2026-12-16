# Spawn, items et économie — contrat de persistance

## Source de vérité
Les tables de cette migration sont exclusivement écrites par le backend. Le client ne doit jamais pouvoir choisir un solde, créditer un portefeuille, déclarer un loot acquis, ni modifier directement une annonce.

## Tables
- `item_catalog` : définitions d'objets, rareté, catégorie, valeur indicative et limite de pile.
- `player_wallets` : solde entier en crédits par joueur.
- `player_inventory` : quantité agrégée par couple joueur/objet.
- `world_spawn_instances` : instances persistées et cycle de spawn par zone.
- `encounter_loot_claims` : reçu de récompense unique par rencontre et joueur.
- `player_market_listings` : annonces et quantité encore disponible.
- `player_market_transactions` : journal immuable des échanges avec clé d'idempotence unique.

## Invariants transactionnels
1. Créer un portefeuille à l'inscription avec un solde défini par le serveur ; aucun endpoint public de crédit arbitraire.
2. Pour réclamer un loot, insérer d'abord le reçu unique `(encounter_id, player_id)`, puis créditer l'inventaire dans le même lot D1. Si la clé existe déjà, ne rien créditer.
3. Publier une annonce : vérifier le stock, décrémenter l'inventaire, puis créer l'annonce dans le même `DB.batch()`. Les objets sont ainsi réservés pendant la vente.
4. Acheter : valider acheteur différent du vendeur, annonce ouverte, quantité, prix et portefeuille ; insérer la clé d'idempotence, débiter l'acheteur, créditer le vendeur, transférer l'objet et réduire la quantité de l'annonce dans un seul `DB.batch()`.
5. Annuler une annonce : seul le vendeur peut le faire ; restituer le reliquat réservé une seule fois dans la même transaction.
6. Toute quantité et tout montant sont des entiers sûrs, strictement bornés. Les prix de marché sont indicatifs ; le prix de l'annonce est contractuel au moment de l'achat.

## Déploiement
Appliquer `002_spawn_items_economy.sql` après la migration 001, d'abord sur une base D1 de test avec sauvegarde. Vérifier `PRAGMA foreign_keys`, `PRAGMA integrity_check`, les contraintes uniques et les lots atomiques avant d'ajouter les routes API.

## Limite de sécurité actuelle
Le Worker historique expose `POST /player` sans authentification démontrée et permet au client de fournir des champs de progression. Il ne faut donc pas y ajouter les routes de portefeuille, loot ou marché avant d'avoir établi l'identité serveur (JWT/JWKS ou fournisseur d'identité retenu), l'autorisation joueur et les contrôles anti-rejeu. Cette migration crée le schéma uniquement ; elle n'active aucun endpoint.
