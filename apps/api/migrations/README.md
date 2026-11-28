# Migrations PostgreSQL

Base locale :

```bash
docker compose up -d db
docker compose exec -T db psql -U fa_admin -d freedom_arena < migrations/001_initial.sql
docker compose exec -T db psql -U fa_admin -d freedom_arena < migrations/002_identity_mapping.sql
```

Contrôler ensuite le schéma :

```bash
docker compose exec db psql -U fa_admin -d freedom_arena -c "\\dt public.*"
```

Les migrations sont séquentielles et doivent être exécutées une seule fois sur une base vide dans cet ordre. Pour un environnement partagé, utiliser un outil de migration avec registre des versions et verrouillage; ne pas lancer manuellement plusieurs migrations concurrentes.

Le mot de passe Compose est réservé au développement local. Ne jamais réutiliser cette valeur ailleurs. Aucun compte réel, utilisateur ni identité OIDC n'est précréé.
