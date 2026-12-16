# World Generator v2 — technical contract

**Status:** isolated procedural-generation module; not connected to the active renderer or persistence layer.  
**Version:** 2  
**Coordinate model:** unbounded signed integer world coordinates, partitioned into square chunks.

## Determinism

A generated tile is a pure function of the unsigned 32-bit world seed, global integer coordinates, and generator version. The implementation uses salted integer hashing and interpolated value-noise fields. It does not use `Math.random()`, iteration-order state, wall-clock time, or chunk-local seeds.

The terrain fields are height (0–100), moisture (0–1), and temperature (0–1). They determine biome, surface class, walkability, a local downhill flow direction, and a sparse deterministic POI candidate.

## Chunk contract

Default chunk size is 16×16. A tile's global coordinate is:

- `worldX = chunkX × chunkSize + localX`
- `worldY = chunkY × chunkSize + localY`

Adjacent chunks sample the same global field. Their shared edges therefore do not restart noise or introduce coordinate seams. Negative chunk coordinates are supported.

## Deliberate limits

This version does not claim full hydrological drainage or river-network accumulation: `flowDirection` is the steepest lower cardinal neighbour, when one exists. POIs are deterministic candidates, not a guarantee of spacing, quest validity, or authored content. No chunk streaming, cache eviction, save delta, server authority, Babylon mesh generation, or 3D navigation is implemented here.

## Compatibility boundary

The existing 60×40 save format and the 64×64 SimulationKernel remain unchanged. The generator is independent and must be integrated through an explicit world adapter after terrain semantics, persistence, collision, and server validation are designed.
