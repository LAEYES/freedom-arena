# ADR-002 — Player authentication and administrative access

- Status: Accepted for implementation; not yet deployed.
- Date: 2026-12-15
- Scope: Freedom Arena public player API and private administration.

## Decision

### Public players

Use Supabase Auth as the player identity provider. The initial onboarding may use Supabase anonymous sign-in, preserving the existing low-friction start. The account model must support later account linking without changing the stable Supabase user UUID.

The browser obtains the current Supabase access token from the Supabase client and sends it as `Authorization: Bearer <access_token>` to the Freedom Arena Worker. The browser must never create or forge an identity token.

The Worker validates the token signature against the Supabase project's published JWKS, and validates issuer, audience, expiry and subject. The canonical D1 player key is the verified JWT `sub`; client-provided player IDs are ignored.

### Administrative access

Cloudflare Access is reserved for private administrative routes, operational dashboards and maintenance tools. It is not required for ordinary public player traffic.

Public player routes and private administration routes must have separate authorization policies. A valid player token must never imply administrator privileges. Administrative authorization must use an explicit role/allowlist claim or a separate Access-protected route; never infer admin status from a player UUID or email string alone.

### Data and game authority

D1 remains the persistence target for the Worker API. Supabase Auth is the identity provider, not a second authority for game state.

During migration, existing Supabase persistence and local saves remain available as compatibility/fallback paths until data migration and recovery are tested. Do not silently remove or overwrite player records.

The current full-snapshot endpoint is transitional only. It is not anti-cheat safe. Replace sensitive state updates with server-validated commands, starting with resource gathering, crafting and workshop construction. The server must calculate rewards, costs, profession XP and artifact outputs.

Economic commands must use:
- a unique idempotency key;
- optimistic concurrency using a player revision;
- server-side validation of zone, position, POI, recipe and resource balances;
- atomic D1 updates;
- a durable command result so retries cannot duplicate rewards.

No player-to-player trades, paid items or real-value economy operations until this command model is validated.

## Worker configuration

Expected non-secret configuration:
- `SUPABASE_URL`: canonical project URL used to construct the issuer and JWKS endpoint.
- `SUPABASE_JWT_AUD`: expected JWT audience, normally `authenticated` for Supabase Auth access tokens; verify against the deployed project configuration before release.
- `APP_ORIGIN`: exact browser origin allowed by CORS.

Secrets and signing keys remain in Supabase/Cloudflare managed systems. Never place service-role keys, JWT signing secrets, or Cloudflare API tokens in Vite environment variables or browser bundles.

Cloudflare Access remains configured separately for private administration. Do not put an Access service token or private credential in the public game client.

## Migration and release gates

1. Confirm the Supabase project URL, JWT issuer, audience and asymmetric signing/JWKS configuration.
2. Add Worker JWT verification tests for missing, malformed, expired, wrong-issuer, wrong-audience and valid tokens.
3. Add browser API integration using the active Supabase session token; test anonymous sign-in, token refresh, logout, account linking and API CORS.
4. Keep old save paths available until migration and restore tests pass.
5. Introduce player revision and idempotent command ledger tables through additive D1 migrations.
6. Implement and test server-authoritative economy commands before disabling snapshot writes.
7. Protect admin routes with Cloudflare Access plus explicit role authorization.
8. Test on a non-production environment. Do not deploy or merge automatically.

## Explicit non-goals

- Cloudflare Access is not the public player login.
- Supabase service-role credentials are never sent to browsers.
- A signed-in player is not automatically trusted to author their own inventory, XP, level, position or rewards.
- This ADR does not authorize remote schema migrations, production deployment, or enabling player trading.
