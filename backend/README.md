# Freedom Arena — free backend

Production target: Cloudflare Workers + D1.

- Worker API: `backend/worker.ts`
- D1 schema: `backend/schema.sql`
- Wrangler config: `backend/wrangler.toml`
- The browser must never receive a Cloudflare secret.
- Authentication/session validation should be added before exposing player writes publicly.

## First deployment

From `backend/`:

```bash
npx wrangler login
npx wrangler d1 create freedom-arena
```

Copy the returned database UUID into `wrangler.toml` in place of
`REPLACE_WITH_D1_DATABASE_ID`.

Then initialize the remote schema and deploy:

```bash
npx wrangler d1 execute freedom-arena --remote --file=./schema.sql
npx wrangler deploy
```

Cloudflare documents `d1 create`, remote `d1 execute`, and `wrangler deploy` as the standard commands for this flow.

## GitHub Actions

For CI/CD, Cloudflare's official GitHub Actions flow uses the repository secrets
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, then runs
`cloudflare/wrangler-action@v3`.

Do not commit either credential to Git.

After the Worker is deployed, set the GitHub repository variable
`VITE_API_URL` to its public Worker URL. The Pages workflow already passes that
variable into the Vite build.

## Player economy migration

The additive migrations `migrations/002_player_economy.sql` and `migrations/003_player_buildings.sql` add JSON columns for inventory stacks, profession progression, crafted artifacts and player-built workshops. Apply it to an existing D1 database before deploying a Worker build that reads/writes these fields:

```bash
npx wrangler d1 execute freedom-arena --remote --file=./migrations/002_player_economy.sql
```

For a new database, `schema.sql` already contains these columns. The Supabase equivalents are `supabase/migrations/20261215210000_player_economy.sql` and `supabase/migrations/20261215213000_player_buildings.sql`. Legacy player snapshots are normalized with empty inventory/artifact collections and level-one professions.

## Security

The current API uses a browser-generated player ID and is suitable for development
and prototype persistence. It is **not anti-cheat authentication**: a client can
currently submit arbitrary player state. Before treating the API as production
multiplayer infrastructure, add authenticated sessions and server-side validation
of gameplay mutations.
