# Freedom Arena — coherent gameplay engine v1

## Scope and compatibility

This document introduces a deterministic simulation kernel as the single authority for a playable world slice. It does not silently replace the existing React application, player-save schema, Supabase contracts, Meshy services, or Babylon renderer. Those systems remain behind adapters until their behavior is migrated and verified.

The new kernel defines a 64 × 64 logical grid. The currently deployed legacy world remains 60 × 40; migration must therefore be explicit and versioned. Existing player saves are not rewritten by this module.

## Runtime boundaries

- **Simulation kernel**: deterministic state transitions, movement validation, resource collection, combat resolution, crafting, market transactions, XP and defeat state.
- **World model**: seeded terrain and resource-node generation. Coordinates are integer grid coordinates; visual transforms are derived.
- **Renderer**: Babylon.js owns scene, camera, materials, animation and effects only. It must not decide collisions, damage, loot or ownership.
- **Application adapter**: translates UI intent into commands and renders returned state/events. React must not duplicate authoritative game rules.
- **Persistence/network adapter**: serializes versioned snapshots and later validates commands server-side. The client is not authoritative for multiplayer or currency.

## Canonical gameplay loop

Explore → navigate → gather → fight or avoid → return/trade → craft → improve equipment → enter a higher-threat region.

Every successful command increments the simulation tick exactly once and returns typed events. Rejected commands leave the state unchanged. This makes gameplay reproducible and testable.

## Rules in v1

- Four-direction adjacent movement; forest costs two stamina; water, rock and walls are blocked.
- A* path query uses Manhattan distance and terrain movement cost.
- Gathering requires adjacency and stamina; depleted nodes are removed.
- Combat requires adjacency, uses explicit attack/defense values, and resolves a deterministic enemy counterattack.
- Crafting the field blade consumes 3 iron ore, 2 wood and 1 fiber, adding four weapon power.
- Market buy/sell transactions are atomic. Price responds to available market stock; stock and player inventory are updated together.
- XP is awarded for gathering and defeating enemies; level-ups increase maximum and current health.
- Defeat blocks further commands.

## Required next integration gates

1. Adapter tests between legacy PlayerState and kernel snapshots; no destructive save migration.
2. Babylon scene adapter driven by kernel world/entity state, with picking translated into commands.
3. Animation state machine for idle, locomotion, attack, hit, defeat and interaction; animation must never change simulation outcomes.
4. Server-authoritative command validation and transaction persistence before enabling competitive multiplayer or valuable player markets.
5. Mobile GPU profiling, context-loss recovery, reduced-motion behavior, accessibility and deterministic replay tests.

## Explicit non-goals

This kernel is not yet a production multiplayer server, a full economy simulation, a complete quest system, or a claim that the 3D renderer is already the default production renderer.
