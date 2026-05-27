'use client';

import React, { useState } from 'react';
import { useProjectStore } from '../../store/projectStore';
import type { FreeElement } from '@shared/types/project.types';
import { Button } from '@/components/ui/button';

function uid() { return Math.random().toString(36).slice(2, 10); }

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
      {children}
    </span>
  );
}

function TextInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <input
      type="text"
      value={value}
      placeholder={placeholder}
      onChange={e => onChange(e.target.value)}
      style={{
        width: '100%', padding: '5px 8px', borderRadius: 'var(--r-sm)',
        border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)',
        color: 'var(--text-primary)', fontSize: 12,
      }}
    />
  );
}

const TYPE_OPTS: { value: FreeElement['type']; label: string }[] = [
  { value: 'image',     label: 'Image'     },
  { value: 'animation', label: 'Animation' },
  { value: 'text',      label: 'Text'      },
];

const PLACEMENT_OPTS = [
  { value: false, label: 'Relative' },
  { value: true,  label: 'Fixed'    },
] as const;

const ANIM_TYPE_OPTS = [
  { value: 'none',    label: 'None'    },
  { value: 'rotate',  label: 'Rotate'  },
  { value: 'pulse',   label: 'Pulse'   },
  { value: 'fade-in', label: 'Fade In' },
];

