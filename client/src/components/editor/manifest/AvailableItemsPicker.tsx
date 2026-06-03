'use client';

import React from 'react';
import { ghostButtonStyle } from './styles';

export interface AvailableItem {
  id: string;
  itemType: 'role' | 'text-block' | 'image';
  label: string;
}

export interface AvailableItemsPickerProps {
  items: AvailableItem[];
  hasAnyItems: boolean;
  onAdd: (id: string, itemType: AvailableItem['itemType']) => void;
}

export const AvailableItemsPicker: React.FC<AvailableItemsPickerProps> = ({
  items, hasAnyItems, onAdd,
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, maxHeight: 220, overflowY: 'auto' }}>
      {items.map((a) => (
        <button
          key={a.id}
          onClick={() => onAdd(a.id, a.itemType)}
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '5px 8px', borderRadius: 'var(--r-sm)', cursor: 'pointer', textAlign: 'left',
            background: 'transparent', border: '1px solid var(--border-subtle)',
            color: 'var(--text-muted)', fontSize: 11,
          }}
        >
          <span style={{ flexShrink: 0, fontSize: 10, color: 'var(--text-muted)' }}>
            {a.itemType === 'role' ? '▸' : a.itemType === 'text-block' ? 'T' : '🖼'}
          </span>
          <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {a.label}
          </span>
          <span style={{ fontSize: 10, color: 'var(--text-muted)', flexShrink: 0 }}>+ add</span>
        </button>
      ))}
      {items.length === 0 && hasAnyItems && (
        <span style={{ fontSize: 10, color: 'var(--text-muted)', fontStyle: 'italic', padding: '4px 0' }}>
          All items are in the manifest.
        </span>
      )}
      {!hasAnyItems && (
        <span style={{ fontSize: 10, color: 'var(--text-muted)', fontStyle: 'italic', padding: '4px 0' }}>
          No credits loaded yet.
        </span>
      )}
    </div>
  );
};
