import type { ManifestItem } from '../types/project.types';

// A DisplayRow is the visual unit rendered in both the editor and the render engine.
// Solo  → one full-width item.
// Group → 2+ consecutive items sharing the same rowGroup, rendered side-by-side.
export type DisplayRow =
  | { type: 'solo'; item: ManifestItem }
  | { type: 'group'; rowGroup: string; items: ManifestItem[] };

// Walk the manifest in order, collecting consecutive same-rowGroup items into groups.
// A "group of one" is downgraded to a solo because a single-item row group is meaningless.
export function groupIntoDisplayRows(manifest: ManifestItem[]): DisplayRow[] {
  const sorted = [...manifest].sort((a, b) => a.order - b.order);
  const rows: DisplayRow[] = [];

  let i = 0;
  while (i < sorted.length) {
    const item = sorted[i];
    if (item.rowGroup) {
      const group: ManifestItem[] = [item];
      while (
        i + 1 < sorted.length &&
        sorted[i + 1].rowGroup === item.rowGroup
      ) {
        i++;
        group.push(sorted[i]);
      }
      if (group.length > 1) {
        rows.push({ type: 'group', rowGroup: item.rowGroup, items: group });
      } else {
        rows.push({ type: 'solo', item });
      }
    } else {
      rows.push({ type: 'solo', item });
    }
    i++;
  }

  return rows;
}

// Flatten display rows back into a canonical manifest with order = 0..n.
export function flattenDisplayRows(rows: DisplayRow[]): ManifestItem[] {
  const out: ManifestItem[] = [];
  let order = 0;
  for (const row of rows) {
    if (row.type === 'solo') {
      out.push({ ...row.item, order: order++ });
    } else {
      for (const item of row.items) {
        out.push({ ...item, rowGroup: row.rowGroup, order: order++ });
      }
    }
  }
  return out;
}

// Stable React/render key per row. Groups use their rowGroup string;
// solos fall back to their targetId.
export function displayRowKey(row: DisplayRow): string {
  return row.type === 'group' ? `g:${row.rowGroup}` : `s:${row.item.targetId}`;
}
