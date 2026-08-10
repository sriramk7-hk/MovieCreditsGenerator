'use client';

import React from 'react';
import type { ManifestItem } from '@shared/types/project.types';
import { groupIntoDisplayRows, displayRowKey } from '@shared/utils/manifestGrouping';
import { ManifestItemCard } from './ManifestItemCard';
import { RowGroupContainer } from './RowGroupContainer';
import type { ManifestDnd } from './useManifestDnd';
import { insertionLineStyle, groupHighlightOutline } from './styles';

// Iterates the manifest's display rows and renders the appropriate card/container for each.
// Wraps every row in a drop-target wrapper so the DnD hook can detect intent + apply the mutation.
export interface ManifestListProps {
  manifest: ManifestItem[];
  labelFor: (itemId: string) => string;
  dnd: ManifestDnd;
  onUpdateItem: (itemId: string, patch: Partial<ManifestItem>) => void;
  onRemoveItem: (itemId: string) => void;
}

export const ManifestList: React.FC<ManifestListProps> = ({
  manifest, labelFor, dnd, onUpdateItem, onRemoveItem,
}) => {
  const rows = React.useMemo(() => groupIntoDisplayRows(manifest), [manifest]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 6 }}>
      {rows.map((row) => {
        const rowKey = displayRowKey(row);
        const isDropTarget = dnd.dropTarget?.rowKey === rowKey;
        const showBefore = isDropTarget && dnd.dropTarget?.intent === 'before';
        const showAfter = isDropTarget && dnd.dropTarget?.intent === 'after';
        const showGroupHighlight = isDropTarget && dnd.dropTarget?.intent === 'group';

        const dropHandlers = dnd.rowDropHandlers(rowKey, {
          acceptsCenterDrop: true,
        });

        const outlineStyle: React.CSSProperties = showGroupHighlight
          ? { outline: groupHighlightOutline, outlineOffset: 2, borderRadius: 6 }
          : {};

        return (
          <div key={rowKey} {...dropHandlers}>
            {showBefore && <div style={insertionLineStyle} aria-hidden />}
            <div style={outlineStyle}>
              {row.type === 'solo' ? (
                <ManifestItemCard
                  item={row.item}
                  label={labelFor(row.item.targetId)}
                  variant="solo"
                  dragHandleProps={dnd.soloHandlers(row.item.targetId)}
                  onWidthChange={(w) => onUpdateItem(row.item.targetId, { width: w })}
                  onRemoveFromManifest={() => onRemoveItem(row.item.targetId)}
                  onPatch={(patch) => onUpdateItem(row.item.targetId, patch)}
                />
              ) : (
                <RowGroupContainer
                  rowGroup={row.rowGroup}
                  items={row.items}
                  labelFor={labelFor}
                  groupHandleProps={dnd.wholeGroupHandlers(row.rowGroup)}
                  itemHandleProps={(itemId) => dnd.groupedItemHandlers(row.rowGroup, itemId)}
                  onWidthChange={(itemId, width) => onUpdateItem(itemId, { width })}
                  onExtractItem={(itemId) => dnd.extract(itemId)}
                />
              )}
            </div>
            {showAfter && <div style={insertionLineStyle} aria-hidden />}
          </div>
        );
      })}
    </div>
  );
};
