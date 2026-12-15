# Meshy → Babylon.js character animation integration

## Target engine

This work targets the existing `feat/babylonjs-engine-foundation` renderer in `LAEYES/freedom-arena`. The branch already declares `@babylonjs/core` and exposes the 3D world through `BabylonWorldCanvas`. It does not add Three.js.

## Runtime modules

- `web/src/engine/animation/CharacterAnimationController.ts`
- `web/src/engine/animation/loadRetargetedAnimationGroup.ts`

## Animation mapping

| Character | State | Meshy clip |
|---|---|---|
| Hero | idle | Idle |
| Hero | walk | Casual Walk |
| Hero | run | Run 2 |
| Hero | special | Double Combo Attack |
| Enemy | idle | Idle |
| Enemy | walk | Slow Orc Walk |
| Enemy | attack | Attack |
| Enemy | hit | Hit Reaction |

## Runtime lifecycle

1. Load the hero/enemy GLB with Babylon `SceneLoader` and obtain its root `TransformNode`.
2. Call `loadRetargetedAnimationGroup(scene, root, url, groupName)` for each animation-only GLB.
3. Register the returned `group` on that character's `CharacterAnimationController`.
4. Call `controller.play('idle')` after registration.
5. Call `controller.update(engine.getDeltaTime() / 1000)` once per render frame.
6. Dispatch `walk`, `run`, `attack`, `special`, and `hit` from game movement/combat events.
7. Dispose the controller when the character is removed.

## Retargeting constraint

The loader performs exact-name mapping from animation GLB nodes to the target character's descendant nodes. It rejects missing targets. It does not infer equivalent bones across different rigs, correct bind-pose differences, or guarantee foot locking. Verify the actual GLBs in a test scene before gameplay use.

## Current binary status

The supplied `meshy-v2-migration.zip` contains migration documentation and a V1-usage scanner only; it contains no GLB/FBX files or task IDs. Prior context did not contain the exact Meshy task IDs. Consequently, this branch contains the runtime and integration contract only; no binary assets are represented as downloaded or validated.

## Required validation

- TypeScript build and unit tests on the branch.
- Load each of the eight actual GLBs and inspect track target coverage.
- Verify hero/enemy skeleton hierarchy and bind poses.
- Verify locomotion transitions, one-shot combat clips, and mixer disposal.
- Confirm no animation clips move the authoritative 2D/grid gameplay coordinates.
