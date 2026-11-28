# Freedom Arena — Cloudflare backend

Production target: Cloudflare Workers + D1.

- Worker API: `backend/worker.ts`
- D1 schema: `backend/schema.sql`
- Wrangler config: `backend/wrangler.toml`

## Authentication prerequisites

The Worker now requires a Supabase Auth access token for every `/player` read or write. The browser obtains that token through the existing Supabase client (anonymous sign-in remains supported) and sends it as `Authorization: Bearer <access-token>`.

Configure these Worker variables in the Cloudflare dashboard or with Wrangler secrets/vars:

- `SUPABASE_URL`: the project's HTTPS URL, e.g. `https://<project-ref>.supabase.co`.
- `SUPABASE_PUBLISHABLE_KEY`: the project's publishable key (or legacy anon key if the project has not migrated); never use a service-role or secret key here.
- `ALLOWED_ORIGINS`: comma-separated exact browser origins, including scheme and port where applicable. Add the production website origin and the local development origin(s) actually used. No wildcard is accepted.

The Worker validates the bearer token against Supabase Auth's `/auth/v1/user` endpoint. The player database key is derived from the verified Supabase user ID; client-supplied player IDs are ignored. Supabase recommends this Auth-server verification path when a project uses legacy HS256 signing keys; see https://supabase.com/docs/guides/auth/jwts.

## First deployment

From `backend/`:

```bash
npx wrangler login
npx wrangler d1 create freedom-arena
```

Copy the returned database UUID into `wrangler.toml`.

Initialize the remote schema and deploy only after setting the authentication variables:

```bash
npx wrangler d1 execute freedom-arena --remote --file=./schema.sql
npx wrangler deploy
```

## Operational controls

- Configure Cloudflare rate limiting for `/player` at the edge; this Worker does not claim to implement a distributed rate limiter.
- Monitor Supabase Auth and Worker errors. Auth service failures return HTTP 503; invalid/missing tokens return HTTP 401.
- The request body is capped at 64 KiB and collections at 500 items.
- Legacy D1 records keyed by browser-generated UUIDs are not automatically reassigned to Supabase user IDs. Preserve a backup and design a verified one-time migration before production rollout; do not silently discard existing saves.
- Do not deploy until `ALLOWED_ORIGINS`, `SUPABASE_URL`, and `SUPABASE_PUBLISHABLE_KEY` are configured and the browser origin has been tested.

## Secrets

Do not commit Cloudflare API tokens, Supabase secret keys, or service-role keys. The publishable key is intended for public clients, but should still be configured explicitly per environment.
