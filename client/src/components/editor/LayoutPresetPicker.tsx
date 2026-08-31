'use client';

import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useProjectStore } from '../../store/projectStore';
import { LAYOUT_PRESETS, LAYOUT_PRESET_ORDER } from '@shared/layout-presets/registry';
import type { LayoutPresetId, LayoutPresetSpec } from '@shared/layout-presets/types';
import { cn } from '@/lib/utils';

type AspectFilter = 'all' | 'landscape' | 'portrait';

function matchesFilter(spec: LayoutPresetSpec, filter: AspectFilter): boolean {
  if (filter === 'all') return true;
  if (spec.aspect === 'any') return true;
  return spec.aspect === filter;
}

export function LayoutPresetPicker() {
  const { project, activeVideoId, applyLayoutPresetToActiveVideo } = useProjectStore();
  const activeVideo = project?.videos.find(v => (v._id || v.id) === activeVideoId);
  const activePresetId = (activeVideo?.appliedLayoutPresetId ?? null) as LayoutPresetId | null;

  const [filter, setFilter] = React.useState<AspectFilter>('all');
  const [pending, setPending] = React.useState<LayoutPresetId | null>(null);

  const specs = React.useMemo(
    () => LAYOUT_PRESET_ORDER.map(id => LAYOUT_PRESETS[id]).filter(spec => matchesFilter(spec, filter)),
    [filter],
  );

  const hasContent =
    (activeVideo?.sequences?.length ?? 0) > 0 ||
    (activeVideo?.freeElements?.length ?? 0) > 0;

  const handlePick = (id: LayoutPresetId) => {
    if (pending || !activeVideo) return;
    if (hasContent && id !== activePresetId) {
      if (!window.confirm('Apply this layout preset? Existing sequences and overlays on this video will be replaced.')) {
        return;
      }
    }
    setPending(id);
    // The store action is synchronous, but the pending flash gives visual
    // feedback that the click was received before the LivePreview re-renders.
    // Using microtask so React commits the "pending" state first.
    Promise.resolve().then(() => {
      applyLayoutPresetToActiveVideo(id);
      setPending(null);
    });
  };

  return (
    <div className="!space-y-3">
      <div>
        <p className="section-label" style={{ marginBottom: 8 }}>Layout Preset</p>
        <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 10 }}>
          Rewrites this video&apos;s sequences and layer order to match the chosen layout style.
        </p>
      </div>

      {/* Aspect filter */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 4 }}>
        {(['all', 'landscape', 'portrait'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              'text-[10px] uppercase tracking-widest !px-3 !py-1 rounded-full border transition-colors',
              filter === f
                ? 'border-gold-30 text-gold-30 bg-gold-30/10'
                : 'border-cinema-border-subtle text-cinema-text-muted hover:border-cinema-border-strong',
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Grid of preset cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 10,
        }}
      >
        {specs.map(spec => {
          const isActive = activePresetId === spec.id;
          const isPending = pending === spec.id;
          return (
            <button
              key={spec.id}
              onClick={() => handlePick(spec.id)}
              disabled={!!pending}
              title={spec.description}
              className={cn(
                'group relative flex flex-col rounded-lg border overflow-hidden text-left transition-all',
                'active:scale-[0.98] disabled:opacity-60 disabled:cursor-wait',
                isActive
                  ? 'border-gold-30 shadow-[0_0_0_1px_rgba(212,175,55,0.4)]'
                  : 'border-cinema-border-subtle hover:border-cinema-border-strong',
              )}
              style={{ background: 'var(--bg-elevated)' }}
            >
              {/* Thumbnail */}
              <div
                style={{
                  width: '100%',
                  aspectRatio: '16 / 9',
                  background: '#000',
                  overflow: 'hidden',
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={spec.thumbnail}
                  alt={spec.name}
                  loading="lazy"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
              {/* Metadata */}
              <div className="!p-2 !space-y-0.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium leading-tight" style={{ color: 'var(--text-primary)' }}>
                    {spec.name}
                  </span>
                  {isActive && !isPending && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-gold-30 shrink-0" />
                  )}
                </div>
                <p className="text-[9px] leading-snug line-clamp-2" style={{ color: 'var(--text-muted)' }}>
                  {spec.description}
                </p>
              </div>

              {isPending && (
                <div className="absolute inset-0 flex items-center justify-center bg-cinema-canvas/80 backdrop-blur-sm">
                  <div className="w-4 h-4 border-2 border-gold-30 border-t-transparent rounded-full animate-spin" />
                </div>
              )}
            </button>
          );
        })}
      </div>

      {specs.length === 0 && (
        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>No presets match this filter.</p>
      )}
    </div>
  );
}
