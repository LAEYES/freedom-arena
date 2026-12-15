# Meshy → Babylon.js character animation integration

## Verified Meshy tasks

The connected Meshy account reports all ten tasks below as `SUCCEEDED`; every task offers GLB and FBX. IDs are recorded in `web/public/assets/3d/MESHY_CHARACTER_ASSETS_V2.json`.

| Character | Asset | Task ID |
|---|---|---|
| Hero | Rigged character | `01a27bf0-e5e5-77a8-9dfa-dab3a212479a` |
| Hero | Idle | `01a27bf2-e9d6-70ec-b362-8647e3a531e0` |
| Hero | Casual Walk | `01a27bf2-d66f-76dc-909f-08f81e62bcce` |
| Hero | Run 2 | `01a27bf2-dd52-747f-b2e1-db48d0f08763` |
| Hero | Double Combo Attack | `01a27bf2-e467-757f-b883-2522dc94961c` |
| Enemy | Rigged character | `01a27bf0-ddf8-7509-b116-965d8cccb8be` |
| Enemy | Idle | `01a27bf2-cf74-72ee-ab65-ef02855065fd` |
| Enemy | Slow Orc Walk | `01a27bf2-f36a-7317-b1de-711a5015ebb6` |
| Enemy | Attack | `01a27bf2-fa64-70e8-a2ef-e3f6c6295e9b` |
| Enemy | Hit Reaction | `01a27bf3-0211-755d-b9f2-73ec6c7405b6` |

## Runtime modules

- `web/src/engine/animation/CharacterAnimationController.ts`: state machine, cross-fades and one-shot playback.
- `web/src/engine/animation/loadRetargetedAnimationGroup.ts`: GLB animation loading and strict node-name target matching.
- `web/src/engine/animation/loadAnimatedCharacter.ts`: character + clip loader, frame-delta observer, and deterministic disposal.
- `web/public/assets/3d/MESHY_CHARACTER_ASSETS_V2.json`: source task IDs, clip mapping, and local asset path contract.

## Integration

```ts
const hero = await loadAnimatedCharacter(
  scene,
  '/assets/3d/meshy-v2/hero/character.glb',
  {
    idle: '/assets/3d/meshy-v2/hero/idle.glb',
    walk: '/assets/3d/meshy-v2/hero/walk.glb',
    run: '/assets/3d/meshy-v2/hero/run.glb',
    special: '/assets/3d/meshy-v2/hero/special.glb',
  },
);
hero.play('run'); // call from the authoritative movement state
hero.dispose();   // when the character is removed
```

The loader owns its frame observer and advances cross-fades with `engine.getDeltaTime()`. The game remains authoritative for movement and combat; animation never changes grid coordinates.

## BabylonWorldCanvas integration

`BabylonWorldCanvas` now attempts to load the hero rig and its four clips from the manifest paths. On successful load it hides the primitive player marker and follows the authoritative world tile coordinates. If any GLB is missing or fails to load, the primitive marker remains active. Scene teardown cancels pending attachment and disposes a loaded runtime.

The hero currently starts in idle. Movement/combat event routing and enemy model instantiation remain separate integration tasks; they must not alter authoritative grid/game state.

## Binary delivery and remaining gate

The Meshy tasks are verified, but the GLB binaries have not yet been committed to the repository. The manifest declares their target paths. Download each task as GLB and place it at the matching path before enabling the loader. Do not use expiring Meshy preview URLs as production asset URLs.

## Validation boundary

- Meshy task status and GLB/FBX availability: verified.
- TypeScript build and automated tests: passed in GitHub Actions run #1001 (install, Vitest, and Vite/TypeScript build).
- Bone hierarchy / bind-pose compatibility: not yet inspected against the downloaded binaries.
- In-game render and combat-event wiring: not yet validated.
