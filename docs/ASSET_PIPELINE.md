# Freedom Arena — 3D Asset Pipeline v1

## Scope

This pipeline turns generated Meshy assets into versioned, validated Babylon.js runtime assets. It preserves the existing logical world grid (60 × 40) and keeps gameplay authority outside the rendering layer.

## Generated assets

| Asset ID | Purpose | Geometry | Texture | Status |
|---|---|---:|---|---|
| `world.frontier.command_hub.v1` | Frontier Outpost landmark | T3 Preview, triangle topology, target 8,000 faces | Meshy 7, PBR 2K | Generated and textured; binary import pending |
| `resource.eclipse.crystal_node.v1` | Eclipse Ridge harvestable crystal | T3 Preview, triangle topology, target 4,500 faces | Meshy 7, PBR 2K | Generated and textured; binary import pending |

Meshy task IDs and approximate dimensions are recorded in `assets/3d/manifest.json`.

## Directory contract

- `web/public/assets/3d/buildings/`: buildings and POI landmarks.
- `web/public/assets/3d/resources/`: harvestable resource meshes.
- `web/public/assets/3d/characters/`: player, NPC and enemy models.
- `web/public/assets/3d/environment/`: rocks, vegetation, debris and biome props.
- `assets/3d/manifest.json`: canonical metadata and import state.

Generated binaries are not committed until downloaded and validated. This avoids publishing broken, unverified or inaccessible asset references.

## Import and validation

1. Download GLB from the recorded Meshy task.
2. Compute SHA-256 and record file size.
3. Validate GLB structure and embedded textures.
4. Inspect triangle count, dimensions, origin, normals, UVs and PBR materials.
5. Import in Babylon.js with a small isolated smoke scene.
6. Verify draw calls, memory, mobile GPU behavior and disposal.
7. Update manifest status to `validated` only after all checks pass.

## Runtime rules

- World coordinates remain integer tile coordinates in the game simulation.
- Meshes are visual projections, not collision or interaction authority.
- Harvesting uses a resource node ID and server-validated resource state.
- Repeated resource props should use thin instances or instances where practical.
- Use simplified collision proxies; never use high-detail render geometry as the default physics collider.
- Asset scale must be normalized against a documented world-unit convention before placement.
- Keep a fallback procedural mesh until the GLB import has passed QA.

## Current limitation

The two models are generated and textured in Meshy. Their GLB binaries have not yet been imported into this repository, and no in-game rendering or performance validation is claimed.
