# Freedom Arena — free backend

Production target: Cloudflare Workers + D1.

- Worker API: `backend/worker.ts`
- D1 schema: `backend/schema.sql`
- Wrangler config: `backend/wrangler.toml`
- Public player identity: Supabase Auth.
- Private administration: Cloudflare Access (separate routes/policies).
- The browser must never receive a Supabase service-role key, JWT signing secret, or Cloudflare API token.

## Player authentication

The public `/player` endpoints accept a Supabase Auth access token in
`Authorization: Bearer <token>`. The Worker verifies the token signature against
the Supabase project's published JWKS and validates issuer, audience and expiry.
The verified JWT `sub` is the D1 player key. Client-supplied player IDs are ignored.

Configure these non-secret Worker variables in Cloudflare or Wrangler:

- `APP_ORIGIN`: exact browser origin, including scheme and host, no path.
- `SUPABASE_URL`: canonical Supabase project URL.
- `SUPABASE_JWT_AUD`: expected access-token audience; normally `authenticated`,
  but confirm against the project's Auth configuration before release.

Example only (replace values with the actual project configuration):

```bash
npx wrangler secret? # Do not use secrets for these public issuer/origin settings.
npx wrangler deploy --var APP_ORIGIN:https://your-game.example --var SUPABASE_URL:https://your-project.supabase.co --var SUPABASE_JWT_AUD:authenticated
```

The Vite client uses `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY` to establish/refresh the player session. Only
the short-lived access token is sent to the Worker. Never put a Supabase
service-role key in a `VITE_*` variable.

Cloudflare Access is reserved for private administration and must be applied
separately. A public player JWT never grants administrative access.

## First deployment and D1

From `backend/`:

```bash
npx wrangler login
npx wrangler d1 create freedom-arena
```

For a new database, initialize the schema and deploy only after the staging
authentication flow has been validated:

```bash
npx wrangler d1 execute freedom-arena --remote --file=./schema.sql
npx wrangler deploy
```

For an existing database, apply additive migrations in order after reviewing
the target schema. Do not apply migrations to production as part of CI.

## Player economy migrations

The additive migrations `migrations/002_player_economy.sql` and
`migrations/003_player_buildings.sql` add inventory, professions, artifacts
and player-built workshops. Apply them to an existing D1 database before
deploying code that reads/writes those fields:

```bash
npx wrangler d1 execute freedom-arena --remote --file=./migrations/002_player_economy.sql
npx wrangler d1 execute freedom-arena --remote --file=./migrations/003_player_buildings.sql
```

Supabase equivalents remain available for the legacy Supabase persistence
adapter. They are not a replacement for the Worker/D1 authoritative state.

## GitHub Actions

For CI/CD, Cloudflare's official GitHub Actions flow uses repository secrets
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, then runs
`cloudflare/wrangler-action@v3`. Do not commit credentials to Git.

After the Worker is deployed, set repository variable `VITE_API_URL` to its
public Worker URL. The Pages workflow passes this variable into the Vite build.

## Security limitations

The current `POST /player` endpoint still accepts a complete client-authored
snapshot. Authentication binds a save to a verified account, but does not
prevent that authenticated player from forging inventory, XP, level, position,
rewards or artifacts. This is not server-authoritative gameplay and is not
anti-cheat protection.

Before enabling trading or any real-value economy operation, replace snapshot
writes with allowlisted server-validated commands, server-side reward/cost
calculation, idempotency keys, optimistic concurrency and atomic D1 updates.
The market index remains informational; no trade endpoint is enabled.

## Release gates

- Validate Supabase issuer, JWKS endpoint, asymmetric signing algorithm and
  audience against the actual project.
- Test anonymous sign-in, session refresh, account linking and logout.
- Test valid, missing, expired, wrong-issuer and wrong-audience JWTs.
- Test CORS from the exact game origin and verify D1 identity binding.
- Exercise all save/load and recovery paths in staging before switching traffic.
- Keep PRs draft until CI and human review pass. No production deployment or
  remote migration is implied by these instructions.
