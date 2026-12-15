# Authoritative crafting API

## Endpoints

### `GET /crafting/recipes`
Returns enabled recipe outputs, profession requirements, input materials, craft duration and the authenticated player's profession level.

### `POST /crafting/start`
Body: `{ "recipeId": "smelt-alloy-ingot", "idempotencyKey": "unique-client-key-00001" }`

The server derives the player from the verified Supabase JWT. It initializes the profession at level 1 if absent, verifies the required level, checks every ingredient and output stack capacity, creates an idempotent job and consumes inputs in one D1 batch. The client cannot provide ingredients, output, duration or XP.

### `POST /crafting/claim`
Body: `{ "jobId": "server-issued-uuid" }`

Only the owning player can claim a job. The server checks its authoritative ready timestamp and output stack capacity, credits the output and awards profession XP. The job state machine prevents repeated claims.

## State machine

`reserved -> consuming -> running -> claiming -> completed`

All transitions and inventory mutations are executed in D1 batches. Idempotency keys are unique. Inputs are consumed at job start; output and XP are awarded only after the server ready time.

## Current limitations

- No cancellation/refund endpoint yet.
- No workbench proximity, tool durability, quality rolls or artifact-based craft bonuses.
- The API has not yet been exercised against a Cloudflare D1 emulator or deployed database.
- Catalogue recipes are the current source of truth; changing seed data requires a new migration strategy for existing installations.

## Validation gate

Before staging, apply migrations 001–008 to a disposable D1 database and test insufficient ingredients, insufficient profession level, output stack full, duplicate idempotency key, cross-player job access, early claim, repeated claim, and concurrent start/claim requests. Confirm D1 batch atomicity and json_each behavior in the Cloudflare runtime.
