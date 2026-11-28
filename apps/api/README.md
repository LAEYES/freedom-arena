# Freedom Arena API

API métier indépendante de tout fournisseur BaaS.

## Stack

- Node.js 22
- TypeScript
- Fastify
- PostgreSQL via `pg`
- OIDC/JWKS via `jose`
- Validation via Zod
- Tests via Vitest

## Démarrage local

```bash
cp .env.example .env
npm install
npm run dev
```

Renseigner un fournisseur OIDC de test et une base PostgreSQL locale. Ne pas utiliser de compte de production.

## Endpoints disponibles

- `GET /health` (liveness)
- `GET /ready` (readiness PostgreSQL)
- `GET /api/v1/workspaces/:workspaceId/tasks`
- `POST /api/v1/workspaces/:workspaceId/tasks`

Les routes métier exigent un JWT Bearer valide. Le claim OIDC `iss + sub` est associé à un UUID interne dans `fa_identities`; le format du subject OIDC reste libre. L'API charge les adhésions depuis PostgreSQL à chaque requête sensible et applique les droits au niveau workspace/bureau.

## Migrations

Appliquer dans l'ordre, sur une base locale ou jetable :
1. `migrations/001_initial.sql`
2. `migrations/002_identity_mapping.sql`

Le premier schéma est dérivé de la proposition documentaire. Les migrations doivent être relues et testées avant tout déploiement.

## Provisioning initial (environnement local uniquement)

Après application des migrations, créer explicitement l'utilisateur interne, l'identité OIDC et le workspace. Exemple à adapter avec des UUID et un issuer/subject de test :

\`\`\`sql
begin;
insert into public.fa_users (id) values ('00000000-0000-4000-8000-000000000002');
insert into public.fa_identities (issuer, subject, user_id)
values ('https://issuer.test/', 'subject-test-001', '00000000-0000-4000-8000-000000000002');
insert into public.fa_workspaces (id, slug, name)
values ('00000000-0000-4000-8000-000000000001', 'local-dev', 'Local Development');
insert into public.fa_workspace_memberships (workspace_id, user_id, role)
values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'owner');
commit;
\`\`\`

Ces valeurs sont des exemples non secrets et ne doivent pas être réutilisées en production. L'identité doit correspondre exactement aux claims `iss` et `sub` du fournisseur OIDC de test.

## Tests

```bash
npm test
npm run build
```

Les tests actuels couvrent les règles de rôle, la validation des entrées et des scénarios API simulés. Ils ne remplacent pas les tests d'intégration contre PostgreSQL réel ni les tests OIDC avec un fournisseur de test.

## Sécurité

- La base PostgreSQL ne doit pas être exposée au navigateur.
- Le compte runtime doit être distinct du compte de migration et limité aux opérations nécessaires.
- Les identités OIDC doivent être provisionnées par un administrateur de confiance dans `fa_identities`.
- Aucun secret n'est fourni dans le dépôt.
- Les écritures d'audit et les transitions VERIFIED/ACCEPTED nécessitent des commandes backend dédiées avant production.

## Limites de cette version

Ce premier incrément implémente la lecture et la création de tâches. Il ne provisionne pas les workspaces ou memberships, ne fournit pas encore de stockage d'assets, de WebSocket, de gestion complète des risques/décisions, ni d'audit append-only opérationnel.
