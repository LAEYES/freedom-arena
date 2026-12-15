# Economy API handlers — implementation status

## Implemented in this change

All routes are behind the existing Worker authentication middleware. The acting player is derived from the verified JWT subject; the API does not accept a client-selected player identity.

- `GET /economy/inventory`: reads the authenticated player's wallet and positive inventory stacks.
- `GET /market/listings?itemId=&limit=`: reads open listings with bounded pagination (1–100).
- `POST /market/listings`: reserves an existing inventory quantity and creates a listing in a D1 batch. The item must be enabled and tradeable; quantity and price are bounded; listing IDs are caller-generated opaque IDs.

## Deliberately not exposed yet

- Resource harvesting / encounter completion / loot claims: the current persistent spawn schema has no server-authored encounter outcome or combat participation proof. A client must not be allowed to mark an encounter defeated or choose its rewards.
- Market purchase and cancellation: these require transaction-level D1 tests proving idempotency, concurrent listing depletion, wallet settlement and one-time return of reserved inventory. They are not exposed by this change.
- Spawn creation: spawn placement must be connected to the authoritative 64×64 terrain and collision rules before persistence.

## Required validation

Run `npm run check` in `backend/` after installing the declared TypeScript and Workers types. Then use a disposable D1 database with migrations 001–004 and test authenticated access, inventory reads, listing reservation, insufficient stock, duplicate listing IDs, tradeability checks, and rollback behavior. The use of `DB.batch()` and SQLite `changes()` in the listing path must be confirmed against the D1 runtime, not inferred from a local SQLite approximation.

No remote migration, deployment, production write or merge is performed by this branch.
