'use client';

import React, { useMemo } from 'react';
import { useCreditsStore } from '../../store/creditsStore';
import { useProjectStore } from '../../store/projectStore';
import type { AnimationAsset, ElementOverride } from '@shared/types/project.types';
import type { VideoDeliverable } from '@shared/types/project.types';
import { Button } from '@/components/ui/button';

const ANIM_TYPE_OPTS: { value: AnimationAsset['animationType']; label: string }[] = [
  { value: 'rotate',  label: 'Rotate'  },
  { value: 'pulse',   label: 'Pulse'   },
  { value: 'fade-in', label: 'Fade In' },
];

const POSITION_OPTS: { value: AnimationAsset['position']; label: string }[] = [
  { value: 'left',   label: '← L'   },
  { value: 'right',  label: 'R →'   },
  { value: 'top',    label: '↑ Top' },
  { value: 'bottom', label: '↓ Bot' },
];

const ITERATION_OPTS = [
  { value: 'infinite', label: '∞' },
  { value: '1',  label: '1×'  },
  { value: '2',  label: '2×'  },
  { value: '3',  label: '3×'  },
  { value: '5',  label: '5×'  },
  { value: '10', label: '10×' },
];

function speedLabel(type: AnimationAsset['animationType']): string {
  if (type === 'rotate')  return 'Speed (deg/s)';
  if (type === 'pulse')   return 'Period (s)';
  return 'Duration (s)';
}

function speedMax(type: AnimationAsset['animationType']): number {
  if (type === 'rotate') return 720;
  return 10;
}

function speedStep(type: AnimationAsset['animationType']): number {
  return type === 'rotate' ? 15 : 0.1;
}

function typeToOverrideKey(type: 'dept' | 'role' | 'entry'): 'department' | 'role' | 'entry' {
  return type === 'dept' ? 'department' : type;
}

