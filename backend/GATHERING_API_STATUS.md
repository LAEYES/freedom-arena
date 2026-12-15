# Gathering API — état d'intégration

## Routes

Toutes les routes passent par le middleware Supabase JWT et le rate limiter du Worker.

### Lister les ressources proches

`GET /world/{zoneId}/resources`

- Requiert une présence joueur fraîche (90 secondes maximum).
- Retourne les instances dans un rayon Manhattan de 8 cases.
- Retourne la disponibilité, la distance et l'éligibilité métier.
- Ne crée aucune instance et ne fait confiance à aucune coordonnée envoyée par le client.

### Récolter une instance

`POST /world/{zoneId}/resources/{instanceId}/harvest`

Corps accepté :
```json
{ "idempotencyKey": "client-generated-unique-key-0001" }
```

Le serveur détermine lui-même la quantité dans l'intervalle de rendement du catalogue et attribue l'expérience métier. Le client ne peut pas choisir item, quantité, XP, profession ou coordonnées.

Conditions serveur :
- identité = sujet du JWT ;
- présence fraîche dans la même zone ;
- distance Manhattan <= 1 de l'instance ;
- niveau de métier suffisant ;
- nœud disponible selon son horodatage serveur ;
- clé d'idempotence unique.

Le batch D1 fait avancer le cycle et le délai de réapparition, crée le reçu de récolte, crédite l'inventaire et incrémente l'expérience métier. La contrainte unique `(instance_id,node_cycle)` empêche une double récompense sur un même cycle. La clé d'idempotence permet de rejouer une réponse déjà validée sans recréditer les ressources.

## Provisionnement du monde — prérequis

La migration `006_server_authoritative_gathering.sql` crée les instances persistantes, mais ne génère pas automatiquement de gisements. Le world generator doit créer des lignes dans `world_resource_node_instances` à partir de `gatherable_resource_nodes`, avec un `instance_id` stable, un `zone_id` et des coordonnées 0..63 vérifiées contre la walkability du terrain.

Aucun endpoint client ne peut créer ou déplacer ces instances. Tant que le générateur n'est pas raccordé et que la migration 006 n'est pas appliquée, les routes ne constituent pas une fonctionnalité déployée.

## Hors périmètre de cette livraison

- Génération et placement automatique des gisements.
- Récolte de pêche avec mini-jeu ou outil conditionnel.
- Dégradation / durabilité des outils.
- Fabrication transactionnelle et files d'artisanat.
- Application runtime des effets d'artefacts.
- Tests D1 émulateur et test de concurrence en environnement Cloudflare.

## Portes de validation

La CI vérifie le typage Worker et les invariants structurels de migration. Avant activation : appliquer les migrations 004–006 sur une base D1 de test, provisionner des nœuds de test, vérifier portée, distance, niveau, disponibilité, replay, double requête concurrente, crédit inventaire et XP ; puis seulement envisager le staging.