function ToggleGroup<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div style={{ display: 'flex', gap: 4 }}>
      {options.map(opt => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          style={{
            flex: 1, padding: '5px 4px', fontSize: 11, borderRadius: 'var(--r-sm)',
            border: `1px solid ${value === opt.value ? 'var(--border-gold)' : 'var(--border-subtle)'}`,
            background: value === opt.value ? 'var(--gold-glow)' : 'transparent',
            color: value === opt.value ? 'var(--gold-20)' : 'var(--text-muted)',
            cursor: 'pointer', fontWeight: value === opt.value ? 600 : 400,
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function FreeElementRow({ el, onRemove, onUpdate }: {
  el: FreeElement;
  onRemove: () => void;
  onUpdate: (patch: Partial<FreeElement>) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const urlStr = el.url ?? el.text ?? '';
  const shortUrl = urlStr.length > 32 ? '…' + urlStr.slice(-30) : urlStr;

  return (
    <div style={{ border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', overflow: 'hidden' }}>
      {/* Row header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', background: 'var(--bg-elevated)', cursor: 'pointer' }}
        onClick={() => setExpanded(v => !v)}>
        <span style={{ fontSize: 10, color: 'var(--gold-20)', fontWeight: 600, textTransform: 'uppercase' }}>
          {el.type === 'animation' ? '✦' : el.type === 'text' ? 'T' : '⬜'}
        </span>
        <span style={{ flex: 1, fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {shortUrl}
        </span>
        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{expanded ? '▲' : '▼'}</span>
        <button
          onClick={e => { e.stopPropagation(); onRemove(); }}
          style={{ padding: '2px 6px', fontSize: 10, borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer' }}
        >
          ✕
        </button>
      </div>

      {/* Expanded controls */}
      {expanded && (
        <div style={{ padding: '10px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* URL */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <FieldLabel>URL</FieldLabel>
            <TextInput value={el.url ?? ''} onChange={v => onUpdate({ url: v })} placeholder="https://…" />
          </div>

          {/* Type */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <FieldLabel>Type</FieldLabel>
            <ToggleGroup options={TYPE_OPTS} value={el.type} onChange={v => onUpdate({ type: v })} />
          </div>

          {/* Animation subfields */}
          {el.type === 'animation' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <FieldLabel>Animation</FieldLabel>
              <ToggleGroup
                options={ANIM_TYPE_OPTS as { value: NonNullable<FreeElement['animationType']>; label: string }[]}
                value={el.animationType ?? 'none'}
                onChange={v => onUpdate({ animationType: v })}
              />
              {(el.animationType ?? 'none') !== 'none' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <FieldLabel>Speed</FieldLabel>
                    <input type="number" value={el.speed ?? 45} min={0} step={5}
                      onChange={e => onUpdate({ speed: parseFloat(e.target.value) || 0 })}
                      style={{ padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <FieldLabel>Iter.</FieldLabel>
                    <select value={el.iteration ?? 'infinite'} onChange={e => onUpdate({ iteration: e.target.value })}
                      style={{ padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}>
                      <option value="infinite">∞</option>
                      <option value="1">1×</option>
                      <option value="2">2×</option>
                      <option value="3">3×</option>
                      <option value="5">5×</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Size */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <FieldLabel>Width</FieldLabel>
              <input type="number" value={el.width ?? ''} min={1} placeholder="auto"
                onChange={e => onUpdate({ width: e.target.value ? parseInt(e.target.value) : undefined })}
                style={{ padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <FieldLabel>Height</FieldLabel>
              <input type="number" value={el.height ?? ''} min={1} placeholder="auto"
                onChange={e => onUpdate({ height: e.target.value ? parseInt(e.target.value) : undefined })}
                style={{ padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}
              />
            </div>
          </div>

          {/* Position */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <FieldLabel>X (px)</FieldLabel>
              <input type="number" value={el.x} step={10}
                onChange={e => onUpdate({ x: parseFloat(e.target.value) || 0 })}
                style={{ padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <FieldLabel>Y (px)</FieldLabel>
              <input type="number" value={el.y} step={10}
                onChange={e => onUpdate({ y: parseFloat(e.target.value) || 0 })}
                style={{ padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}
              />
            </div>
          </div>

          {/* Placement — always at the bottom */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <FieldLabel>Placement</FieldLabel>
            <div style={{ display: 'flex', gap: 4 }}>
              {PLACEMENT_OPTS.map(opt => (
                <button
                  key={String(opt.value)}
                  onClick={() => onUpdate({ fixed: opt.value })}
                  style={{
                    flex: 1, padding: '5px 4px', fontSize: 11, borderRadius: 'var(--r-sm)',
                    border: `1px solid ${(el.fixed ?? false) === opt.value ? 'var(--border-gold)' : 'var(--border-subtle)'}`,
                    background: (el.fixed ?? false) === opt.value ? 'var(--gold-glow)' : 'transparent',
                    color: (el.fixed ?? false) === opt.value ? 'var(--gold-20)' : 'var(--text-muted)',
                    cursor: 'pointer', fontWeight: (el.fixed ?? false) === opt.value ? 600 : 400,
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.4 }}>
              {el.fixed ? 'Pinned to canvas — stays still while credits scroll.' : 'Scrolls with the credits at this position.'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export function FreeElementsPanel() {
  const { project, activeVideoId, addFreeElement, updateFreeElement, removeFreeElement } = useProjectStore();
  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);
  const freeElements = activeVideo?.freeElements ?? [];

  const [newUrl, setNewUrl] = useState('');
  const [newType, setNewType] = useState<FreeElement['type']>('image');

  function handleAdd() {
    const url = newUrl.trim();
    if (!url) return;
    const el: FreeElement = {
      id: uid(),
      type: newType,
      url,
      x: 760,
      y: 100,
      ...(newType === 'animation' ? { animationType: 'none' as const, speed: 45, iteration: 'infinite' } : {}),
    };
    addFreeElement(el);
    setNewUrl('');
  }

  const sectionStyle: React.CSSProperties = {
    padding: '14px 16px',
    borderBottom: '1px solid var(--border-subtle)',
    display: 'flex', flexDirection: 'column', gap: 10,
  };

  return (
    <div>
      {/* Add new */}
      <div style={sectionStyle}>
        <p className="section-label">Free Elements</p>
        <p style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5 }}>
          Images or animations placed freely in the scroll flow, independent of any credit entry.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <FieldLabel>Type</FieldLabel>
          <ToggleGroup options={TYPE_OPTS} value={newType} onChange={setNewType} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <FieldLabel>Asset URL</FieldLabel>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              type="text"
              value={newUrl}
              onChange={e => setNewUrl(e.target.value)}
              placeholder="https://…/asset.png"
              onKeyDown={e => { if (e.key === 'Enter') handleAdd(); }}
              style={{
                flex: 1, padding: '5px 8px', borderRadius: 'var(--r-sm)',
                border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)',
                color: 'var(--text-primary)', fontSize: 12,
              }}
            />
            <Button size="sm" variant="gold" style={{ fontSize: 10, flexShrink: 0 }} onClick={handleAdd}>
              Add
            </Button>
          </div>
        </div>
      </div>

      {/* Element list */}
      {freeElements.length > 0 && (
        <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {freeElements.map(el => (
            <FreeElementRow
              key={el.id}
              el={el}
              onRemove={() => removeFreeElement(el.id)}
              onUpdate={patch => updateFreeElement(el.id, patch)}
            />
          ))}
        </div>
      )}

      {freeElements.length === 0 && (
        <div style={{ padding: '12px 16px' }}>
          <p style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center' }}>No free elements yet.</p>
        </div>
      )}
    </div>
  );
}
