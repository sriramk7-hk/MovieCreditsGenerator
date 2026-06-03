'use client';

import React from 'react';
import type { ManifestItem } from '@shared/types/project.types';
import {
  itemCardStyle,
  ghostButtonStyle,
  dragHandleStyle,
} from './styles';

// One manifest item. Used both as a solo display row and as a child inside a row group.
// Behavior differences are controlled via `variant`:
//   solo    → row reorder + remove from manifest
//   grouped → extract from group (no full removal; user can also drag out)
export interface ManifestItemCardProps {
  item: ManifestItem;
  label: string;
  variant: 'solo' | 'grouped';

  // Drag-handle wiring from useManifestDnd. Spread onto the whole card so the
  // entire card body is grabbable; the ⠿ icon is purely a visual cue.
  dragHandleProps: {
    draggable: true;
    onDragStart: (e: React.DragEvent) => void;
    onDragEnd: (e: React.DragEvent) => void;
  };

  // Edit & remove callbacks
  onWidthChange: (width: number | undefined) => void;
  onRemoveFromManifest?: () => void; // solo only
  onExtractFromGroup?: () => void;   // grouped only
}

// Guards drag-start so clicks inside inputs / buttons don't hijack into a drag.
function dragGuard(handler: (e: React.DragEvent) => void) {
  return (e: React.DragEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && target.closest('[data-no-drag]')) {
      e.preventDefault();
      return;
    }
    handler(e);
  };
}

export const ManifestItemCard: React.FC<ManifestItemCardProps> = ({
  item, label, variant, dragHandleProps,
  onWidthChange, onRemoveFromManifest, onExtractFromGroup,
}) => {
  const isRole = item.itemType === 'role';

  return (
    <div
      draggable={dragHandleProps.draggable}
      onDragStart={dragGuard(dragHandleProps.onDragStart)}
      onDragEnd={dragHandleProps.onDragEnd}
      style={{ ...itemCardStyle, cursor: 'grab' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {/* Visual grip cue — drag is bound to the whole card */}
        <span style={dragHandleStyle} aria-hidden>⠿</span>

        <span style={{ color: isRole ? 'var(--gold-20)' : 'var(--text-muted)', flexShrink: 0, fontSize: 10 }}>
          {isRole ? '▸' : item.itemType === 'text-block' ? 'T' : '🖼'}
        </span>
        <span style={{ flex: 1, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {label}
        </span>

        <div style={{ display: 'flex', gap: 2, flexShrink: 0 }} data-no-drag>
          {variant === 'grouped' && onExtractFromGroup && (
            <button onClick={onExtractFromGroup} style={ghostButtonStyle} title="Move out of row" data-no-drag>↗</button>
          )}
          {variant === 'solo' && onRemoveFromManifest && (
            <button onClick={onRemoveFromManifest} style={ghostButtonStyle} title="Remove from manifest" data-no-drag>✕</button>
          )}
        </div>
      </div>

      {item.itemType !== 'image' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 5 }} data-no-drag>
          <span style={{ fontSize: 10, color: 'var(--text-muted)', flexShrink: 0 }}>Width</span>
          <input
            type="number"
            value={item.width ?? ''}
            placeholder="auto"
            min={100}
            max={1920}
            onChange={(e) => onWidthChange(e.target.value !== '' ? parseInt(e.target.value) : undefined)}
            data-no-drag
            style={{
              width: 62, background: 'var(--bg-canvas)',
              border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-xs)',
              fontSize: 10, padding: '2px 5px', color: 'var(--text-primary)',
            }}
          />
          <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>px</span>
          {item.width != null && (
            <button onClick={() => onWidthChange(undefined)} style={{ ...ghostButtonStyle, fontSize: 9 }} data-no-drag>auto</button>
          )}
        </div>
      )}
    </div>
  );
};
