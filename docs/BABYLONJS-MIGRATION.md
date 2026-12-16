# Babylon.js engine migration — Freedom Arena

**Decision:** Babylon.js replaces Unity as the target 3D runtime for the web game.

## Constraints

- TypeScript + React + Vite remain the application shell.
- Babylon.js owns rendering, camera, lighting, scene objects and visual effects.
- The 2D integer grid remains authoritative for movement, collision, pathfinding, range and combat.
- World target: 60 × 40 logical tiles (matching the current runtime bounds: x=0–59, y=0–39), with a stylized third-person fantasy MMORPG camera;
- Existing gameplay modules, backend contracts, player persistence and multiplayer synchronization must remain behaviorally compatible.
- Unity scenes, scripts and imported assets are retained as read-only migration references until each required behavior or asset has a verified replacement.
- No Unity content is deleted as part of this migration.
- No public deployment is included in this work.

## Initial implementation

`web/src/engine/BabylonWorld.ts` introduces a disposable Babylon.js runtime with:
- FollowCamera configured for the approved third-person over-the-shoulder view, locked to the player visual;
- hemispheric and directional lighting;
- a 60 × 40 ground plane and visual grid;
- a player marker positioned from integer grid coordinates;
- explicit resize and disposal handling.

The module is an engine foundation, not yet the active game renderer. It is intentionally not wired into the live React screen until a compatibility pass maps the existing `WorldCanvas` interactions and player/world state to Babylon meshes.

## Migration sequence

1. Engine foundation and dependency.
2. Adapter between existing grid/world state and Babylon scene entities.
3. Replace the current custom WebGL prototype renderer without changing game rules.
4. Port terrain, POIs, NPCs, player avatars, weather, day/night and combat indicators.
5. Add asset loading and material pipeline; preserve existing OBJ/SVG assets and validate formats.
6. Profile desktop and mobile, including GPU budgets and context-loss recovery.
7. Validate build, unit tests, interaction tests and visual regression before enabling by default.

## Acceptance gates

- No regression in grid movement, tile collision, pathfinding or POI/NPC interaction.
- Same logical coordinates before and after the renderer switch.
- No duplicate game-state authority in the Babylon scene.
- Scene and engine are disposed on React unmount; resize listener is removed.
- Build and tests pass on the repository's supported Node/npm versions.
- No deployment until pre-release validation is approved.

## Known limitation

The first commit establishes the renderer lifecycle and a minimal scene only. It does not claim that Unity has already been fully replaced in the running game, nor that all historical Unity gameplay or content has been ported.


## Updated visual target (2026-12-16)

The approved reference is documented in `docs/ART-DIRECTION-FREEDOM-ARENA.md`. The initial isometric camera direction is superseded by a third-person follow camera. This change affects presentation only: the existing legacy 60 × 40 grid and gameplay modules remain authoritative until the 64 × 64 kernel is integrated through a versioned adapter.
