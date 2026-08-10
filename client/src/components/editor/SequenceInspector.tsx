'use client';

import React from 'react';
import { useProjectStore } from '../../store/projectStore';
import { useCreditsStore } from '../../store/creditsStore';
import type { CardTextElement, VideoSequence } from '@shared/types/project.types';
import { CARD_TYPES } from '@shared/types/project.types';
import { Button } from '@/components/ui/button';
import { TypographySettings } from './settings/TypographySettings';
import { isTextBlock } from '@shared/types/credit.types';
import { ScrollManifestEditor } from './manifest';
import { CARD_ANIMATION_OPTIONS } from '@shared/utils/cardAnimation';
import { AIScenePanel } from './ai-scene';

const ANIM_OPTS = CARD_ANIMATION_OPTIONS;

const WEIGHT_OPTS = [100, 200, 300, 400, 500, 600, 700, 800, 900] as const;

const TRANSFORM_OPTS: { value: NonNullable<CardTextElement['textTransform']>; label: string }[] = [
  { value: 'none',       label: 'Aa'  },
  { value: 'uppercase',  label: 'AA'  },
  { value: 'lowercase',  label: 'aa'  },
  { value: 'capitalize', label: 'Aa.' },
];

const ALIGN_OPTS: { value: NonNullable<CardTextElement['textAlign']>; label: string }[] = [
  { value: 'left',   label: '←' },
  { value: 'center', label: '↔' },
  { value: 'right',  label: '→' },
];

const TYPE_LABELS: Record<VideoSequence['type'] | any, string> = {
  'card':         'Card',
  'opening-card': 'Opening Card',
  'name-card':    'Name Card',
  'scroll':       'Credits Roll',
  'end-card':     'End Card',
  'ai-html':      'AI Scene',
};

const sectionStyle: React.CSSProperties = {
  padding: '12px 16px',
  borderBottom: '1px solid var(--border-subtle)',
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '5px 9px',
  fontSize: 12,
  background: 'var(--bg-input)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--r-sm)',
  color: 'var(--text-primary)',
  outline: 'none',
};

function Label({ children }: { children: React.ReactNode }) {
  return (
    <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
      {children}
    </span>
  );
}

function ColorRow({ label, value, fallback = '#ffffff', onChange }: {
  label: string; value?: string; fallback?: string; onChange: (v: string | undefined) => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <Label>{label}</Label>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <input
          type="color" value={value ?? fallback}
          onChange={(e) => onChange(e.target.value)}
          style={{ width: 28, height: 26, border: 'none', background: 'none', cursor: 'pointer', borderRadius: 'var(--r-sm)', flexShrink: 0 }}
        />
        <input
          style={{ ...inputStyle, flex: 1 }} value={value ?? ''}
          placeholder="inherit"
          onChange={(e) => onChange(e.target.value || undefined)}
        />
      </div>
    </div>
  );
}

// ── Card-level inspector ──────────────────────────────────────────────────────

