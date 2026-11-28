# Freedom Arena API

API métier indépendante de tout fournisseur BaaS.

## Stack

- Node.js 22
- TypeScript
- Fastify
- PostgreSQL via `pg`
- OIDC/JWKS via `jose`
- Validation via Zod
- Tests unitaires via Vitest

## Démarrage local

```bash
cp .env.example .env
npm install
npm run dev
```

Renseigner un fournisseur OIDC de test et une base PostgreSQL locale. Ne pas utiliser de compte de production.

## Endpoints disponibles

- `GET /health`
- `GET /api/v1/workspaces/:workspaceId/tasks`
- `POST /api/v1/workspaces/:workspaceId/tasks`

Les routes métier exigent un JWT Bearer valide. Le claim `sub` doit être un UUID interne stable. L'API charge les adhésions depuis PostgreSQL à chaque requête sensible et applique les droits au niveau workspace/bureau.

## Migrations

Le premier schéma de base est copié depuis le document de proposition dans `migrations/001_initial.sql`. Il doit être relu et testé sur une base jetable avant tout déploiement.

## Sécurité

- La base PostgreSQL ne doit pas être exposée au navigateur.
- Le compte runtime doit être distinct du compte de migration et limité aux opérations nécessaires.
- Aucun secret n'est fourni dans le dépôt.
- Les écritures d'audit et les transitions VERIFIED/ACCEPTED nécessitent des commandes backend dédiées avant production.

## Limites de cette version

Ce premier incrément implémente la lecture et la création de tâches. Il ne provisionne pas les workspaces ou memberships, ne fournit pas encore de stockage d'assets, de WebSocket, de gestion complète des risques/décisions, ni d'audit append-only opérationnel.
