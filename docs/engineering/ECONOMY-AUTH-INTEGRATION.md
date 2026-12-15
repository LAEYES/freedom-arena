# Economy API integration — authenticated rollout

## Dependency chain

This branch is based on the exact head of PR #10 (`61b816b3c6a36fe9e384f7016c325d1dd8098514`), itself based on PR #9. It preserves the existing migration sequence:

1. `001_add_npc_memories.sql`
2. `002_world_sync.sql`
3. `003_fa_world_035_security.sql`
4. `004_spawn_items_economy.sql` (renumbered from PR #40's original 002 to avoid collision).

Do not apply migration 004 to a database until migrations 001–003 are present and validated. This PR does not apply any remote migration.

## Identity and authorization

- Reuse `verifySupabaseBearer` from `backend/auth.ts`; do not implement a second JWT verifier.
- Derive the acting player exclusively from the verified JWT `sub`. Ignore or reject client-supplied `playerId` when it differs.
- Require the referenced player row to exist before wallet, inventory, loot or market operations.
- Do not expose wallet mutation, loot claim, listing creation, purchase or cancellation through client-owned state payloads.
- Keep the existing authenticated `/player` write prohibition until a dedicated server reducer is implemented.

## Proposed command boundary (not implemented by this migration PR)

| Method and route | Authority and required checks |
|---|---|
| `GET /economy/inventory` | Read only the authenticated player's inventory and wallet. |
| `POST /encounters/:id/loot/claim` | Server verifies encounter participation, eligibility, encounter outcome and reward table; unique receipt per encounter/player; grant in the same D1 batch. |
| `POST /market/listings` | Server validates tradeable item, positive bounded quantity/price, reserves inventory and creates listing atomically. |
| `POST /market/listings/:id/buy` | Reject self-trade; validate listing, quantity and funds; idempotency key; debit/credit/transfer/update listing in one D1 batch. |
| `POST /market/listings/:id/cancel` | Authenticated seller only; close listing and return remaining reserved quantity exactly once. |
| `GET /market/listings` | Public market catalogue, with bounded pagination and filters. |

These routes are a contract only. They must not be advertised as available until their handlers and tests are merged.

## Required D1 integration tests before route activation

1. Apply migrations 001–004 to a disposable D1-compatible database with foreign keys enabled.
2. Assert catalog seed count and player wallet initialization for pre-existing players.
3. Loot claim: first claim grants once; duplicate/retry grants zero additional items.
4. Listing: insufficient stock fails without creating a listing; successful listing reserves exactly the requested quantity.
5. Purchase: success debits buyer and credits seller exactly once; insufficient funds, closed listing, over-quantity and self-trade leave all rows unchanged.
6. Replay the same idempotency key and concurrent purchases against the same listing; no duplicate debit, credit or item grant.
7. Cancellation: only seller may cancel; repeated cancellation cannot duplicate returned inventory.
8. Assert wallet and inventory non-negativity, listing quantity bounds, transaction uniqueness and `PRAGMA integrity_check`.

## Deployment gate

No staging or production deployment is part of this PR. Before staging, complete review and CI for PRs #9/#10, verify Supabase asymmetric signing/JWKS and Worker variables, back up D1, apply migrations in order, then run authenticated smoke tests. Production remains blocked until staging transaction and concurrency tests pass.
