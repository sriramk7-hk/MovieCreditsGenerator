// ============================================================
//  Shared Style Override Resolver
//  Used by both frontend preview components and Remotion compositions
//  to apply per-element overrides from the VideoDeliverable context.
// ============================================================

import type { AnimationAsset, ElementOverride, StyleOverride } from '../types/project.types';

/**
 * Lookup table for quick element ID → override resolution.
 * Built once per render from the VideoDeliverable's override arrays.
 */
export interface OverrideMap {
  department: Map<string, StyleOverride>;
  role: Map<string, StyleOverride>;
  entry: Map<string, StyleOverride>;
}

/**
 * Build an OverrideMap from the three override arrays on a VideoDeliverable.
 * Call this once per frame/render, memoize as needed.
 */
export function buildOverrideMap(
  departmentOverrides?: ElementOverride[],
  roleOverrides?: ElementOverride[],
  entryOverrides?: ElementOverride[],
): OverrideMap {
  const toMap = (arr?: ElementOverride[]) => {
    const map = new Map<string, StyleOverride>();
    if (arr) {
      for (const o of arr) {
        map.set(String(o.targetId), o.overrides);
      }
    }
    return map;
  };

  return {
    department: toMap(departmentOverrides),
    role: toMap(roleOverrides),
    entry: toMap(entryOverrides),
  };
}

/**
 * Resolve a single style property for an element.
 * Priority: override value → fallback (template default).
 */
export function resolveStyle<K extends keyof StyleOverride>(
  override: StyleOverride | undefined,
  key: K,
  fallback: NonNullable<StyleOverride[K]>,
): NonNullable<StyleOverride[K]> {
  const val = override?.[key];
  return (val !== undefined && val !== null ? val : fallback) as NonNullable<StyleOverride[K]>;
}

/**
 * Get the override for a specific element by its _id or id.
 */
export function getOverride(
  map: OverrideMap,
  level: 'department' | 'role' | 'entry',
  elementId?: string,
): StyleOverride | undefined {
  if (!elementId) return undefined;
  return map[level].get(elementId);
}

/**
 * Lookup table for quick element ID → AnimationAsset resolution.
 * Mirrors OverrideMap / buildOverrideMap for animation assets.
 */
export interface AnimationAssetMap {
  department: Map<string, AnimationAsset>;
  role: Map<string, AnimationAsset>;
  entry: Map<string, AnimationAsset>;
}

export function buildAnimationMap(
  departmentOverrides?: ElementOverride[],
  roleOverrides?: ElementOverride[],
  entryOverrides?: ElementOverride[],
): AnimationAssetMap {
  const toMap = (arr?: ElementOverride[]) => {
    const map = new Map<string, AnimationAsset>();
    if (arr) {
      for (const o of arr) {
        if (o.animationAsset) map.set(String(o.targetId), o.animationAsset);
      }
    }
    return map;
  };
  return {
    department: toMap(departmentOverrides),
    role: toMap(roleOverrides),
    entry: toMap(entryOverrides),
  };
}

export function getAnimationAsset(
  map: AnimationAssetMap,
  level: 'department' | 'role' | 'entry',
  elementId?: string,
): AnimationAsset | undefined {
  if (!elementId) return undefined;
  return map[level].get(elementId);
}

/**
 * Convert a fontWeight string to a numeric CSS value.
 */
export function fontWeightToNumber(weight?: string | number): number | null {
  if (typeof weight === 'number') return weight;
  if (weight === 'bold') return 700;
  if (weight === 'light') return 300;
  return null;
}
