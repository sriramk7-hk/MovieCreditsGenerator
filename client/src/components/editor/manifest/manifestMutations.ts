import type { ManifestItem } from '@shared/types/project.types';
import {
  groupIntoDisplayRows,
  flattenDisplayRows,
  type DisplayRow,
} from '@shared/utils/manifestGrouping';
import {
  sortByOrder,
  indexOfItem,
  findRunIndices,
  moveItem,
  moveRun,
  finalize,
  newRowGroupId,
} from './_internal';

export type ReorderIntent = 'before' | 'after';

// ── Solo → Solo (center drop): create a new row group containing both items ───
export function mergeSoloIntoSolo(
  manifest: ManifestItem[],
  draggedItemId: string,
  targetItemId: string,
): ManifestItem[] {
  if (draggedItemId === targetItemId) return manifest;
  const sorted = sortByOrder(manifest);
  const newGroup = newRowGroupId();

  // Tag both items with the new group.
  const tagged = sorted.map((m) => {
    if (m.targetId === draggedItemId || m.targetId === targetItemId) {
      return { ...m, rowGroup: newGroup };
    }
    return m;
  });

  // Move dragged to sit immediately after target.
  const draggedIdx = indexOfItem(tagged, draggedItemId);
  const taggedAfterRemove = [...tagged];
  const [dragged] = taggedAfterRemove.splice(draggedIdx, 1);
  const targetIdx = indexOfItem(taggedAfterRemove, targetItemId);
  taggedAfterRemove.splice(targetIdx + 1, 0, dragged);

  return finalize(taggedAfterRemove);
}

// ── Solo → existing Group (center drop): join the group ───────────────────────
export function addSoloToGroup(
  manifest: ManifestItem[],
  draggedItemId: string,
  targetRowGroup: string,
): ManifestItem[] {
  const sorted = sortByOrder(manifest);
  const run = findRunIndices(sorted, targetRowGroup);
  if (!run) return manifest;

  // Tag dragged with the target group.
  const tagged = sorted.map((m) =>
    m.targetId === draggedItemId ? { ...m, rowGroup: targetRowGroup } : m,
  );

  const draggedIdx = indexOfItem(tagged, draggedItemId);
  if (draggedIdx < 0) return manifest;

  // Compute target position: end of group's run.
  // If dragged is removed from before the run, the run shifts left by 1.
  const removed = [...tagged];
  const [dragged] = removed.splice(draggedIdx, 1);
  const runEnd = draggedIdx < run.start ? run.end - 1 : run.end;
  removed.splice(runEnd + 1, 0, dragged);

  return finalize(removed);
}

// ── Group → Group (center drop): merge source items into target's group ───────
export function mergeGroups(
  manifest: ManifestItem[],
  sourceRowGroup: string,
  targetRowGroup: string,
): ManifestItem[] {
  if (sourceRowGroup === targetRowGroup) return manifest;
  const sorted = sortByOrder(manifest);
  const srcRun = findRunIndices(sorted, sourceRowGroup);
  const tgtRun = findRunIndices(sorted, targetRowGroup);
  if (!srcRun || !tgtRun) return manifest;

  const count = srcRun.end - srcRun.start + 1;

  // Relabel source items to target group.
  const relabeled = sorted.map((m, i) => {
    if (i >= srcRun.start && i <= srcRun.end) return { ...m, rowGroup: targetRowGroup };
    return m;
  });

  // Move the source run to sit right after the target run.
  // If source was before target, target shifts left after removal.
  const insertAt = srcRun.start < tgtRun.start ? tgtRun.end + 1 - count : tgtRun.end + 1;
  const moved = moveRun(relabeled, srcRun.start, insertAt, count);

  return finalize(moved);
}

// ── Extract one item out of its group ─────────────────────────────────────────
// Strips its rowGroup and moves it to immediately after the group's remaining run,
// so the surviving group stays contiguous.
export function extractFromGroup(
  manifest: ManifestItem[],
  itemId: string,
): ManifestItem[] {
  const sorted = sortByOrder(manifest);
  const idx = indexOfItem(sorted, itemId);
  if (idx < 0) return manifest;
  const item = sorted[idx];
  if (!item.rowGroup) return manifest;

  const groupId = item.rowGroup;

  // Strip rowGroup on the extracted item.
  const stripped = sorted.map((m, i) =>
    i === idx ? (() => { const { rowGroup, ...rest } = m; return rest as ManifestItem; })() : m,
  );

  // Find the surviving group's range AFTER stripping (the item is still at idx but no longer in the group).
  const run = findRunIndices(stripped, groupId);
  if (!run) {
    // Last member of the group was extracted — nothing to keep contiguous.
    return finalize(stripped);
  }

  // Move the extracted item to right after the group's run.
  const targetIdx = idx <= run.end ? run.end : run.end;
  const moved = moveItem(stripped, idx, targetIdx >= idx ? targetIdx : targetIdx + 1);

  return finalize(moved);
}

// ── Grouped item → other Group (center drop) ──────────────────────────────────
export function moveBetweenGroups(
  manifest: ManifestItem[],
  itemId: string,
  newRowGroup: string,
): ManifestItem[] {
  const extracted = extractFromGroup(manifest, itemId);
  return addSoloToGroup(extracted, itemId, newRowGroup);
}

// ── Grouped item → Solo (center drop): form a new group with the solo ─────────
export function extractAndMergeWithSolo(
  manifest: ManifestItem[],
  itemId: string,
  targetSoloId: string,
): ManifestItem[] {
  const extracted = extractFromGroup(manifest, itemId);
  return mergeSoloIntoSolo(extracted, itemId, targetSoloId);
}

// ── Reorder display rows (whole-group or solo, dropped before/after another) ──
export function reorderRows(
  manifest: ManifestItem[],
  fromRowKey: string,
  toRowKey: string,
  intent: ReorderIntent,
): ManifestItem[] {
  if (fromRowKey === toRowKey) return manifest;
  const rows = groupIntoDisplayRows(manifest);
  const fromIdx = rows.findIndex((r) => keyOf(r) === fromRowKey);
  const toIdx = rows.findIndex((r) => keyOf(r) === toRowKey);
  if (fromIdx < 0 || toIdx < 0) return manifest;

  let insertAt = intent === 'before' ? toIdx : toIdx + 1;
  // Adjust for the removal shift.
  if (fromIdx < insertAt) insertAt -= 1;

  const next = moveItem(rows, fromIdx, insertAt);
  return finalize(flattenDisplayRows(next));
}

// ── Grouped item → reorder before/after another row (drops outside the group) ─
export function extractAndReorder(
  manifest: ManifestItem[],
  itemId: string,
  toRowKey: string,
  intent: ReorderIntent,
): ManifestItem[] {
  const extracted = extractFromGroup(manifest, itemId);
  // The extracted item is now a solo whose rowKey is `s:${itemId}`.
  return reorderRows(extracted, `s:${itemId}`, toRowKey, intent);
}

function keyOf(row: DisplayRow): string {
  return row.type === 'group' ? `g:${row.rowGroup}` : `s:${row.item.targetId}`;
}
