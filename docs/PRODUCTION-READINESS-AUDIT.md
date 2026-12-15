# Production readiness audit — 2026-12-15

## Scope

Audit of `feat/babylonjs-engine-foundation` (PR #52) against the current `main` API and browser persistence adapters. This document records blockers; it does not authorize deployment or merge.

## Findings

### P0 — Browser authentication is not wired to the Worker

The Worker now requires a Cloudflare Access JWT in `Cf-Access-Jwt-Assertion` and derives the D1 player key from JWT `sub`.

The browser adapters have not been migrated:
- `web/src/lib/api.ts` still creates a random localStorage player ID and sends it as `?id=` / `{ id, player }`.
- `web/src/lib/backend.ts` does the same.
- Neither adapter sends an Access assertion. Browser JavaScript cannot safely manufacture this header.
- The Worker CORS policy does not enable credentialed cross-origin requests. The app/API origin and Access application/session flow have not been verified together.

Result: the existing browser-to-Worker persistence path is incompatible with the new authentication gate unless Cloudflare Access is correctly placed in front of the API and the browser request flow is validated end-to-end. Do not merge or deploy this security change as production-ready until that test passes.

### P0 — Full player snapshots remain client-authoritative

After authentication, `POST /player` still accepts and persists a client-supplied player snapshot. Authentication binds a player identity but does not validate game actions or prevent inventory, XP, level, currency, position, rewards, or artifacts from being forged.

This is not server-authoritative gameplay and is not anti-cheat protection. Do not enable player-to-player trading or real-value economy operations on this API.

### P1 — Separate persistence adapters need a single ownership decision

The repository contains both a Cloudflare Worker adapter and a Supabase adapter. The Worker authentication change does not establish how Supabase anonymous sessions map to Cloudflare Access identities. Before production, choose one authoritative identity/session model and document how save migration and recovery work. Do not silently remove either backend.

### P1 — Meshy v2 work is a separate, unmerged change

The current `main` Worker exposes only `/health` and `/player`. Meshy v2 work is tracked separately in PR #50. It is not part of PR #52's current integration baseline. Review and integrate Meshy routes/R2 bindings as a separate compatibility step; do not assume they are deployed or available.

## Required validation gates

1. Decide and configure the canonical identity provider and API hostname.
2. Implement the browser session flow for that provider; test login, refresh, logout, expired token, and cross-origin CORS behavior.
3. Add Worker tests for missing, invalid, wrong-audience, and expired JWTs; wrong origins; malformed/oversized payloads; and D1 failures.
4. Replace client-authored economy mutations with allowlisted server commands. Derive costs, rewards, profession XP, workshop placement, and artifact results on the server.
5. Add idempotency keys and optimistic concurrency/revision checks before retryable economic commands.
6. Verify all existing API and Meshy/R2 routes are preserved or intentionally versioned.
7. Apply D1 migrations only after schema compatibility tests; run end-to-end tests against a non-production environment.
8. Keep PR #52 draft until all gates pass and a human review approves it.

## Current release posture

- PR #52 remains draft and unmerged.
- No production deployment is authorized or claimed.
- No remote D1 migration is claimed.
- Existing Canvas renderer remains the default; Babylon.js remains opt-in.
- Unity assets and historical project data must remain preserved.
