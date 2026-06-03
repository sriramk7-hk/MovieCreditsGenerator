import { useCallback, useRef, useState } from 'react';
import type { ManifestItem } from '@shared/types/project.types';
import {
  mergeSoloIntoSolo,
  addSoloToGroup,
  mergeGroups,
  extractFromGroup,
  moveBetweenGroups,
  extractAndMergeWithSolo,
  extractAndReorder,
  reorderRows,
  type ReorderIntent,
} from './manifestMutations';

// Three possible drag sources, derived from where the drag handle lives.
export type DragSource =
  | { kind: 'solo'; itemId: string }
  | { kind: 'groupedItem'; rowGroup: string; itemId: string }
  | { kind: 'wholeGroup'; rowGroup: string };

export type DropIntent = 'before' | 'after' | 'group';

export interface DropTarget {
  rowKey: string;
  intent: DropIntent;
}

export interface UseManifestDndArgs {
  manifest: ManifestItem[];
  onChange: (next: ManifestItem[]) => void;
}

export interface ManifestDnd {
  draggedRowKey: string | null;
  dropTarget: DropTarget | null;

  // Drag-source factories — attach the returned object's spread to your draggable.
  soloHandlers: (itemId: string) => DraggableHandlers;
  groupedItemHandlers: (rowGroup: string, itemId: string) => DraggableHandlers;
  wholeGroupHandlers: (rowGroup: string) => DraggableHandlers;

  // Drop-target factory — attach to each display-row container.
  rowDropHandlers: (rowKey: string, opts?: { acceptsCenterDrop?: boolean }) => DropTargetHandlers;

  // Explicit ungroup action (the ↗ button on items inside a group).
  extract: (itemId: string) => void;
}

type DraggableHandlers = {
  draggable: true;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: (e: React.DragEvent) => void;
};

type DropTargetHandlers = {
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
};

const DRAG_MIME = 'application/x-manifest-source';

export function useManifestDnd({ manifest, onChange }: UseManifestDndArgs): ManifestDnd {
  const [draggedRowKey, setDraggedRowKey] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const sourceRef = useRef<DragSource | null>(null);
  const manifestRef = useRef(manifest);
  manifestRef.current = manifest;

  const startDrag = useCallback((src: DragSource, rowKey: string, e: React.DragEvent) => {
    sourceRef.current = src;
    setDraggedRowKey(rowKey);
    // Some browsers need data to actually start the drag.
    try { e.dataTransfer.setData(DRAG_MIME, '1'); } catch { /* ignore */ }
    e.dataTransfer.effectAllowed = 'move';
  }, []);

  const endDrag = useCallback(() => {
    sourceRef.current = null;
    setDraggedRowKey(null);
    setDropTarget(null);
  }, []);

  const computeIntent = useCallback(
    (e: React.DragEvent, acceptsCenterDrop: boolean): DropIntent => {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const y = e.clientY - rect.top;
      const h = rect.height || 1;
      const ratio = y / h;
      if (ratio < 0.3) return 'before';
      if (ratio > 0.7) return 'after';
      return acceptsCenterDrop ? 'group' : ratio < 0.5 ? 'before' : 'after';
    },
    [],
  );

  const soloHandlers = useCallback(
    (itemId: string): DraggableHandlers => ({
      draggable: true,
      onDragStart: (e) => startDrag({ kind: 'solo', itemId }, `s:${itemId}`, e),
      onDragEnd: endDrag,
    }),
    [startDrag, endDrag],
  );

  const groupedItemHandlers = useCallback(
    (rowGroup: string, itemId: string): DraggableHandlers => ({
      draggable: true,
      // A grouped item's "row" is still the parent group's row; this lets dnd ignore drops on its own row.
      onDragStart: (e) => {
        e.stopPropagation();
        startDrag({ kind: 'groupedItem', rowGroup, itemId }, `g:${rowGroup}`, e);
      },
      onDragEnd: endDrag,
    }),
    [startDrag, endDrag],
  );

  const wholeGroupHandlers = useCallback(
    (rowGroup: string): DraggableHandlers => ({
      draggable: true,
      onDragStart: (e) => startDrag({ kind: 'wholeGroup', rowGroup }, `g:${rowGroup}`, e),
      onDragEnd: endDrag,
    }),
    [startDrag, endDrag],
  );

  const rowDropHandlers = useCallback(
    (rowKey: string, opts?: { acceptsCenterDrop?: boolean }): DropTargetHandlers => ({
      onDragOver: (e) => {
        if (!sourceRef.current) return;
        // Don't drop onto self for whole-group reorders.
        const src = sourceRef.current;
        const isSelfRow = rowKey === draggedRowKey;
        e.preventDefault();
        const acceptsCenter = opts?.acceptsCenterDrop ?? true;
        const intent = computeIntent(e, acceptsCenter && !isSelfGroupMerge(src, rowKey));
        // Suppress redundant updates to avoid flicker.
        setDropTarget((prev) => {
          if (prev && prev.rowKey === rowKey && prev.intent === intent) return prev;
          return { rowKey, intent };
        });
        e.dataTransfer.dropEffect = 'move';
        if (isSelfRow && intent === 'group') {
          // Can't merge a row with itself.
          setDropTarget(null);
        }
      },
      onDragLeave: () => {
        setDropTarget((prev) => (prev && prev.rowKey === rowKey ? null : prev));
      },
      onDrop: (e) => {
        e.preventDefault();
        const src = sourceRef.current;
        const tgt = dropTarget;
        if (!src || !tgt || tgt.rowKey !== rowKey) {
          endDrag();
          return;
        }
        const next = applyDrop(manifestRef.current, src, tgt);
        if (next !== manifestRef.current) onChange(next);
        endDrag();
      },
    }),
    [computeIntent, draggedRowKey, dropTarget, endDrag, onChange],
  );

  const extract = useCallback(
    (itemId: string) => {
      onChange(extractFromGroup(manifestRef.current, itemId));
    },
    [onChange],
  );

  return {
    draggedRowKey,
    dropTarget,
    soloHandlers,
    groupedItemHandlers,
    wholeGroupHandlers,
    rowDropHandlers,
    extract,
  };
}

