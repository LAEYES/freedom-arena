# World Chunk Manager — technical contract

**Status:** isolated chunk lifecycle/cache layer built on World Generator v2.  
**Scope:** loading, bounded memory cache, LRU eviction, player-centered active window, independent mutation journal.

## Runtime lifecycle

- Chunks are generated on demand from the fixed world seed, generator version, and signed chunk coordinates.
- Default chunk size is 16×16.
- `loadAround(center, radius)` loads a square Chebyshev-radius window, center chunk first.
- `maxCachedChunks` bounds memory use; the requested active window must fit in the configured capacity.
- Least-recently-used chunks are evicted first. `evictOutside` explicitly unloads chunks outside the active window.
- Global coordinates are mapped with mathematical floor division, including negative positions.

## Persistence boundary

Generated base chunks are cached separately from player mutations. `mutateTile` records a sparse patch keyed by global tile coordinates. A chunk can be evicted and regenerated without losing those patches in the manager's mutation journal. `exportMutations` and `importMutations` expose a stable, sorted save/API boundary.

The manager does not write to a database, network, local storage, or legacy save file. The application/server must persist the exported mutation records and restore them when constructing a world session.

## Deliberate limits

This is synchronous generation and cache management. It does not yet implement worker-based generation, async prefetch, cancellation, multi-player interest management, server authority, mutation conflict resolution, cache byte accounting, Babylon mesh disposal, GPU LOD, or world streaming over the network.

## Compatibility

No changes are made to the 60×40 legacy save adapter, SimulationKernel state, renderer, or production deployment.
