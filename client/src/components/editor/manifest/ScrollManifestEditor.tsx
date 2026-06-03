'use client';

import React from 'react';
import { useProjectStore } from '../../../store/projectStore';
import { useCreditsStore } from '../../../store/creditsStore';
import type { ManifestItem, VideoSequence } from '@shared/types/project.types';
import { isTextBlock } from '@shared/types/credit.types';
import { useManifestDnd } from './useManifestDnd';
import { ManifestList } from './ManifestList';
import { AvailableItemsPicker, type AvailableItem } from './AvailableItemsPicker';
import { sectionStyle, labelStyle, ghostButtonStyle } from './styles';

// Top-level component shown in SequenceInspector for scroll-type sequences.
// Coordinates: schema → available items list, store mutations → manifest updates,
// DnD hook → row grouping / reorder operations.
export const ScrollManifestEditor: React.FC<{ seq: VideoSequence }> = ({ seq }) => {
  const { updateSequenceManifest } = useProjectStore();
  const creditsSchema = useCreditsStore((s) => s.schema);

  // Build the lookup map: all role / text-block items in the credit schema.
  const allItems = React.useMemo<AvailableItem[]>(() => {
    if (!creditsSchema) return [];
    const items: AvailableItem[] = [];
    creditsSchema.departments.forEach((dept) => {
      dept.roles.forEach((item) => {
        if (isTextBlock(item)) {
          items.push({
            id: (item as any)._id || item.id,
            itemType: 'text-block',
            label: item.textContent || '(text block)',
          });
        } else {
          items.push({
            id: (item as any)._id || item.id,
            itemType: 'role',
            label: (item as any).title || '(untitled role)',
          });
        }
      });
    });
    return items;
  }, [creditsSchema]);

  const manifest: ManifestItem[] = seq.renderManifest ?? [];

  const labelFor = React.useCallback(
    (itemId: string) => allItems.find((a) => a.id === itemId)?.label ?? itemId,
    [allItems],
  );

  const dnd = useManifestDnd({
    manifest,
    onChange: (next) => updateSequenceManifest(seq.id, next),
  });

  const includedIds = React.useMemo(
    () => new Set(manifest.map((m) => m.targetId)),
    [manifest],
  );

  const onAdd = React.useCallback(
    (id: string, itemType: AvailableItem['itemType']) => {
      const next: ManifestItem[] = [
        ...manifest,
        { targetId: id, itemType, order: manifest.length },
      ];
      updateSequenceManifest(seq.id, next);
    },
    [manifest, seq.id, updateSequenceManifest],
  );

  const onRemoveItem = React.useCallback(
    (id: string) => {
      const next = manifest
        .filter((m) => m.targetId !== id)
        .map((m, i) => ({ ...m, order: i }));
      updateSequenceManifest(seq.id, next);
    },
    [manifest, seq.id, updateSequenceManifest],
  );

  const onUpdateItem = React.useCallback(
    (id: string, patch: Partial<ManifestItem>) => {
      const next = manifest.map((m) => (m.targetId === id ? { ...m, ...patch } : m));
      updateSequenceManifest(seq.id, next);
    },
    [manifest, seq.id, updateSequenceManifest],
  );

  const available = allItems.filter((a) => !includedIds.has(a.id));

  return (
    <div style={sectionStyle}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={labelStyle}>Manifest — items to include</span>
        {manifest.length > 0 && (
          <button
            onClick={() => updateSequenceManifest(seq.id, undefined as any)}
            style={{ ...ghostButtonStyle, padding: '2px 8px' }}
          >
            Clear (show all)
          </button>
        )}
      </div>

      {manifest.length === 0 && (
        <span style={{ fontSize: 10, color: 'var(--text-muted)', fontStyle: 'italic' }}>
          All credits will render. Add items below to restrict to a selection. Drag two items together to put them in the same row.
        </span>
      )}

      {manifest.length > 0 && (
        <ManifestList
          manifest={manifest}
          labelFor={labelFor}
          dnd={dnd}
          onUpdateItem={onUpdateItem}
          onRemoveItem={onRemoveItem}
        />
      )}

      <AvailableItemsPicker
        items={available}
        hasAnyItems={allItems.length > 0}
        onAdd={onAdd}
      />
    </div>
  );
};
