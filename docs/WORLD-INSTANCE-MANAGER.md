# World Instance Manager

## Purpose
The manager is the in-process control plane for logical Freedom Arena world instances. It owns lifecycle state, zone registration, player placement, capacity checks, graceful draining and failure bookkeeping.

## Lifecycle
`CREATING -> LOADING -> READY -> RUNNING -> DRAINING -> STOPPED`

A failure transition to `FAILED` is allowed from every non-terminal state. Invalid transitions are rejected. A draining world refuses new player attachments and stops after its last attached player disconnects. Empty worlds stop immediately when draining begins.

## Identity and compatibility
Each instance has a stable caller-supplied ID, unsigned 32-bit seed, generator version and protocol version. Those values must be persisted by the application layer if instances must survive process restarts. The manager does not rewrite legacy 60×40 saves or SimulationKernel state.

## Zones and sessions
Zones belong to exactly one world instance. A zone can start only after its world is RUNNING. A player can be attached to one world at a time and must fit both world and zone capacities. Zone IDs and player IDs are unique in this manager's scope.

## Operational contract
- Heartbeats are accepted only in READY, RUNNING and DRAINING.
- Failure and stop release in-memory player placement.
- Returned records are defensive snapshots.
- Capacity is enforced before placement.
- No network sockets, authentication, durable database, process spawning, cross-process locks or server-authoritative gameplay are implemented here.

## Integration boundary
The application must provide durable storage, authentication, a network gateway, server-side SimulationKernel execution and health monitoring. Do not treat this in-memory manager as durable or production-hosting infrastructure.
