import type { Role, Department, CreditSchema } from '../types/credit.types';
import { isTextBlock } from '../types/credit.types';
import type { VideoSequence } from '../types/project.types';

// Fresh id matching the style used by cloneVideoComposition.ts:32. Recipes emit
// brand-new sequence/manifest ids on every call so applying a preset produces
// a composition with no id collisions against the previous one.
export function newId(): string {
  const g = globalThis as { crypto?: { randomUUID?: () => string } };
  if (g.crypto?.randomUUID) return g.crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// Ordered [department, role] pairs across the credit — the walk order matches
// the department order → role order that CreditsRoll uses at render time, so
// manifest-based recipes preserve the user's intended reading order.
export interface FlatRole {
  department: Department;
  role: Role;
}
export function flattenRoles(credit: CreditSchema | null | undefined): FlatRole[] {
  const out: FlatRole[] = [];
  if (!credit?.departments) return out;
  const depts = [...credit.departments].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  for (const dept of depts) {
    const roles = [...(dept.roles ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    for (const item of roles) {
      if (isTextBlock(item)) continue;
      out.push({ department: dept, role: item as Role });
    }
  }
  return out;
}

// Build the default nested layerOrder for a set of sequences (each seq gets its
// own row). Recipes that don't need custom stacking use this.
export function defaultLayerOrder(sequences: VideoSequence[]): string[][] {
  return sequences.map((s) => [s.id]);
}
