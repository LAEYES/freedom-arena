# FA-PRODUCTION-HUB-BACKEND-001 — Contrat API indépendant

**Version :** 0.2.0  
**Statut :** socle API partiellement implémenté — tests automatisés ajoutés, exécution CI en attente  
**Runtime cible :** Node.js LTS + TypeScript  
**Framework candidat :** Fastify  
**Base :** PostgreSQL standard

## État d'implémentation

Le répertoire `apps/api/` contient désormais le premier incrément exécutable : serveur Fastify, vérification OIDC/JWKS, mapping `iss + sub` vers UUID interne, connexion PostgreSQL, routes de lecture/création des tâches, schémas Zod, tests Vitest et workflow CI. L'environnement PostgreSQL local est défini par Docker Compose.

Non implémentés : provisioning administratif des utilisateurs/workspaces/memberships, audit append-only opérationnel, routes risques/décisions/assets, stockage objet, WebSocket, déploiement distant et observabilité complète. Les tests Vitest et la compilation TypeScript ont réussi dans GitHub Actions, run 46181544470 (commit `7bb22cd`).

## Objectif

Fournir une couche métier stable entre les clients Freedom Arena et les services d'infrastructure. Le client web/jeu ne se connecte jamais directement à PostgreSQL, au fournisseur OIDC ni au stockage objet.

## Architecture logique

```text
Client Web / Client Jeu
        |
        | HTTPS + access token
        v
API Freedom Arena (/api/v1)
  |-- Auth middleware (OIDC/JWKS)
  |-- Authorization (workspace / office / role)
  |-- Domain services
  |-- Audit service
  |-- Rate limiting
        |
        +---- PostgreSQL (réseau privé)
        +---- Object Storage (S3 API, URLs signées)
        +---- WebSocket gateway
        +---- Redis (optionnel, après mesures)
```

## Modules API

| Module | Responsabilité |
|---|---|
| identity | Vérification OIDC, subject UUID, session et révocation |
| workspaces | Espaces, membres, bureaux et rôles |
| tasks | Tâches, statuts, priorités, critères |
| dependencies | Liens, validation de graphe acyclique |
| assets | Métadonnées, versions, provenance et licences |
| evidence | Références de preuves, résultats et reproductibilité |
| risks | Registre des risques et mitigations |
| decisions | Arbitrages et approbations |
| audit | Journal immuable applicatif |
| realtime | Diffusion d'événements autorisés par workspace |

## Endpoints v1 proposés

| Méthode | Route | Accès |
|---|---|---|
| GET | /health | Public, liveness |
| GET | /ready | Public, readiness DB |
| GET/POST | /api/v1/workspaces | membre / owner |
| GET/PATCH | /api/v1/workspaces/:id | membre / rôles autorisés |
| GET/POST | /api/v1/workspaces/:id/tasks | membre / producer ou office_lead |
| GET/PATCH | /api/v1/tasks/:id | membre / rôle du bureau |
| GET/POST | /api/v1/workspaces/:id/assets | membre / producer ou office_lead |
| GET/POST | /api/v1/workspaces/:id/risks | producer |
| GET/POST | /api/v1/workspaces/:id/decisions | producer |
| GET/POST | /api/v1/workspaces/:id/evidence | membre / contributor+ |
| GET | /api/v1/workspaces/:id/audit | membre autorisé |
| POST | /api/v1/assets/:id/upload-url | membre autorisé |

Les règles exactes doivent être codées dans une matrice de permissions testée. Les transitions VERIFIED et ACCEPTED ne sont pas exposées en écriture générique : elles passent par des commandes métier dédiées avec preuve E2 et validation humaine.

## Contrat sécurité

- OIDC/OAuth2 standard; vérifier signature, issuer, audience, expiration et rotation JWKS.
- Mapper le claim `sub` vers un UUID interne stable; ne jamais utiliser l'e-mail comme clé primaire.
- Vérifier l'appartenance et le rôle à chaque requête; ne jamais faire confiance au workspace/office fourni par le client.
- SQL paramétré et transactions explicites pour les mutations.
- Comptes SQL distincts : migration et runtime; runtime sans DDL ni privilèges administratifs.
- PostgreSQL accessible uniquement depuis le réseau du backend.
- Secrets via variables sécurisées / secret manager; aucun secret dans le bundle client ou Git.
- Limites de débit, taille de payload, validation stricte et journalisation expurgée.
- Audit append-only côté serveur pour toute mutation sensible.
- CORS restrictif, CSP côté web, TLS partout et rotation des secrets.

## Contrats d'événements temps réel

Événements proposés : `task.created`, `task.updated`, `asset.versioned`, `risk.changed`, `decision.recorded`, `evidence.added`. Chaque événement porte `event_id`, `workspace_id`, `entity_id`, `version`, `occurred_at` et `actor_id`. L'API ne diffuse qu'aux connexions authentifiées et autorisées sur le workspace concerné. Les messages temps réel ne sont pas la source de vérité; le client relit l'état via REST.

## Structure de code cible

```text
apps/
  api/
    src/
      app.ts
      config/
      plugins/
      modules/
        identity/
        workspaces/
        tasks/
        dependencies/
        assets/
        evidence/
        risks/
        decisions/
        audit/
        realtime/
packages/
  contracts/
  database/
    migrations/
    queries/
    repositories/
tests/
  integration/
  security/
  load/
```

## Critères d'acceptation

1. Aucun import SDK fournisseur BaaS dans les modules métier.
2. Tests unitaires des permissions pour chaque rôle.
3. Tests d'intégration PostgreSQL et migrations depuis une base vide.
4. Tests inter-workspace et inter-office négatifs.
5. Tests d'injection, rate limiting, révocation et rotation OIDC.
6. Tests de sauvegarde/restauration et de reprise.
7. Tests de charge avec objectifs chiffrés avant lancement.
8. Déploiement reproductible via CI/CD et rollback documenté.

Les endpoints de santé et de tâches sont codés dans `apps/api/src/app.ts`. Aucun endpoint n'est déployé sur un environnement distant. Le socle ne constitue pas encore un backend complet de production.