// Disallow merging a group with itself.
function isSelfGroupMerge(src: DragSource, targetRowKey: string): boolean {
  if (src.kind === 'wholeGroup') return targetRowKey === `g:${src.rowGroup}`;
  if (src.kind === 'groupedItem') return targetRowKey === `g:${src.rowGroup}`;
  return false;
}

// Route (source, target, intent) → mutation. Centralized so the matrix from the plan is
// visible in one place.
function applyDrop(
  manifest: ManifestItem[],
  src: DragSource,
  tgt: DropTarget,
): ManifestItem[] {
  const targetIsGroup = tgt.rowKey.startsWith('g:');
  const targetId = tgt.rowKey.slice(2);

  // ── Whole group drag ───────────────────────────────────────────────────────
  if (src.kind === 'wholeGroup') {
    if (tgt.intent === 'group' && targetIsGroup && targetId !== src.rowGroup) {
      return mergeGroups(manifest, src.rowGroup, targetId);
    }
    if (tgt.intent === 'before' || tgt.intent === 'after') {
      return reorderRows(manifest, `g:${src.rowGroup}`, tgt.rowKey, tgt.intent);
    }
    // group → solo center: disallowed
    return manifest;
  }

  // ── Solo item drag ─────────────────────────────────────────────────────────
  if (src.kind === 'solo') {
    if (tgt.intent === 'group') {
      if (targetIsGroup) return addSoloToGroup(manifest, src.itemId, targetId);
      if (src.itemId === targetId) return manifest;
      return mergeSoloIntoSolo(manifest, src.itemId, targetId);
    }
    return reorderRows(manifest, `s:${src.itemId}`, tgt.rowKey, tgt.intent);
  }

  // ── Grouped item drag (item from inside a row group) ───────────────────────
  if (tgt.intent === 'group') {
    if (targetIsGroup) {
      if (targetId === src.rowGroup) return manifest; // dropping back into own group is a no-op
      return moveBetweenGroups(manifest, src.itemId, targetId);
    }
    return extractAndMergeWithSolo(manifest, src.itemId, targetId);
  }
  // before/after — extract and reorder as solo
  return extractAndReorder(manifest, src.itemId, tgt.rowKey, tgt.intent);
}