export function AnimationAssetPanel() {
  const selectedItem = useCreditsStore(s => s.selectedItem);
  const { project, activeVideoId, setAnimationAsset, clearAnimationAsset } = useProjectStore();

  const activeVideo = useMemo(
    () => project?.videos.find(v => (v._id || v.id) === activeVideoId),
    [project, activeVideoId],
  );

  const currentAsset: AnimationAsset | undefined = useMemo(() => {
    if (!selectedItem || !activeVideo) return undefined;
    const arrayName = `${typeToOverrideKey(selectedItem.type)}Overrides` as keyof VideoDeliverable;
    const arr = activeVideo[arrayName] as ElementOverride[] | undefined;
    return arr?.find(o => o.targetId === selectedItem.id)?.animationAsset;
  }, [selectedItem, activeVideo]);

  if (!selectedItem) return null;

  const overrideType = typeToOverrideKey(selectedItem.type);
  const targetId     = selectedItem.id;

  function patch(p: Partial<AnimationAsset>) {
    setAnimationAsset(overrideType, targetId, p);
  }

  const cardStyle: React.CSSProperties = {
    background: 'var(--bg-elevated)',
    borderRadius: 'var(--r-md)',
    padding: 14,
    border: '1px solid var(--border-gold)',
  };

  const fieldLabelStyle: React.CSSProperties = {
    fontSize: 12,
    color: 'var(--text-secondary)',
    marginBottom: 6,
    fontWeight: 400,
  };

  if (!currentAsset) {
    return (
      <div style={{ marginBottom: 20 }}>
        <p className="section-label" style={{ marginBottom: 12 }}>Animation Asset</p>
        <div style={cardStyle}>
          <p style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: 12 }}>
            No animation asset attached to this element.
          </p>
          <p style={fieldLabelStyle}>Asset URL</p>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              id="new-asset-url"
              type="text"
              placeholder="https://…/asset.png"
              style={{
                flex: 1, padding: '5px 8px', borderRadius: 'var(--r-sm)',
                border: '1px solid var(--border-subtle)', background: 'var(--bg-canvas)',
                color: 'var(--text-primary)', fontSize: 12,
              }}
            />
            <Button size="sm" variant="gold" style={{ fontSize: 10, flexShrink: 0 }}
              onClick={() => {
                const url = (document.getElementById('new-asset-url') as HTMLInputElement)?.value?.trim();
                if (url) patch({ assetUrl: url, animationType: 'rotate', speed: 45, iteration: 'infinite', position: 'left', x: 0, y: 0 });
              }}
            >
              Add
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ marginBottom: 20 }}>
      <p className="section-label" style={{ marginBottom: 12 }}>Animation Asset</p>
      <div style={cardStyle}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <span style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Asset attached</span>
          <Button onClick={() => clearAnimationAsset(overrideType, targetId)} variant="ghost" size="xs" className="text-[10px]">
            Remove
          </Button>
        </div>

        {/* URL */}
        <div style={{ marginBottom: 12 }}>
          <p style={fieldLabelStyle}>Asset URL</p>
          <input
            type="text"
            value={currentAsset.assetUrl}
            onChange={e => patch({ assetUrl: e.target.value })}
            placeholder="https://…/asset.png"
            style={{
              width: '100%', padding: '5px 8px', borderRadius: 'var(--r-sm)',
              border: '1px solid var(--border-subtle)', background: 'var(--bg-canvas)',
              color: 'var(--text-primary)', fontSize: 11,
            }}
          />
        </div>

        <div className="style-divider" />

        {/* Animation Type */}
        <div style={{ marginBottom: 12 }}>
          <p style={fieldLabelStyle}>Animation Type</p>
          <div style={{ display: 'flex', gap: 4 }}>
            {ANIM_TYPE_OPTS.map(opt => (
              <Button key={opt.value} size="sm" style={{ flex: 1, fontSize: 10, padding: '0 4px' }}
                variant={currentAsset.animationType === opt.value ? 'gold' : 'secondary'}
                onClick={() => patch({ animationType: opt.value })}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Speed */}
        <div style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{speedLabel(currentAsset.animationType)}</span>
            <span style={{ fontSize: 11, color: 'var(--gold-20)', fontWeight: 600 }}>{currentAsset.speed}</span>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <input type="range" min={0} max={speedMax(currentAsset.animationType)} value={currentAsset.speed}
              step={speedStep(currentAsset.animationType)}
              onChange={e => patch({ speed: parseFloat(e.target.value) || 0 })}
              style={{ flex: 1, accentColor: 'var(--gold-30)', height: 4 }}
            />
            <input type="text" inputMode="numeric" value={currentAsset.speed}
              onChange={e => patch({ speed: parseFloat(e.target.value) || 0 })}
              style={{ width: 45, background: 'transparent', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-xs)', fontSize: 11, padding: '2px 4px', color: 'var(--text-primary)' }}
            />
          </div>
        </div>

        {/* Iterations */}
        <div style={{ marginBottom: 12 }}>
          <p style={fieldLabelStyle}>Iterations</p>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {ITERATION_OPTS.map(opt => (
              <Button key={opt.value} size="sm" style={{ flex: '1 1 28px', fontSize: 10, padding: '0 4px' }}
                variant={currentAsset.iteration === opt.value ? 'gold' : 'secondary'}
                onClick={() => patch({ iteration: opt.value })}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="style-divider" />

        {/* Inline Position */}
        <div style={{ marginBottom: 12 }}>
          <p style={fieldLabelStyle}>Inline Position</p>
          <div style={{ display: 'flex', gap: 4 }}>
            {POSITION_OPTS.map(opt => (
              <Button key={opt.value} size="sm" style={{ flex: 1, fontSize: 10, padding: '0 4px' }}
                variant={currentAsset.position === opt.value ? 'gold' : 'secondary'}
                onClick={() => patch({ position: opt.value })}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="style-divider" />

        {/* Size */}
        <div style={{ marginBottom: 12 }}>
          <p style={fieldLabelStyle}>Size (px)</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div>
              <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>Width</p>
              <input type="number" value={currentAsset.width ?? ''} min={1} placeholder="auto"
                onChange={e => patch({ width: e.target.value ? parseInt(e.target.value) : undefined })}
                style={{ width: '100%', padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-canvas)', color: 'var(--text-primary)', fontSize: 12 }}
              />
            </div>
            <div>
              <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>Height</p>
              <input type="number" value={currentAsset.height ?? ''} min={1} placeholder="auto"
                onChange={e => patch({ height: e.target.value ? parseInt(e.target.value) : undefined })}
                style={{ width: '100%', padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-canvas)', color: 'var(--text-primary)', fontSize: 12 }}
              />
            </div>
          </div>
        </div>

        <div className="style-divider" />

        {/* Position Offset */}
        <div>
          <p style={fieldLabelStyle}>Position Offset (px)</p>
          <p style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 8, lineHeight: 1.4 }}>
            Offset from inline position. Enter values manually — dragging is disabled for element assets.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
            <div>
              <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>X (px)</p>
              <input type="number" value={currentAsset.x ?? 0} step={10}
                onChange={e => patch({ x: parseFloat(e.target.value) || 0 })}
                style={{ width: '100%', padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-canvas)', color: 'var(--text-primary)', fontSize: 12 }}
              />
            </div>
            <div>
              <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>Y (px)</p>
              <input type="number" value={currentAsset.y ?? 0} step={10}
                onChange={e => patch({ y: parseFloat(e.target.value) || 0 })}
                style={{ width: '100%', padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-canvas)', color: 'var(--text-primary)', fontSize: 12 }}
              />
            </div>
          </div>
          {(currentAsset.x || currentAsset.y) ? (
            <Button size="sm" variant="ghost" className="text-[10px]" onClick={() => patch({ x: 0, y: 0 })}>
              Reset to inline
            </Button>
          ) : null}
        </div>

      </div>
    </div>
  );
}
