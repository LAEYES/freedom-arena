import { describe, expect, it } from 'vitest';
import {
  KERNEL_WORLD_HEIGHT,
  KERNEL_WORLD_WIDTH,
  LEGACY_TO_KERNEL_OFFSET,
  LEGACY_WORLD_HEIGHT,
  LEGACY_WORLD_WIDTH,
  kernelToLegacyPosition,
  legacyToKernelPosition,
} from './LegacyWorldAdapter';

describe('legacy 60×40 to kernel 64×64 coordinate adapter', () => {
  it('centers the legacy rectangle without changing tile scale', () => {
    expect(LEGACY_TO_KERNEL_OFFSET).toEqual({ x: 2, y: 12 });
    expect(legacyToKernelPosition({ x: 30, y: 20 })).toEqual({ x: 32, y: 32 });
    expect(kernelToLegacyPosition({ x: 32, y: 32 })).toEqual({ x: 30, y: 20 });
  });

  it('maps all four legacy corners into the embedded kernel rectangle', () => {
    expect(legacyToKernelPosition({ x: 0, y: 0 })).toEqual({ x: 2, y: 12 });
    expect(legacyToKernelPosition({ x: LEGACY_WORLD_WIDTH - 1, y: 0 })).toEqual({ x: 61, y: 12 });
    expect(legacyToKernelPosition({ x: 0, y: LEGACY_WORLD_HEIGHT - 1 })).toEqual({ x: 2, y: 51 });
    expect(legacyToKernelPosition({ x: 59, y: 39 })).toEqual({ x: 61, y: 51 });
  });

  it('round-trips every legacy tile exactly', () => {
    for (let y = 0; y < LEGACY_WORLD_HEIGHT; y += 1) {
      for (let x = 0; x < LEGACY_WORLD_WIDTH; x += 1) {
        const legacy = { x, y };
        const kernel = legacyToKernelPosition(legacy);
        expect(kernel).not.toBeNull();
        expect(kernelToLegacyPosition(kernel!)).toEqual(legacy);
      }
    }
  });

  it('rejects invalid legacy coordinates instead of clamping them', () => {
    expect(legacyToKernelPosition({ x: -1, y: 0 })).toBeNull();
    expect(legacyToKernelPosition({ x: LEGACY_WORLD_WIDTH, y: 0 })).toBeNull();
    expect(legacyToKernelPosition({ x: 0, y: LEGACY_WORLD_HEIGHT })).toBeNull();
    expect(legacyToKernelPosition({ x: 1.5, y: 2 })).toBeNull();
  });

  it('rejects kernel tiles outside the embedded legacy rectangle', () => {
    expect(kernelToLegacyPosition({ x: 1, y: 12 })).toBeNull();
    expect(kernelToLegacyPosition({ x: 62, y: 12 })).toBeNull();
    expect(kernelToLegacyPosition({ x: 2, y: 11 })).toBeNull();
    expect(kernelToLegacyPosition({ x: 2, y: 52 })).toBeNull();
    expect(kernelToLegacyPosition({ x: KERNEL_WORLD_WIDTH, y: 0 })).toBeNull();
    expect(kernelToLegacyPosition({ x: 0, y: KERNEL_WORLD_HEIGHT })).toBeNull();
  });
});
