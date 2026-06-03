import type { ManifestItem } from '@shared/types/project.types';

// All helpers below operate on a freshly sorted, cloned copy of the manifest and return
// a new array. They never mutate inputs. Public mutations in `manifestMutations.ts`
// compose these and call `renumber()` at the end to keep order = 0..n.

export function sortByOrder(manifest: ManifestItem[]): ManifestItem[] {
  return [...manifest].sort((a, b) => a.order - b.order);
}

export function renumber(manifest: ManifestItem[]): ManifestItem[] {
  return manifest.map((m, i) => ({ ...m, order: i }));
}

export function indexOfItem(sorted: ManifestItem[], itemId: string): number {
  return sorted.findIndex((m) => m.targetId === itemId);
}

// Returns the [start, end] (inclusive) index range of a rowGroup's contiguous run,
// or null if the group is not present (or only present non-contiguously, in which case
// we use the first run only — the canonical manifest always has contiguous groups).
export function findRunIndices(
  sorted: ManifestItem[],
  rowGroup: string,
): { start: number; end: number } | null {
  const start = sorted.findIndex((m) => m.rowGroup === rowGroup);
  if (start < 0) return null;
  let end = start;
  while (end + 1 < sorted.length && sorted[end + 1].rowGroup === rowGroup) end++;
  return { start, end };
}

// Remove an item at `from` and reinsert it at `to`. `to` is in the post-removal index space.
export function moveItem<T>(arr: T[], from: number, to: number): T[] {
  if (from === to) return [...arr];
  const next = [...arr];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

// Remove a contiguous range [from..to] (inclusive) and reinsert in the same order at `to`.
// `to` is in the post-removal index space.
export function moveRun<T>(arr: T[], from: number, to: number, count: number): T[] {
  const next = [...arr];
  const slice = next.splice(from, count);
  next.splice(to, 0, ...slice);
  return next;
}

// If any rowGroup ends up with only one member after a mutation, clear its rowGroup
// (a group of one is meaningless and would render as a solo anyway).
export function collapseSingletonGroups(manifest: ManifestItem[]): ManifestItem[] {
  const counts = new Map<string, number>();
  for (const m of manifest) {
    if (m.rowGroup) counts.set(m.rowGroup, (counts.get(m.rowGroup) ?? 0) + 1);
  }
  return manifest.map((m) => {
    if (m.rowGroup && counts.get(m.rowGroup) === 1) {
      const { rowGroup, ...rest } = m;
      return rest;
    }
    return m;
  });
}

// Apply `collapseSingletonGroups` then `renumber`. Final step of every public mutation.
export function finalize(manifest: ManifestItem[]): ManifestItem[] {
  return renumber(collapseSingletonGroups(manifest));
}

export function newRowGroupId(): string {
  // Native, no dep. Safe in modern browsers and node 19+.
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `rg-${crypto.randomUUID()}`;
  }
  return `rg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