function CardLevelInspector({
  seq,
  patch,
  patchOverride,
}: {
  seq: VideoSequence;
  patch: (p: Partial<VideoSequence>) => void;
  patchOverride: (p: Record<string, unknown>) => void;
}) {
  const ovr = (seq.sequenceOverrides ?? {}) as { backgroundColor?: string; animationType?: string; animationDurationSec?: number };
  const animType = ovr.animationType ?? 'fade';

  return (
    <>
      <div style={sectionStyle}>
        <Label>Label</Label>
        <input
          style={inputStyle} value={seq.label ?? ''}
          placeholder="Optional label..."
          onChange={(e) => patch({ label: e.target.value })}
        />
      </div>

      <div style={sectionStyle}>
        <Label>Duration (seconds)</Label>
        <input
          style={inputStyle} type="number" min={0.5} step={0.5}
          value={seq.durationInSeconds}
          onChange={(e) => { const v = parseFloat(e.target.value); if (v >= 0.5) patch({ durationInSeconds: v }); }}
        />
      </div>

      <div style={sectionStyle}>
        <ColorRow
          label="Background"
          value={ovr.backgroundColor}
          fallback="#000000"
          onChange={(v) => patchOverride({ backgroundColor: v })}
        />
      </div>

      <div style={sectionStyle}>
        <Label>Animation</Label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
          {ANIM_OPTS.map((opt) => {
            const active = animType === opt.value;
            return (
              <button
                key={opt.value}
                onClick={() => patchOverride({ animationType: opt.value })}
                style={{
                  padding: '5px 4px', fontSize: 11, borderRadius: 'var(--r-sm)',
                  border: `1px solid ${active ? 'var(--border-gold)' : 'var(--border-subtle)'}`,
                  background: active ? 'var(--gold-glow)' : 'transparent',
                  color: active ? 'var(--gold-20)' : 'var(--text-muted)',
                  cursor: 'pointer', fontWeight: active ? 600 : 400,
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {animType !== 'none' && (
        <div style={sectionStyle}>
          <Label>Animation Duration (seconds)</Label>
          <input
            style={inputStyle} type="number" min={0} max={2} step={0.1}
            value={ovr.animationDurationSec ?? 0.3}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              patchOverride({ animationDurationSec: Number.isFinite(v) ? Math.max(0, v) : undefined });
            }}
          />
        </div>
      )}

      <div style={{ ...sectionStyle, borderBottom: 'none' }}>
        <span style={{ fontSize: 11, color: 'var(--text-muted)', fontStyle: 'italic' }}>
          Click a text element on the canvas to edit its style.
        </span>
      </div>
    </>
  );
}

// ── Text-element inspector ────────────────────────────────────────────────────

function TextElementInspector({
  el,
  patchEl,
  onDeselect,
  onRemove,
}: {
  el: CardTextElement;
  patchEl: (p: Partial<CardTextElement>) => void;
  onDeselect: () => void;
  onRemove: () => void;
}) {
  const creditsSchema = useCreditsStore((s) => s.schema);
  const allRoles = creditsSchema?.departments.flatMap(d => d.roles.filter(r => !isTextBlock(r)).map(r => ({ id: (r as any)._id || r.id, title: (r as any).title }))) ?? [];

  return (
    <>
      {/* Header */}
      <div style={{ ...sectionStyle, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--gold-20)' }}>Text Element</span>
        <div style={{ display: 'flex', gap: 4 }}>
          <Button variant="ghost" size="sm" onClick={onRemove}
            style={{ fontSize: 11, color: 'var(--text-muted)', padding: '4px 8px' }}>
            Remove
          </Button>
          <Button variant="ghost" size="sm" onClick={onDeselect}
            style={{ fontSize: 11, color: 'var(--text-muted)', padding: '4px 8px' }}>
            Done
          </Button>
        </div>
      </div>

      {/* Role reference */}
      <div style={sectionStyle}>
        <Label>Role Reference</Label>
        <select
          style={{ ...inputStyle, cursor: 'pointer' }}
          value={el.roleId ?? ''}
          onChange={(e) => patchEl({ roleId: e.target.value || undefined, isRoleTitle: e.target.value ? el.isRoleTitle : undefined })}
        >
          <option value="">— Static text —</option>
          {allRoles.map((r) => (
            <option key={r.id} value={r.id}>{r.title || `(${r.id})`}</option>
          ))}
        </select>
        {el.roleId && (
          <div style={{ display: 'flex', gap: 4 }}>
            {[{ v: false, label: 'Entry names' }, { v: true, label: 'Role title' }].map(({ v, label }) => {
              const active = !!el.isRoleTitle === v;
              return (
                <button key={label} onClick={() => patchEl({ isRoleTitle: v })}
                  style={{
                    flex: 1, padding: '4px 6px', fontSize: 10, borderRadius: 'var(--r-sm)',
                    border: `1px solid ${active ? 'var(--border-gold)' : 'var(--border-subtle)'}`,
                    background: active ? 'var(--gold-glow)' : 'transparent',
                    color: active ? 'var(--gold-20)' : 'var(--text-muted)',
                    cursor: 'pointer',
                  }}>{label}</button>
              );
            })}
          </div>
        )}
        {!el.roleId && (
          <>
            <Label>Text</Label>
            <textarea
              style={{ ...inputStyle, resize: 'vertical', minHeight: 48 }}
              value={el.text}
              onChange={(e) => patchEl({ text: e.target.value })}
            />
          </>
        )}
      </div>

      {/* Position */}
      <div style={sectionStyle}>
        <Label>Position</Label>
        <div style={{ display: 'flex', gap: 6 }}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Label>X</Label>
            <input style={inputStyle} type="number" step={1} value={Math.round(el.x)}
              onChange={(e) => { const v = parseFloat(e.target.value); if (!isNaN(v)) patchEl({ x: v }); }} />
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Label>Y</Label>
            <input style={inputStyle} type="number" step={1} value={Math.round(el.y)}
              onChange={(e) => { const v = parseFloat(e.target.value); if (!isNaN(v)) patchEl({ y: v }); }} />
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Label>Wrap width (px, optional)</Label>
          <input style={inputStyle} type="number" step={10} value={el.width ?? ''}
            placeholder="none (no wrap)"
            onChange={(e) => { const v = parseFloat(e.target.value); patchEl({ width: isNaN(v) ? undefined : v }); }} />
        </div>
      </div>

      {/* Color */}
      <div style={sectionStyle}>
        <TypographySettings
          defaultValues={(el as any)}
          onStyleChange={(patch) => { patchEl(patch) }}
        />
      </div>
    </>
  );
}


// ── SequenceInspector ─────────────────────────────────────────────────────────

export function SequenceInspector() {
  const {
    project, activeVideoId,
    selectedSequenceId, setSelectedSequenceId,
    selectedCardElementId, setSelectedCardElementId,
    updateSequence, removeSequence,
    updateCardTextElement, removeCardTextElement,
    updateSequenceManifest,
  } = useProjectStore();

  if (!selectedSequenceId) return null;

  const activeVideo = project?.videos?.find((v) => (v._id || v.id) === activeVideoId);
  const seq = activeVideo?.sequences?.find((s) => s.id === selectedSequenceId);
  if (!seq) return null;

  const isCard    = CARD_TYPES.includes(seq.type as any);
  const isAIScene = seq.type === 'ai-html';

  function patch(p: Partial<VideoSequence>) {
    updateSequence(selectedSequenceId!, p);
  }

  function patchOverride(p: Record<string, unknown>) {
    patch({ sequenceOverrides: { ...(seq!.sequenceOverrides ?? {}), ...p } });
  }

  const ovr = (seq.sequenceOverrides ?? {}) as { textElements?: CardTextElement[] };
  const activeTextEl = selectedCardElementId
    ? ovr.textElements?.find((e) => e.id === selectedCardElementId) ?? null
    : null;

  return (
    <div style={{ borderTop: '2px solid var(--gold-40)' }}>
      {/* Header */}
      <div style={{ ...sectionStyle, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--gold-20)' }}>
            {TYPE_LABELS[seq.type]}
          </span>
          <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>Sequence Settings</span>
        </div>
        {!activeTextEl && (
          <Button
            variant="ghost" size="sm"
            onClick={() => { removeSequence(selectedSequenceId!); setSelectedSequenceId(null); }}
            style={{ fontSize: 11, color: 'var(--text-muted)', padding: '4px 8px' }}
          >
            Remove
          </Button>
        )}
      </div>

      {isAIScene ? (
        <AIScenePanel
          target={{ kind: 'sequence', id: seq.id, htmlConfig: seq.htmlConfig }}
          projectId={String(project?._id ?? project?.id ?? '')}
          videoId={String(activeVideoId ?? '')}
        />
      ) : isCard && activeTextEl ? (
        <TextElementInspector
          el={activeTextEl}
          patchEl={(p) => updateCardTextElement(seq.id, activeTextEl.id, p)}
          onDeselect={() => setSelectedCardElementId(null)}
          onRemove={() => { removeCardTextElement(seq.id, activeTextEl.id); setSelectedCardElementId(null); }}
        />
      ) : isCard ? (
        <CardLevelInspector seq={seq} patch={patch} patchOverride={patchOverride} />
      ) : (
        /* Scroll / split-screen — label, duration, + manifest editor */
        <>
          <div style={sectionStyle}>
            <Label>Label</Label>
            <input
              style={inputStyle} value={seq.label ?? ''}
              placeholder="Optional label..."
              onChange={(e) => patch({ label: e.target.value })}
            />
          </div>
          <div style={sectionStyle}>
            <Label>Duration (seconds)</Label>
            <input
              style={inputStyle} type="number" min={0.5} step={0.5}
              value={seq.durationInSeconds}
              onChange={(e) => { const v = parseFloat(e.target.value); if (v >= 0.5) patch({ durationInSeconds: v }); }}
            />
          </div>
          <ScrollManifestEditor seq={seq} />
        </>
      )}

      {/* Deselect sequence */}
      {!activeTextEl && (
        <div style={{ padding: '12px 16px' }}>
          <button
            onClick={() => setSelectedSequenceId(null)}
            style={{
              width: '100%', padding: '7px 0', fontSize: 11,
              border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)',
              background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer',
            }}
          >
            Done
          </button>
        </div>
      )}
    </div>
  );
}
