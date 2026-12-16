# Legacy world ↔ simulation kernel coordinate adapter

**Adapter version:** 1  
**Legacy world:** 60 × 40 tiles  
**Simulation kernel:** 64 × 64 tiles

## Mapping

The adapter embeds the legacy rectangle in the center of the kernel grid, preserving one tile per tile:

- horizontal offset: (64 − 60) / 2 = 2
- vertical offset: (64 − 40) / 2 = 12
- legacy → kernel: (x + 2, y + 12)
- kernel → legacy: (x − 2, y − 12), only inside the embedded rectangle

The centers coincide: legacy (30, 20) maps to kernel (32, 32). All 2,400 legacy tile coordinates round-trip exactly. Kernel tiles in the 2-column / 12-row margins have no legacy coordinate.

## Safety boundary

This module is a pure coordinate transform. It does **not** assert that legacy terrain, POIs, resources, enemies, collision, or persisted player data are equivalent to the generated kernel world. It does not rewrite save files, clamp invalid coordinates, or change the 60 × 40 renderer.

Integration must remain explicit: callers translate at the boundary, retain the original persisted coordinate, and only adopt kernel state after terrain/entity semantics and save compatibility have been validated. A future adapter version is required if dimensions or mapping rules change.
