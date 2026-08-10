'use client';

import React from 'react';
import { useProjectStore } from '../../store/projectStore';
import type { FreeElement, FontConfig } from '@shared/types/project.types';
import { Button } from '@/components/ui/button';
import { TypographySettings } from './settings/TypographySettings';
import { AIScenePanel } from './ai-scene';

const ANIM_TYPE_OPTS = [
  { value: 'none',    label: 'None'    },
  { value: 'rotate',  label: 'Rotate'  },
  { value: 'pulse',   label: 'Pulse'   },
  { value: 'fade-in', label: 'Fade In' },
] as const;

const BLEND_MODE_OPTS = [
  { value: 'normal',     label: 'Normal'     },
  { value: 'multiply',   label: 'Multiply'   },
  { value: 'overlay',    label: 'Overlay'    },
  { value: 'soft-light', label: 'Soft Light' },
  { value: 'screen',     label: 'Screen'     },
] as const;

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
      {children}
    </span>
  );
}

function ToggleGroup<T extends string>({
  options, value, onChange,
}: {
  options: readonly { value: T; label: string }[];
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

export function FreeElementInspector({ currentScrollY }: { currentScrollY?: number }) {
  const { project, activeVideoId, selectedFreeElementId, setSelectedFreeElement, updateFreeElement, removeFreeElement } = useProjectStore();

  if (!selectedFreeElementId) return null;

  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);
  const el = activeVideo?.freeElements?.find(e => e.id === selectedFreeElementId);

  if (!el) return null;

  function patch(p: Partial<FreeElement>) {
    updateFreeElement(selectedFreeElementId!, p);
  }

  function handleRemove() {
    removeFreeElement(selectedFreeElementId!);
    setSelectedFreeElement(null);
  }

  const hasAnimation = el.type === 'animation' && (el.animationType ?? 'none') !== 'none';
  const sectionStyle: React.CSSProperties = {
    padding: '14px 16px',
    borderBottom: '1px solid var(--border-subtle)',
    display: 'flex', flexDirection: 'column', gap: 10,
  };

  if (el.type === 'ai-html') {
    return (
      <div style={{ borderTop: '2px solid var(--gold-40)' }}>
        <div style={{ ...sectionStyle, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 14, color: 'rgba(192,132,252,0.95)' }}>AI</span>
            <p className="section-label" style={{ margin: 0 }}>AI Scene Overlay</p>
          </div>
          <Button size="xs" variant="ghost" className="text-[10px]" onClick={handleRemove}>Remove</Button>
        </div>
        <AIScenePanel
          target={{ kind: 'overlay', id: el.id, htmlConfig: el.htmlConfig }}
          projectId={String(project?._id ?? project?.id ?? '')}
          videoId={String(activeVideoId ?? '')}
        />
      </div>
    );
  }

  // Backdrop / Border — fullscreen decorative layers. No size/position controls;
  // always fullscreen fixed. Border has an extra `inset` field.
  if (el.type === 'backdrop' || el.type === 'border') {
    const isBackdrop = el.type === 'backdrop';
    return (
      <div style={{ borderTop: '2px solid var(--gold-40)' }}>
        {/* Header */}
        <div style={{ ...sectionStyle, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 14, color: 'var(--gold-30)' }}>{isBackdrop ? '▨' : '▢'}</span>
            <p className="section-label" style={{ margin: 0 }}>{isBackdrop ? 'Backdrop' : 'Border'} Layer</p>
          </div>
          <Button size="xs" variant="ghost" className="text-[10px]" onClick={handleRemove}>Remove</Button>
        </div>

        <div style={sectionStyle}>
          {/* URL */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <FieldLabel>Image URL</FieldLabel>
            <input
              type="text"
              value={el.url ?? ''}
              onChange={(e) => patch({ url: e.target.value })}
              placeholder="https://…"
              style={{
                width: '100%', padding: '5px 8px', borderRadius: 'var(--r-sm)',
                border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)',
                color: 'var(--text-primary)', fontSize: 12,
              }}
            />
          </div>

          {/* Blend mode */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <FieldLabel>Blend Mode</FieldLabel>
            <ToggleGroup
              options={BLEND_MODE_OPTS}
              value={(el.blendMode ?? 'normal') as any}
              onChange={(v) => patch({ blendMode: v as any })}
            />
          </div>

          {/* Opacity */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <FieldLabel>Opacity</FieldLabel>
              <span style={{ fontSize: 10, color: 'var(--gold-20)' }}>{((el.opacity ?? 1) * 100).toFixed(0)}%</span>
            </div>
            <input type="range" min={0} max={100} value={Math.round((el.opacity ?? 1) * 100)}
              onChange={(e) => patch({ opacity: parseInt(e.target.value) / 100 })}
              style={{ marginTop: 4, width: '100%', accentColor: 'var(--gold-30)', height: 4 }}
            />
          </div>

          {/* Border-only: inset */}
          {!isBackdrop && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <FieldLabel>Inset (px)</FieldLabel>
              <input
                type="number"
                value={el.inset ?? 0}
                min={0}
                max={200}
                step={4}
                onChange={(e) => patch({ inset: parseInt(e.target.value) || 0 })}
                style={{
                  width: '100%', padding: '5px 8px', borderRadius: 'var(--r-sm)',
                  border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)',
                  color: 'var(--text-primary)', fontSize: 12,
                }}
              />
              <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                Shrinks the border inward from the canvas edges.
              </span>
            </div>
          )}

          {/* Object fit — mostly for backdrop */}
          {isBackdrop && (
            <div>
              <FieldLabel>Object Fit</FieldLabel>
              <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                {(['cover', 'contain', 'fill'] as const).map((fit) => (
                  <button key={fit} onClick={() => patch({ objectFit: fit })}
                    style={{
                      flex: 1, padding: '5px 4px', fontSize: 11, borderRadius: 'var(--r-sm)',
                      border: `1px solid ${(el.objectFit ?? 'cover') === fit ? 'var(--border-gold)' : 'var(--border-subtle)'}`,
                      background: (el.objectFit ?? 'cover') === fit ? 'var(--gold-glow)' : 'transparent',
                      color: (el.objectFit ?? 'cover') === fit ? 'var(--gold-20)' : 'var(--text-muted)',
                      cursor: 'pointer',
                    }}>{fit}</button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Timeline timing */}
        <div style={{ ...sectionStyle, borderBottom: 'none' }}>
          <FieldLabel>Timeline</FieldLabel>
          <div style={{ display: 'flex', justifyContent: 'space-between', width: "100%"}}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, width: "49%" }}>
              <FieldLabel>Start (s)</FieldLabel>
              <input type="number" value={el.startTime ?? 0} min={0} step={0.5}
                onChange={e => patch({ startTime: parseFloat(e.target.value) || 0 })}
                style={{ padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, width: "49%" }}>
              <FieldLabel>Duration (s)</FieldLabel>
              <input type="number" value={el.durationInSeconds ?? ''} min={0.5} step={0.5} placeholder="full"
                onChange={e => patch({ durationInSeconds: e.target.value ? parseFloat(e.target.value) : undefined })}
                style={{ padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ borderTop: '2px solid var(--gold-40)' }}>
      {/* Header */}
      <div style={{ ...sectionStyle, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 14, color: 'var(--gold-30)' }}>
            {el.type === 'animation' ? '✦' : el.type === 'text' ? 'T' : '⬜'}
          </span>
          <p className="section-label" style={{ margin: 0 }}>
            {el.type === 'image' ? 'Image' : el.type === 'text' ? 'Text' : 'Animation'} Element
          </p>
        </div>
        <Button size="xs" variant="ghost" className="text-[10px]" onClick={handleRemove}>
          Remove
        </Button>
      </div>

      <div style={sectionStyle}>
        {/* URL */}
        {/* <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <FieldLabel>URL</FieldLabel>
          <input
            type="text"
            value={el.url}
            onChange={e => patch({ url: e.target.value })}
            placeholder="https://…"
            style={{
              width: '100%', padding: '5px 8px', borderRadius: 'var(--r-sm)',
              border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)',
              color: 'var(--text-primary)', fontSize: 12,
            }}
          />
        </div> */}

        {/* Animation controls */}
        {el.type === 'animation' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <FieldLabel>Animation</FieldLabel>
            <ToggleGroup
              options={ANIM_TYPE_OPTS}
              value={el.animationType ?? 'none'}
              onChange={v => patch({ animationType: v })}
            />
            {hasAnimation && (
              <div style={{ display: 'flex', justifyContent: 'space-between', width: "100%"}}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, width: "49%" }}>
                  <FieldLabel>Speed</FieldLabel>
                  <input type="number" value={el.speed ?? 45} min={0} step={5}
                    onChange={e => patch({ speed: parseFloat(e.target.value) || 0 })}
                    style={{ padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}
                  />
                </div>
                {/* <div style={{ display: 'flex', flexDirection: 'column', gap: 4, width: "49%" }}>
                  <FieldLabel>Iter.</FieldLabel>
                  <select value={el.iteration ?? 'infinite'} onChange={e => patch({ iteration: e.target.value })}
                    style={{ padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}>
                    <option value="infinite">∞</option>
                    <option value="1">1×</option>
                    <option value="2">2×</option>
                    <option value="3">3×</option>
                    <option value="5">5×</option>
                  </select>
                </div> */}
              </div>
            )}
          </div>
        )}

        {/* Size */}
        <div style={{ display: 'flex', justifyContent: 'space-between', width: "100%"}}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, width: "49%" }}>
            <FieldLabel>Width</FieldLabel>
            <input type="number" value={el.width ?? ''} min={1} placeholder="auto"
              onChange={e => patch({ width: e.target.value ? parseInt(e.target.value) : undefined })}
              style={{ padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, width: "49%" }}>
            <FieldLabel>Height</FieldLabel>
            <input type="number" value={el.height ?? ''} min={1} placeholder="auto"
              onChange={e => patch({ height: e.target.value ? parseInt(e.target.value) : undefined })}
              style={{ padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}
            />
          </div>
        </div>

        {/* Position */}
        <div style={{ display: 'flex', justifyContent: 'space-between', width: "100%"}}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, width: "49%" }}>
            <FieldLabel>X (px)</FieldLabel>
            <input type="number" value={el.x} step={10}
              onChange={e => patch({ x: parseFloat(e.target.value) || 0 })}
              style={{ padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, width: "49%" }}>
            <FieldLabel>Y (px)</FieldLabel>
            <input type="number" value={el.y} step={10}
              onChange={e => patch({ y: parseFloat(e.target.value) || 0 })}
              style={{ padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}
            />
          </div>
        </div>
      </div>

      {/* Timeline timing */}
      <div style={sectionStyle}>
        <FieldLabel>Timeline</FieldLabel>
        <div style={{ display: 'flex', justifyContent: 'space-between', width: "100%"}}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, width: "49%" }}>
            <FieldLabel>Start (s)</FieldLabel>
            <input type="number" value={el.startTime ?? 0} min={0} step={0.5}
              onChange={e => patch({ startTime: parseFloat(e.target.value) || 0 })}
              style={{ padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, width: "49%" }}>
            <FieldLabel>Duration (s)</FieldLabel>
            <input type="number" value={el.durationInSeconds ?? ''} min={0.5} step={0.5} placeholder="full"
              onChange={e => patch({ durationInSeconds: e.target.value ? parseFloat(e.target.value) : undefined })}
              style={{ padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}
            />
          </div>
        </div>
      </div>

      {/* Image styles — image elements only */}
      {el.type === 'image' && (
        <div style={sectionStyle}>
          <FieldLabel>Image Style</FieldLabel>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div>
              <FieldLabel>Object Fit</FieldLabel>
              <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                {(['contain', 'cover', 'fill'] as const).map((fit) => (
                  <button key={fit} onClick={() => patch({ objectFit: fit })}
                    style={{
                      flex: 1, padding: '5px 4px', fontSize: 11, borderRadius: 'var(--r-sm)',
                      border: `1px solid ${(el.objectFit ?? 'contain') === fit ? 'var(--border-gold)' : 'var(--border-subtle)'}`,
                      background: (el.objectFit ?? 'contain') === fit ? 'var(--gold-glow)' : 'transparent',
                      color: (el.objectFit ?? 'contain') === fit ? 'var(--gold-20)' : 'var(--text-muted)',
                      cursor: 'pointer',
                    }}>{fit}</button>
                ))}
              </div>
            </div>
            <div>
              <FieldLabel>Border Radius (px)</FieldLabel>
              <input type="number" value={el.borderRadius ?? 0} min={0} max={500} step={4}
                onChange={(e) => patch({ borderRadius: parseInt(e.target.value) || 0 })}
                style={{ marginTop: 4, width: '100%', padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}
              />
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <FieldLabel>Opacity</FieldLabel>
                <span style={{ fontSize: 10, color: 'var(--gold-20)' }}>{((el.opacity ?? 1) * 100).toFixed(0)}%</span>
              </div>
              <input type="range" min={0} max={100} value={Math.round((el.opacity ?? 1) * 100)}
                onChange={(e) => patch({ opacity: parseInt(e.target.value) / 100 })}
                style={{ marginTop: 4, width: '100%', accentColor: 'var(--gold-30)', height: 4 }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Typography — text elements only */}
      {el.type === 'text' && (
        <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-subtle)' }}>
          <TypographySettings
            title="Typography"
            style={el.fontConfig as any}
            onStyleChange={(p) => patch({ fontConfig: { ...(el.fontConfig ?? {}), ...p } as FontConfig })}
            textValue={el.text ?? 'Text'}
            onTextChange={(v) => patch({ text: v })}
            textLabel="Text"
          />
        </div>
      )}

      {/* Fixed placement — always at the bottom */}
      <div style={{ ...sectionStyle, borderBottom: 'none' }}>
        <FieldLabel>Placement</FieldLabel>
        <div style={{ display: 'flex', gap: 4 }}>
          {([{ value: false, label: 'Relative' }, { value: true, label: 'Fixed' }] as const).map(opt => (
            <button
              key={String(opt.value)}
              onClick={() => {
                if ((el.fixed ?? false) === opt.value) return;
                if (opt.value === true) {
                  // Relative → Fixed: convert y from scroll-space to canvas-space
                  const newY = currentScrollY !== undefined ? Math.max(0, Math.round(el.y - currentScrollY)) : el.y;
                  patch({ fixed: true, y: newY });
                } else {
                  // Fixed → Relative: convert y from canvas-space to scroll-space
                  const newY = currentScrollY !== undefined ? Math.round(el.y + currentScrollY) : el.y;
                  patch({ fixed: false, y: newY });
                }
              }}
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
  );
}
