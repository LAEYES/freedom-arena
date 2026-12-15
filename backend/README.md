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

## Security gate for player API

The player API now fails closed unless all of the following are configured:

- A Cloudflare Access self-hosted application protects the Worker hostname/path.
- The Access application audience tag is configured as `ACCESS_AUD`.
- `ACCESS_TEAM_DOMAIN` is the Access team domain (for example `team.cloudflareaccess.com`).
- `APP_ORIGIN` is the exact browser origin allowed by CORS (scheme + host, no path).
- The Worker receives the `Cf-Access-Jwt-Assertion` header from the Access edge. The JWT is verified against the Access JWKS, issuer, audience and RS256 signature. The verified `sub` is the D1 player key; a client-supplied player ID is never trusted.

Set the non-secret Worker variables in the Cloudflare dashboard or with Wrangler `--var` values. Example (replace every value with the real configuration):

```bash
npx wrangler deploy --var APP_ORIGIN:https://your-game.example --var ACCESS_TEAM_DOMAIN:your-team.cloudflareaccess.com --var ACCESS_AUD:your-access-application-audience
```

Do not enable the player API until the Access application is active and a protected request has been verified end-to-end. Requests without a valid assertion return `401`; unexpected browser origins return `403`. Health remains public and exposes no player data.

**Remaining production blocker:** authentication binds a save to a verified account, but the current POST endpoint still accepts a complete client-authored player snapshot. This is not server-authoritative gameplay and does not prevent inventory/XP/market manipulation by an authenticated client. Before real multiplayer/economy transactions, replace snapshot writes with validated domain commands, server-side reward calculation, idempotency keys, optimistic concurrency and atomic D1 transactions. The market quote remains informational; no real trade endpoint is enabled.
