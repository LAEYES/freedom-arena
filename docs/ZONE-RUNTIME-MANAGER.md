# Zone Runtime Manager

## Responsibility
Coordinates a logical zone's lifecycle, deterministic chunk residency and spawn descriptors. It delegates player placement to WorldInstanceManager and chunk generation to WorldChunkManager.

## Activation
A zone can be created only for a RUNNING world instance. Activation loads the configured square chunk window, derives stable POI/wildlife/hostile/resource spawn descriptors from world seed and global tile coordinates, registers the zone as RUNNING, then exposes an immutable snapshot.

## Runtime
- Player entry and exit use WorldInstanceManager capacity and ownership checks.
- Event windows advance through explicit simulation ticks; no wall-clock timers are used.
- Spawn IDs are stable for a given zone ID, seed and global tile coordinate.
- Zone deactivation is rejected while players remain attached.
- A failed activation is marked FAILED and carries a failure reason.

## Boundaries
This layer does not create Babylon meshes, run AI behavior, execute combat, persist data, or implement network transport. The Babylon renderer consumes snapshots; server-side SimulationKernel remains authoritative. Chunk mutations and durable saves remain application-layer responsibilities.
