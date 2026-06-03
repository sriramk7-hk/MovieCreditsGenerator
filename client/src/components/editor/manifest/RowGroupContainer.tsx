'use client';

import React from 'react';
import type { ManifestItem } from '@shared/types/project.types';
import { ManifestItemCard } from './ManifestItemCard';
import {
  groupContainerStyle,
  groupHeaderStyle,
  dragHandleStyle,
} from './styles';

// A horizontally-laid-out row containing 2+ ManifestItemCards that share a rowGroup.
// The HEADER bar is the whole-group drag source — grabbing it drags the row as one unit.
// Individual child cards have their own drag listeners (set in ManifestItemCard).
export interface RowGroupContainerProps {
  rowGroup: string;
  items: ManifestItem[];
  labelFor: (itemId: string) => string;

  // Drag handle for the whole group — bound to the header bar.
  groupHandleProps: {
    draggable: true;
    onDragStart: (e: React.DragEvent) => void;
    onDragEnd: (e: React.DragEvent) => void;
  };

  // Per-item drag handle factory (item-level drags within the group)
  itemHandleProps: (itemId: string) => {
    draggable: true;
    onDragStart: (e: React.DragEvent) => void;
    onDragEnd: (e: React.DragEvent) => void;
  };

  onWidthChange: (itemId: string, width: number | undefined) => void;
  onExtractItem: (itemId: string) => void;
}

export const RowGroupContainer: React.FC<RowGroupContainerProps> = ({
  rowGroup, items, labelFor, groupHandleProps, itemHandleProps,
  onWidthChange, onExtractItem,
}) => {
  return (
    <div style={groupContainerStyle}>
      <div
        {...groupHandleProps}
        style={{ ...groupHeaderStyle, cursor: 'grab', userSelect: 'none' }}
        title="Drag to move the entire row"
      >
        <span style={{ ...dragHandleStyle, color: 'var(--gold-20)', fontSize: 13 }} aria-hidden>
          ⠿⠿
        </span>
        <span>Row · {items.length} items</span>
        <span style={{ flex: 1 }} />
        <span style={{ opacity: 0.5, fontSize: 8 }} title={rowGroup}>
          {rowGroup.slice(3, 11)}
        </span>
      </div>

      <div style={{ display: 'flex', gap: 6, alignItems: 'stretch' }}>
        {items.map((item) => (
          <div key={item.targetId} style={{ flex: '1 1 0', minWidth: 0 }}>
            <ManifestItemCard
              item={item}
              label={labelFor(item.targetId)}
              variant="grouped"
              dragHandleProps={itemHandleProps(item.targetId)}
              onWidthChange={(w) => onWidthChange(item.targetId, w)}
              onExtractFromGroup={() => onExtractItem(item.targetId)}
            />
          </div>
        ))}
      </div>
    </div>
  );
};
