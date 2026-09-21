'use client';

import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useProjectStore } from '../../store/projectStore';
import { LAYOUT_PRESETS, LAYOUT_PRESET_ORDER } from '@shared/layout-presets/registry';
import type { LayoutPresetId, LayoutPresetSpec } from '@shared/layout-presets/types';
import { cn } from '@/lib/utils';

const SCROLL_SPECS: LayoutPresetSpec[] = LAYOUT_PRESET_ORDER
  .map((id) => LAYOUT_PRESETS[id])
  .filter((s) => s.category === 'scroll');

const CARD_SPECS: LayoutPresetSpec[] = LAYOUT_PRESET_ORDER
  .map((id) => LAYOUT_PRESETS[id])
  .filter((s) => s.category === 'card');

interface PresetCardProps {
  spec: LayoutPresetSpec;
  isActive: boolean;
  isPending: boolean;
  anyPending: boolean;
  onPick: (id: LayoutPresetId) => void;
}

function PresetCard({ spec, isActive, isPending, anyPending, onPick }: PresetCardProps) {
  return (
    <button
      onClick={() => onPick(spec.id)}
      disabled={anyPending}
      title={spec.description}
      style={{ width: 140, flexShrink: 0, background: 'var(--bg-elevated)' }}
      className={cn(
        'group relative flex flex-col rounded-lg border overflow-hidden text-left transition-all',
        'active:scale-[0.98] disabled:opacity-60 disabled:cursor-wait',
        isActive
          ? 'border-gold-30 shadow-[0_0_0_1px_rgba(212,175,55,0.4)]'
          : 'border-cinema-border-subtle hover:border-cinema-border-strong',
      )}
    >
      <div style={{ width: '100%', aspectRatio: '16 / 9', background: '#000', overflow: 'hidden' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={spec.thumbnail}
          alt={spec.name}
          loading="lazy"
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      </div>

      <div style={{ padding: '5px 7px 6px' }} className="flex items-center justify-between gap-1">
        <span
          className="text-[11px] font-medium leading-tight truncate"
          style={{ color: 'var(--text-primary)' }}
        >
          {spec.name}
        </span>
        {isActive && !isPending && (
          <CheckCircle2 className="w-3 h-3 text-gold-30 shrink-0" />
        )}
      </div>

      {isPending && (
        <div className="absolute inset-0 flex items-center justify-center bg-cinema-canvas/80 backdrop-blur-sm">
          <div className="w-4 h-4 border-2 border-gold-30 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
    </button>
  );
}

interface PresetStripProps {
  label: string;
  caption: string;
  specs: LayoutPresetSpec[];
  activePresetId: LayoutPresetId | null;
  pending: LayoutPresetId | null;
  onPick: (id: LayoutPresetId) => void;
}

function PresetStrip({ label, caption, specs, activePresetId, pending, onPick }: PresetStripProps) {
  const showFade = specs.length > 2;
  return (
    <div>
      <div style={{ marginBottom: 8 }}>
        <p
          style={{
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'var(--text-secondary)',
            marginBottom: 2,
          }}
        >
          {label}
        </p>
        <p style={{ fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.3 }}>{caption}</p>
      </div>

      <div style={{ position: 'relative' }}>
        <div
          className="[&::-webkit-scrollbar]:hidden"
          style={{
            display: 'flex',
            gap: 8,
            overflowX: 'auto',
            overflowY: 'hidden',
            scrollbarWidth: 'none',
            paddingBottom: 4,
          }}
        >
          {specs.map((spec) => (
            <PresetCard
              key={spec.id}
              spec={spec}
              isActive={activePresetId === spec.id}
              isPending={pending === spec.id}
              anyPending={!!pending}
              onPick={onPick}
            />
          ))}
        </div>

        {showFade && (
          <div
            aria-hidden
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              bottom: 4,
              width: 24,
              pointerEvents: 'none',
              background: 'linear-gradient(to right, rgba(0,0,0,0), var(--bg-elevated))',
            }}
          />
        )}
      </div>
    </div>
  );
}

export function LayoutPresetPicker() {
  const { project, activeVideoId, applyLayoutPresetToActiveVideo } = useProjectStore();
  const activeVideo = project?.videos.find((v) => (v._id || v.id) === activeVideoId);
  const activePresetId = (activeVideo?.appliedLayoutPresetId ?? null) as LayoutPresetId | null;

  const [pending, setPending] = React.useState<LayoutPresetId | null>(null);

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
    // Store action is synchronous; the microtask lets React commit the
    // "pending" flash before the LivePreview re-renders.
    Promise.resolve().then(() => {
      applyLayoutPresetToActiveVideo(id);
      setPending(null);
    });
  };

  return (
    <div className="!space-y-4">
      <div>
        <p className="section-label" style={{ marginBottom: 8 }}>Layout Preset</p>
        <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 0 }}>
          Rewrites this video&apos;s sequences and layer order to match the chosen layout style.
        </p>
      </div>

      <PresetStrip
        label="Scroll"
        caption="Credits roll continuously"
        specs={SCROLL_SPECS}
        activePresetId={activePresetId}
        pending={pending}
        onPick={handlePick}
      />

      <PresetStrip
        label="Card"
        caption="Discrete cards, one after another"
        specs={CARD_SPECS}
        activePresetId={activePresetId}
        pending={pending}
        onPick={handlePick}
      />
    </div>
  );
}
