'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import type { CreditSchema } from '../../types/credit.types';
import type { TemplateObject } from '../../types/template.types';
import type { VideoSequence } from '@shared/types/project.types';
import { CARD_TYPES as CAD_TY } from '@shared/types/project.types';
import type { OverrideMap } from '@shared/utils/resolveOverride';
import {
  serializeManifest,
  injectManifest,
  injectIntoHead,
  MANIFEST_ROOT_SAFETY_CSS,
} from '@shared/utils/aiSceneHtml';
import { ScrollContentPreview } from './ScrollPreview';
import { CardSequencePreview } from './CardSequencePreview';
import { SplitScreenPreview } from './SplitScreenPreview';

const CARD_TYPES = new Set(CAD_TY);

// ── AI scene srcDoc builder ───────────────────────────────────────────────────
//
// Preview-specific additions on top of the shared inject utilities:
//   • Safety CSS (from shared) — always forces #manifest-root visible
//   • Bootstrap script — pauses CSS animations and scrubs them on postMessage
//     ticks so the scrubber feels responsive without reloading the iframe.
//     JS-driven animations read window.currentVideoFrame set by the same messages.

function buildSrcDoc(html: string, manifestHtml: string, fps: number): string {
  const withManifest = injectManifest(html, manifestHtml);

  const bootstrap = `<script>
(function() {
  var _cached = null;

  function cacheAnimations() {
    var all = Array.prototype.slice.call(document.querySelectorAll('*'));
    _cached = all
      .map(function(el) {
        var cs = getComputedStyle(el);
        var name = cs.animationName;
        if (!name || name === 'none') return null;
        return { el: el, delay: parseFloat(cs.animationDelay) || 0 };
      })
      .filter(Boolean);
  }

  function scrubTo(elapsed) {
    if (!_cached) cacheAnimations();
    _cached.forEach(function(item) {
      item.el.style.animationDelay = (item.delay - elapsed) + 's';
    });
  }

  var pauseStyle = document.createElement('style');
  pauseStyle.textContent = '*{animation-play-state:paused!important;}';
  document.head.appendChild(pauseStyle);

  window.currentVideoFrame = 0;
  window.videoFps = ${fps};

  window.addEventListener('message', function(e) {
    if (!e.data || e.data.type !== 'remotion-frame') return;
    window.currentVideoFrame = e.data.frame;
    window.videoFps = e.data.fps;
    scrubTo(e.data.frame / (e.data.fps || ${fps}));
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() { scrubTo(0); });
  } else {
    scrubTo(0);
  }
})();
</script>`;

  const headContent = `<style>${MANIFEST_ROOT_SAFETY_CSS}</style>\n${bootstrap}`;
  return injectIntoHead(withManifest, headContent);
}

// ── AIHtmlPreview — stable iframe, frame updates via postMessage ─────────────

function AIHtmlPreview({
  seq,
  schema,
  fps,
  segElapsed,
}: {
  seq: VideoSequence;
  schema: CreditSchema;
  fps: number;
  segElapsed: number;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const srcDoc = useMemo(() => {
    const html = seq.htmlConfig?.html;
    if (!html) return null;
    const manifestHtml = serializeManifest(seq.renderManifest ?? [], schema.departments);
    return buildSrcDoc(html, manifestHtml, fps);
  // Re-build only when HTML or manifest content changes, NOT on every elapsed tick
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq.htmlConfig?.html, seq.renderManifest, schema, fps]);

  // Send frame position updates without reloading the iframe
  useEffect(() => {
    const frame = Math.floor(segElapsed * fps);
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'remotion-frame', frame, fps },
      '*',
    );
  }, [segElapsed, fps]);

  if (!srcDoc) {
    return (
      <div style={{
        width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: 8,
        background: 'rgba(168,85,247,0.06)',
      }}>
        <span style={{ fontSize: 28, opacity: 0.4 }}>✦</span>
        <span style={{ fontSize: 13, color: 'rgba(192,132,252,0.6)', fontFamily: 'serif' }}>
          {seq.htmlConfig?.prompt ? `"${seq.htmlConfig.prompt}"` : 'AI Scene — not yet generated'}
        </span>
      </div>
    );
  }

  return (
    <iframe
      ref={iframeRef}
      srcDoc={srcDoc}
      style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
      sandbox="allow-scripts"
      title="AI Scene Preview"
    />
  );
}

