import {
  AnimationGroup,
  LoadAssetContainerAsync,
  Scene,
  TransformNode,
} from '@babylonjs/core';
import {
  CharacterAnimationController,
  type CharacterAnimationState,
} from './CharacterAnimationController';
import { loadRetargetedAnimationGroup } from './loadRetargetedAnimationGroup';

export type CharacterAnimationUrls = Partial<Record<CharacterAnimationState, string>>;

export type AnimatedCharacterRuntime = {
  root: TransformNode;
  controller: CharacterAnimationController;
  play(state: CharacterAnimationState): boolean;
  dispose(): void;
};

/**
 * Loads one rigged GLB plus its animation-only GLBs.
 * The frame observer advances cross-fades using the scene engine delta time.
 * Callers remain responsible for translating authoritative game states into play().
 */
export async function loadAnimatedCharacter(
  scene: Scene,
  characterUrl: string,
  animationUrls: CharacterAnimationUrls,
  initialState: CharacterAnimationState = 'idle',
): Promise<AnimatedCharacterRuntime> {
  const characterContainer = await LoadAssetContainerAsync(characterUrl, scene);
  const root = characterContainer.rootNodes.find(
    (node): node is TransformNode => node instanceof TransformNode,
  );

  if (!root) {
    characterContainer.dispose();
    throw new Error(`Character asset has no TransformNode root: ${characterUrl}`);
  }

  characterContainer.addAllToScene();
  const controller = new CharacterAnimationController(scene);
  const loadedGroups: AnimationGroup[] = [];
  let frameObserver: ReturnType<typeof scene.onBeforeRenderObservable.add> | null = null;

  try {
    const entries = Object.entries(animationUrls) as [CharacterAnimationState, string][];
    const loaded = await Promise.all(entries.map(async ([state, url]) => ({
      state,
      ...(await loadRetargetedAnimationGroup(scene, root, url, `character-${state}`)),
    })));

    for (const item of loaded) {
      loadedGroups.push(item.group);
      controller.register(item.state, item.group);
    }

    if (!controller.play(initialState)) {
      throw new Error(`Initial animation "${initialState}" is not configured for ${characterUrl}`);
    }

    frameObserver = scene.onBeforeRenderObservable.add(() => {
      controller.update(scene.getEngine().getDeltaTime() / 1000);
    });

    let disposed = false;
    return {
      root,
      controller,
      play: state => controller.play(state),
      dispose() {
        if (disposed) return;
        disposed = true;
        if (frameObserver) scene.onBeforeRenderObservable.remove(frameObserver);
        controller.dispose();
        characterContainer.dispose();
      },
    };
  } catch (error) {
    for (const group of loadedGroups) group.dispose();
    controller.dispose();
    characterContainer.dispose();
    throw error;
  }
}
