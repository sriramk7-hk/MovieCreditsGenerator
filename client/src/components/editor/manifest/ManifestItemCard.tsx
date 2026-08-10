'use client';

import React from 'react';
import type { ManifestItem, ManifestRowVariant, ScriptLabel } from '@shared/types/project.types';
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

  // Optional patch handler so the card can edit hero-row fields directly.
  // When omitted, hero-row controls are hidden.
  onPatch?: (patch: Partial<ManifestItem>) => void;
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
  onWidthChange, onRemoveFromManifest, onExtractFromGroup, onPatch,
}) => {
  const isRole = item.itemType === 'role';
  const rowVariant: ManifestRowVariant = item.rowVariant ?? 'dense';
  const canShowHeroControls = variant === 'solo' && isRole && Boolean(onPatch);

  const updateScriptLabel = (idx: number, patch: Partial<ScriptLabel>) => {
    if (!onPatch) return;
    const list = [...(item.scriptLabels ?? [])];
    list[idx] = { ...list[idx], ...patch };
    onPatch({ scriptLabels: list });
  };
  const removeScriptLabel = (idx: number) => {
    if (!onPatch) return;
    const list = [...(item.scriptLabels ?? [])];
    list.splice(idx, 1);
    onPatch({ scriptLabels: list });
  };
  const addScriptLabel = () => {
    if (!onPatch) return;
    onPatch({ scriptLabels: [...(item.scriptLabels ?? []), { language: 'ta', label: '' }] });
  };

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

      {canShowHeroControls && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6, paddingTop: 6, borderTop: '1px dashed var(--border-subtle)' }} data-no-drag>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', flexShrink: 0 }}>Row</span>
            <select
              value={rowVariant}
              onChange={(e) => onPatch?.({ rowVariant: e.target.value as ManifestRowVariant })}
              data-no-drag
              style={{
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--r-xs)',
                fontSize: 10,
                padding: '2px 4px',
                color: 'var(--text-primary)',
              }}
            >
              <option value="dense">Dense (default)</option>
              <option value="hero">Hero</option>
              <option value="hero-multiscript">Hero + script labels</option>
            </select>
          </div>

          {rowVariant === 'hero-multiscript' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3, paddingLeft: 24 }}>
              {(item.scriptLabels ?? []).map((sl, idx) => (
                <div key={idx} style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                  <select
                    value={sl.language}
                    onChange={(e) => updateScriptLabel(idx, { language: e.target.value })}
                    data-no-drag
                    style={{
                      background: 'var(--bg-canvas)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--r-xs)',
                      fontSize: 10,
                      padding: '2px 4px',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <option value="ta">Tamil</option>
                    <option value="te">Telugu</option>
                    <option value="hi">Hindi</option>
                    <option value="jp">Japanese</option>
                    <option value="kr">Korean</option>
                    <option value="zh">Chinese</option>
                    <option value="ar">Arabic</option>
                  </select>
                  <input
                    type="text"
                    value={sl.label}
                    onChange={(e) => updateScriptLabel(idx, { label: e.target.value })}
                    placeholder="Label"
                    data-no-drag
                    style={{
                      flex: 1,
                      background: 'var(--bg-canvas)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--r-xs)',
                      fontSize: 10,
                      padding: '2px 5px',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    onClick={() => removeScriptLabel(idx)}
                    style={{ ...ghostButtonStyle, fontSize: 9 }}
                    data-no-drag
                    title="Remove"
                  >
                    ✕
                  </button>
                </div>
              ))}
              <button
                onClick={addScriptLabel}
                style={{ ...ghostButtonStyle, alignSelf: 'flex-start', fontSize: 10 }}
                data-no-drag
              >
                + script label
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
