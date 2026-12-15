import {
  AnimationGroup,
  LoadAssetContainerAsync,
  Scene,
  TransformNode,
} from '@babylonjs/core';

export type RetargetedAnimation = {
  group: AnimationGroup;
  sourceClipName: string;
};

/**
 * Loads an animation-only GLB and copies its animation tracks onto the target
 * character hierarchy by exact node name. Missing targets are rejected instead
 * of silently producing a partially animated character.
 *
 * Meshy animation GLBs must therefore use a compatible rig hierarchy and
 * matching bone/node names. This is name-based retargeting, not anatomical
 * retargeting between different skeleton topologies.
 */
export async function loadRetargetedAnimationGroup(
  scene: Scene,
  characterRoot: TransformNode,
  url: string,
  groupName: string,
): Promise<RetargetedAnimation> {
  const container = await LoadAssetContainerAsync(url, scene);
  const sourceGroup = container.animationGroups[0];

  if (!sourceGroup) {
    container.dispose();
    throw new Error(`Animation asset contains no AnimationGroup: ${url}`);
  }

  const targetNodes = [
    characterRoot,
    ...characterRoot.getChildTransformNodes(false),
    ...characterRoot.getChildMeshes(false),
  ];
  const targetsByName = new Map<string, TransformNode>();
  for (const node of targetNodes) {
    if (!targetsByName.has(node.name)) targetsByName.set(node.name, node);
  }

  const group = new AnimationGroup(groupName, scene);
  const missingTargets: string[] = [];

  for (const targeted of sourceGroup.targetedAnimations) {
    const targetName = targeted.target.name;
    const target = targetsByName.get(targetName);
    if (!target) {
      missingTargets.push(targetName);
      continue;
    }
    group.addTargetedAnimation(targeted.animation.clone(), target);
  }

  const sourceClipName = sourceGroup.name;
  container.dispose();

  if (missingTargets.length > 0) {
    group.dispose();
    throw new Error(
      `Animation "${sourceClipName}" has unmatched rig targets: ${[...new Set(missingTargets)].join(', ')}`,
    );
  }
  if (group.targetedAnimations.length === 0) {
    group.dispose();
    throw new Error(`Animation "${sourceClipName}" has no compatible tracks`);
  }

  return { group, sourceClipName };
}
