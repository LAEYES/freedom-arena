import type { Position } from './SimulationKernel';

/**
 * Versioned coordinate bridge between the persisted 60×40 legacy world and
 * the 64×64 simulation-kernel grid. This translates coordinates only:
 * it does not migrate saves, terrain, entities, or gameplay state.
 *
 * The legacy rectangle is centered in the kernel grid, leaving a 2-tile
 * horizontal margin and a 12-tile vertical margin. Thus both world centers
 * coincide at (30, 20) <-> (32, 32).
 */
export const LEGACY_WORLD_ADAPTER_VERSION = 1 as const;
export const LEGACY_WORLD_WIDTH = 60 as const;
export const LEGACY_WORLD_HEIGHT = 40 as const;
export const KERNEL_WORLD_WIDTH = 64 as const;
export const KERNEL_WORLD_HEIGHT = 64 as const;

export const LEGACY_TO_KERNEL_OFFSET = {
  x: (KERNEL_WORLD_WIDTH - LEGACY_WORLD_WIDTH) / 2,
  y: (KERNEL_WORLD_HEIGHT - LEGACY_WORLD_HEIGHT) / 2,
} as const;

export type LegacyWorldPosition = Position;

function isIntegerInRange(value: number, min: number, maxExclusive: number): boolean {
  return Number.isInteger(value) && value >= min && value < maxExclusive;
}

export function isLegacyWorldPosition(position: Position): position is LegacyWorldPosition {
  return isIntegerInRange(position.x, 0, LEGACY_WORLD_WIDTH)
    && isIntegerInRange(position.y, 0, LEGACY_WORLD_HEIGHT);
}

export function isKernelWorldPosition(position: Position): boolean {
  return isIntegerInRange(position.x, 0, KERNEL_WORLD_WIDTH)
    && isIntegerInRange(position.y, 0, KERNEL_WORLD_HEIGHT);
}

/** Returns null for fractional or out-of-bounds legacy coordinates. */
export function legacyToKernelPosition(position: LegacyWorldPosition): Position | null {
  if (!isLegacyWorldPosition(position)) return null;
  return {
    x: position.x + LEGACY_TO_KERNEL_OFFSET.x,
    y: position.y + LEGACY_TO_KERNEL_OFFSET.y,
  };
}

/** Returns null for kernel coordinates outside the embedded legacy rectangle. */
export function kernelToLegacyPosition(position: Position): LegacyWorldPosition | null {
  if (!isKernelWorldPosition(position)) return null;
  const legacy = {
    x: position.x - LEGACY_TO_KERNEL_OFFSET.x,
    y: position.y - LEGACY_TO_KERNEL_OFFSET.y,
  };
  return isLegacyWorldPosition(legacy) ? legacy : null;
}
