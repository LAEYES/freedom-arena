# Migrations PostgreSQL

Base locale :

```bash
docker compose up -d db
docker compose exec -T db psql -U fa_admin -d freedom_arena < migrations/001_initial.sql
docker compose exec -T db psql -U fa_admin -d freedom_arena < migrations/002_identity_mapping.sql
docker compose exec -T db psql -U fa_admin -d freedom_arena < migrations/003_runtime_privileges.sql
docker compose exec db psql -U fa_admin -d freedom_arena -c "CREATE ROLE fa_api_local LOGIN PASSWORD 'local-only-change-me' IN ROLE fa_runtime"
```

Copier ensuite `.env.example` vers `.env` et utiliser le compte `fa_api_local`. Le mot de passe montré est exclusivement local et doit être remplacé dans tout autre environnement.

Contrôler le schéma :

```bash
docker compose exec db psql -U fa_admin -d freedom_arena -c "\\dt public.*"
docker compose exec db psql -U fa_admin -d freedom_arena -c "\\du"
```

Les migrations sont séquentielles et destinées à une base vide. Pour un environnement partagé, utiliser un outil de migration avec registre des versions et verrouillage; ne pas lancer manuellement plusieurs migrations concurrentes.

Le rôle `fa_runtime` est un rôle de groupe sans connexion, limité à la lecture des identités/adhésions et à la lecture/création des tâches. Le rôle login `fa_api_local` reçoit ces droits par appartenance. Les privilèges devront évoluer explicitement avec chaque nouvelle route.
