# Freedom Arena API

API métier indépendante de tout fournisseur BaaS.

## Stack

- Node.js 22 / npm 10
- TypeScript
- Fastify + CORS à origine explicitement autorisée
- PostgreSQL via `pg`
- OIDC/JWKS via `jose`
- Validation via Zod
- Tests via Vitest

## Démarrage local

Depuis ce dossier :

```bash
docker compose up -d db
npm install
```

Appliquer ensuite les trois migrations dans l'ordre, selon [migrations/README.md](./migrations/README.md), puis copier `.env.example` vers `.env`. Configurer un fournisseur OIDC de test et provisionner un utilisateur/workspace de test. Ne pas utiliser de compte de production.

```bash
npm run dev
```

## Endpoints disponibles

- `GET /health` — liveness
- `GET /ready` — readiness PostgreSQL
- `GET /api/v1/workspaces/:workspaceId/tasks` — liste paginée
- `POST /api/v1/workspaces/:workspaceId/tasks` — création contrôlée

Les routes métier exigent un JWT Bearer valide. Le claim OIDC `iss + sub` est associé à un UUID interne via `fa_identities`; le subject reste opaque. Les identités suspendues sont refusées. L'API charge les adhésions depuis PostgreSQL à chaque requête sensible et applique les droits au niveau workspace/bureau.

## Migrations

Appliquer dans l'ordre sur une base locale ou jetable :

1. `migrations/001_initial.sql` — modèle métier.
2. `migrations/002_identity_mapping.sql` — utilisateurs internes et identités OIDC.
3. `migrations/003_runtime_privileges.sql` — rôle PostgreSQL runtime à privilèges minimaux.

Le rôle login local `fa_api_local` est créé séparément, comme décrit dans `migrations/README.md`. Les identifiants locaux ne doivent jamais être réutilisés en production.

## Provisioning initial (environnement local uniquement)

Après application des migrations, créer explicitement l'utilisateur interne, l'identité OIDC, le workspace et l'adhésion. Exemple à adapter avec des UUID et un issuer/subject de test :

```sql
begin;
insert into public.fa_users (id) values ('00000000-0000-4000-8000-000000000002');
insert into public.fa_identities (issuer, subject, user_id)
values ('https://issuer.test/', 'subject-test-001', '00000000-0000-4000-8000-000000000002');
insert into public.fa_workspaces (id, slug, name)
values ('00000000-0000-4000-8000-000000000001', 'local-dev', 'Local Development');
insert into public.fa_workspace_memberships (workspace_id, user_id, role)
values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'owner');
commit;
```

Ces valeurs sont des exemples non secrets et ne doivent pas être réutilisées en production. L'identité doit correspondre exactement aux claims `iss` et `sub` du fournisseur OIDC de test.

## Tests et CI

```bash
npm test
npm run build
npm audit --audit-level=high
```

Le workflow GitHub Actions run 46181544470 a réussi les 15 tests Vitest et la compilation TypeScript sur le commit `7bb22cd`. Depuis, les versions directes des dépendances ont été mises à niveau et le workflow bloque désormais les vulnérabilités élevées/critiques; la nouvelle exécution reste à confirmer.

Le premier audit de dépendances a identifié 4 vulnérabilités dans l'arbre initial (1 modérée, 1 élevée, 2 critiques). Aucun lockfile npm n'est encore commité; le verrouillage reproductible des dépendances transitives reste à finaliser.

Les tests actuels utilisent une base simulée pour les scénarios API. Ils ne remplacent pas les tests d'intégration PostgreSQL réel ni les tests OIDC avec un fournisseur de test.

## Sécurité

- PostgreSQL ne doit pas être exposé au navigateur.
- Le compte runtime est distinct du compte de migration.
- Les identités OIDC doivent être provisionnées par un administrateur de confiance.
- Les origines CORS sont définies par `CORS_ORIGIN`; ne pas utiliser de joker en production.
- Aucun secret n'est fourni dans le dépôt.
- Les écritures d'audit et les transitions VERIFIED/ACCEPTED nécessitent des commandes backend dédiées avant production.

## Limites de cette version

Ce premier incrément implémente la lecture et la création de tâches. Il ne provisionne pas encore automatiquement les workspaces/memberships, ne fournit pas de stockage d'assets, de WebSocket, de gestion complète des risques/décisions ni d'audit append-only opérationnel. Aucun environnement distant n'est déployé.
