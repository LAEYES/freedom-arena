# Artifact equipment API

## Endpoints

### `GET /artifacts`
Returns artifacts owned in the authenticated player's inventory and currently equipped artifacts with their declarative effect payloads.

### `POST /artifacts/equip`
Body: `{ "itemId": "heart-of-ember", "idempotencyKey": "unique-equip-operation-0001" }`

The server derives player identity from the verified JWT. It checks artifact catalog membership, inventory ownership, unique-equipped constraints and the target slot. Equipping replaces the current slot item and returns that item to inventory. A persistent operation receipt prevents replay from duplicating inventory mutations.

## Important boundary
Artifact effects remain declarative and are exposed to server-side consumers; this API does not yet modify combat damage, environmental resistance, discovery radius, crafting quality or progression. Client-provided stats are never accepted. Runtime effect application must be implemented in the authoritative combat/world systems and covered by balance tests before these effects influence gameplay.

## Validation gate
Apply migrations 001–009 to a disposable D1 database and test not-owned items, slot replacement, unique artifact constraints, duplicate keys, cross-player key reuse, full inventory stacks and concurrent equip requests. Verify atomicity against Cloudflare D1 before staging.
