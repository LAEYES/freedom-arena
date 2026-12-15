import { AnimationGroup, Scene } from '@babylonjs/core';

export type CharacterAnimationState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'attack'
  | 'special'
  | 'hit';

const ONE_SHOT_STATES = new Set<CharacterAnimationState>(['attack', 'special', 'hit']);

export type CharacterAnimationOptions = {
  fadeSeconds?: number;
  speedRatio?: number;
};

type FadeTransition = {
  from: AnimationGroup | null;
  to: AnimationGroup;
  elapsed: number;
  duration: number;
};

/** Drives Babylon AnimationGroups from authoritative movement/combat states. */
export class CharacterAnimationController {
  private readonly groups = new Map<CharacterAnimationState, AnimationGroup>();
  private current: CharacterAnimationState | null = null;
  private transition: FadeTransition | null = null;
  private disposed = false;
  private playbackToken = 0;

  constructor(private readonly scene: Scene, private readonly fadeSeconds = 0.16) {}

  register(state: CharacterAnimationState, group: AnimationGroup): void {
    this.assertActive();
    const previous = this.groups.get(state);
    if (previous && previous !== group) previous.dispose();
    group.stop();
    group.setWeightForAllAnimatables(0);
    group.loopAnimation = !ONE_SHOT_STATES.has(state);
    this.groups.set(state, group);
  }

  registerMany(groups: Partial<Record<CharacterAnimationState, AnimationGroup>>): void {
    for (const [state, group] of Object.entries(groups)) {
      if (group) this.register(state as CharacterAnimationState, group);
    }
  }

  play(state: CharacterAnimationState, options: CharacterAnimationOptions = {}): boolean {
    this.assertActive();
    const next = this.groups.get(state);
    if (!next) return false;
    if (this.current === state && next.isPlaying) return true;

    const previous = this.current ? this.groups.get(this.current) ?? null : null;
    const duration = Math.max(0, options.fadeSeconds ?? this.fadeSeconds);

    const playbackToken = ++this.playbackToken;
    next.stop();
    next.reset();
    next.loopAnimation = !ONE_SHOT_STATES.has(state);
    next.start(next.loopAnimation, options.speedRatio ?? 1);
    next.setWeightForAllAnimatables(duration > 0 ? 0 : 1);

    if (previous && previous !== next && previous.isPlaying) {
      this.transition = { from: previous, to: next, elapsed: 0, duration };
      if (duration === 0) previous.stop();
    } else {
      this.transition = { from: null, to: next, elapsed: duration, duration };
    }

    this.current = state;

    if (ONE_SHOT_STATES.has(state)) {
      next.onAnimationGroupEndObservable.addOnce(() => {
        if (!this.disposed && this.playbackToken === playbackToken && this.current === state) {
          this.play('idle');
        }
      });
    }
    return true;
  }

  /** Call once per frame with seconds since the previous frame. */
  update(deltaSeconds: number): void {
    if (this.disposed || !this.transition) return;
    const transition = this.transition;
    transition.elapsed = Math.min(transition.duration, transition.elapsed + Math.max(0, deltaSeconds));
    const alpha = transition.duration === 0 ? 1 : transition.elapsed / transition.duration;
    transition.to.setWeightForAllAnimatables(alpha);
    transition.from?.setWeightForAllAnimatables(1 - alpha);

    if (alpha >= 1) {
      transition.from?.stop();
      transition.from?.setWeightForAllAnimatables(0);
      transition.to.setWeightForAllAnimatables(1);
      this.transition = null;
    }
  }

  get state(): CharacterAnimationState | null {
    return this.current;
  }

  has(state: CharacterAnimationState): boolean {
    return this.groups.has(state);
  }

  stop(): void {
    if (this.disposed) return;
    for (const group of this.groups.values()) {
      group.stop();
      group.setWeightForAllAnimatables(0);
    }
    this.current = null;
    this.transition = null;
    this.playbackToken += 1;
  }

  dispose(): void {
    if (this.disposed) return;
    this.stop();
    for (const group of this.groups.values()) group.dispose();
    this.groups.clear();
    this.disposed = true;
  }

  private assertActive(): void {
    if (this.disposed) throw new Error('CharacterAnimationController is disposed');
  }
}