interface SequencePreviewProps {
  schema: CreditSchema;
  template: TemplateObject;
  sequences: VideoSequence[];
  elapsed: number;
  isPlaying: boolean;
  setElapsed: (v: number) => void;
  overrideMap: OverrideMap;
  scale: number;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  selectedItem?: any;
  onImageDrag?: (entryId: string, offsetX: number, offsetY: number) => void;
  onItemSelect?: (item: any) => void;
  onRoleReorder?: (draggedId: string, targetId: string, position: 'before' | 'after') => void;
  onRoleMakeInline?: (roleId: string) => void;
  onRoleToggleLayout?: (roleId: string) => void;
  // Card element props
  selectedCardElementId?: string | null;
  onSelectCardElement?: (id: string | null) => void;
  onMoveTextElement?: (seqId: string, elId: string, x: number, y: number) => void;
  onMoveFreeElement?: (seqId: string, elId: string, x: number, y: number) => void;
  onResizeFreeElement?: (seqId: string, elId: string, w: number, h: number, x: number, y: number) => void;
  onDropImage?: (seqId: string, url: string, x: number, y: number) => void;
  onAddScrollTextBlock?: (deptId: string, afterIndex: number) => void;
  onAddEntryTextBlock?: (roleId: string, afterIndex: number) => void;
}

interface ComputedSegment {
  seq: VideoSequence;
  startSec: number;
  endSec: number;
}

function useComputedSegments(sequences: VideoSequence[]): ComputedSegment[] {
  return useMemo(() => {
    let cursor = 0;
    return sequences.map((seq) => {
      const start = typeof seq.startTime === 'number' ? seq.startTime : cursor;
      const seg: ComputedSegment = { seq, startSec: start, endSec: start + seq.durationInSeconds };
      cursor = Math.max(cursor, start + seq.durationInSeconds);
      return seg;
    });
  }, [sequences]);
}

export function SequencePreview({
  schema,
  template,
  sequences,
  elapsed,
  overrideMap,
  scale,
  canvasRef,
  selectedItem,
  onImageDrag,
  onItemSelect,
  onRoleReorder,
  onRoleMakeInline,
  onRoleToggleLayout,
  onAddEntryTextBlock,
  selectedCardElementId,
  onSelectCardElement,
  onMoveTextElement,
  onMoveFreeElement,
  onResizeFreeElement,
  onDropImage,
  onAddScrollTextBlock,
}: SequencePreviewProps) {
  const computedSegments = useComputedSegments(sequences);

  const active =
    computedSegments.find((s) => elapsed >= s.startSec && elapsed < s.endSec) ??
    computedSegments[computedSegments.length - 1];

  if (!active) return null;

  const { seq } = active;
  const segElapsed = Math.max(0, elapsed - active.startSec);

  if (seq.type === 'scroll') {
    const currentY = segElapsed * template.layout.scrollSpeed;
    const columns = template.layout.columns;
    return (
      <ScrollContentPreview
        schema={schema}
        template={template}
        currentY={currentY}
        columns={columns}
        overrideMap={overrideMap}
        renderManifest={seq.renderManifest}
        scale={scale}
        canvasRef={canvasRef}
        selectedItem={selectedItem}
        onImageDrag={onImageDrag}
        onItemSelect={onItemSelect}
        onRoleReorder={onRoleReorder}
        onRoleMakeInline={onRoleMakeInline}
        onRoleToggleLayout={onRoleToggleLayout}
        onAddScrollTextBlock={onAddScrollTextBlock}
        onAddEntryTextBlock={onAddEntryTextBlock}
      />
    );
  }

  if (seq.type === 'split-screen') {
    const currentY = segElapsed * template.layout.scrollSpeed;
    const columns = template.layout.columns;
    return (
      <SplitScreenPreview
        schema={schema}
        template={template}
        currentY={currentY}
        columns={columns}
        elapsed={segElapsed}
        overrideMap={overrideMap}
        splitScreenConfig={seq.splitScreenConfig}
        renderManifest={seq.renderManifest}
        scale={scale}
        canvasRef={canvasRef}
        selectedItem={selectedItem}
        onImageDrag={onImageDrag}
        onItemSelect={onItemSelect}
        onRoleReorder={onRoleReorder}
        onRoleMakeInline={onRoleMakeInline}
        onRoleToggleLayout={onRoleToggleLayout}
        onAddScrollTextBlock={onAddScrollTextBlock}
        onAddEntryTextBlock={onAddEntryTextBlock}
      />
    );
  }

  if (CARD_TYPES.has(seq.type)) {
    return (
      <CardSequencePreview
        seq={seq}
        template={template}
        elapsed={segElapsed}
        scale={scale}
        selectedCardElementId={selectedCardElementId ?? null}
        onSelectElement={onSelectCardElement ?? (() => {})}
        onMoveTextElement={(elId, x, y) => onMoveTextElement?.(seq.id, elId, x, y)}
        onMoveFreeElement={(elId, x, y) => onMoveFreeElement?.(seq.id, elId, x, y)}
        onResizeFreeElement={(elId, w, h, x, y) => onResizeFreeElement?.(seq.id, elId, w, h, x, y)}
        onDropImage={(url, x, y) => onDropImage?.(seq.id, url, x, y)}
      />
    );
  }

  if (seq.type === 'ai-html') {
    return (
      <AIHtmlPreview
        seq={seq}
        schema={schema}
        fps={template.layout.fps ?? 30}
        segElapsed={segElapsed}
      />
    );
  }

  return null;
}
