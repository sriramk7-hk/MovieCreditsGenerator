'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useCreditsStore } from '../../store/creditsStore';
import { useProjectStore } from '../../store/projectStore';
import type { TemplateObject, LayoutResult } from '../../types/template.types';
import { getFontFamily } from '@/lib/fonts';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { CardPreview } from './CardPreview';
import { ScrollPreview } from './ScrollPreview';
import { KineticPreview } from './KineticPreview';
import { SplitScreenPreview } from './SplitScreenPreview';
import { buildOverrideMap, OverrideMap } from '@shared/utils/resolveOverride';
import { SequencePreview } from './SequencePreview';


export function LivePreview({
  customTemplate,
  customLayout,
  elapsed,
  isPlaying,
  setElapsed,
  setIsPlaying,
  showScrubber = true,
}: {
  customTemplate?: TemplateObject | null;
  customLayout?: LayoutResult | null;
  elapsed: number;
  isPlaying: boolean;
  setElapsed: React.Dispatch<React.SetStateAction<number>>;
  setIsPlaying: (v: boolean) => void;
  showScrubber?: boolean;
}) {
  const schema = useCreditsStore((s) => s.schema);
  const selectedItem = useCreditsStore((s) => s.selectedItem);
  const setSelectedItem = useCreditsStore((s) => s.setSelectedItem);
  const reorderRole = useCreditsStore((s) => s.reorderRole);
  const setRoleLayout = useCreditsStore((s) => s.setRoleLayout);
  const toggleRoleLayout = useCreditsStore((s) => s.toggleRoleLayout);
  const template = customTemplate;
  const layout = customLayout;

  const {
    project, activeVideoId,
    setElementOverride, updateFreeElement, addFreeElement, setSelectedFreeElement, selectedFreeElementId,
    selectedCardElementId, setSelectedCardElementId,
    updateCardTextElement, updateCardFreeElement, addCardFreeElement,
  } = useProjectStore();
  const sequences = useMemo(() => {
    const video = project?.videos?.find(v => (v._id || v.id) === activeVideoId);
    return video?.sequences ?? [];
  }, [project, activeVideoId]);
  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);

  // Build override map from the active video deliverable
  const overrideMap: OverrideMap = useMemo(() => {
    return buildOverrideMap(
      activeVideo?.departmentOverrides,
      activeVideo?.roleOverrides,
      activeVideo?.entryOverrides,
    );
  }, [activeVideo?.departmentOverrides, activeVideo?.roleOverrides, activeVideo?.entryOverrides]);

  const requestRef = useRef<number | undefined>(undefined);
  const lastTimeRef = useRef<number | undefined>(undefined);

  // Calculate pps early so we can use it in hooks
  const pps = layout?.effectivePps ?? template?.layout?.scrollSpeed ?? 0;
  const layoutType = template?.layout?.layoutType ?? 'scroll';

  // Preserve visual scroll position when speed (PPS) changes (only for scroll mode)
  const lastPpsRef = useRef(pps);
  useEffect(() => {
    if (layoutType === 'scroll' && pps !== lastPpsRef.current && lastPpsRef.current !== 0) {
      // Recalculate elapsed so that (elapsed * pps) remains constant
      const scrollPos = elapsed * lastPpsRef.current;
      setElapsed(scrollPos / (pps || 1));
    }
    lastPpsRef.current = pps;
  }, [pps, layout?.totalDurationSeconds, layoutType]);

  const animate = (time: number) => {
    if (lastTimeRef.current !== undefined) {
      const deltaTime = (time - lastTimeRef.current) / 1000;
      setElapsed((prev) => {
        const next = prev + deltaTime;
        
        // Stop logic for scroll mode
        if (layoutType === 'scroll' && layout && next >= layout.totalDurationSeconds) {
          setIsPlaying(false);
          return layout.totalDurationSeconds;
        }
        
        return next;
      });
    }
    lastTimeRef.current = time;
    requestRef.current = requestAnimationFrame(animate);
  };

  useEffect(() => {
    if (isPlaying) {
      requestRef.current = requestAnimationFrame(animate);
    } else {
      lastTimeRef.current = undefined;
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isPlaying, layout, layoutType]);

  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const width = entry.contentRect.width;
        if (width > 0) {
          setScale(width / 1920);
        }
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  if (!schema || !template) return <div style={{ width: '100%', aspectRatio: '16/9', background: '#000' }} />;

  const currentY = elapsed * pps;
  const columns = layout?.columns ?? template.layout.columns;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', gap: 12 }}>
      {/* Video Canvas Emulator */}
      <div
        ref={containerRef}
        onClick={(e) => { if (e.target === e.currentTarget) { setSelectedFreeElement(null); setSelectedItem(null); } }}
        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }}
        onDrop={(e) => {
          e.preventDefault();
          const raw = e.dataTransfer.getData('application/x-media');
          if (!raw) return;
          const { url, type } = JSON.parse(raw) as { url: string; type: 'image' | 'animation' };
          const rect = containerRef.current!.getBoundingClientRect();
          const x = Math.round((e.clientX - rect.left) / scale);
          const y = Math.round((e.clientY - rect.top) / scale);
          addFreeElement({ id: Math.random().toString(36).slice(2, 10), url, type, x, y });
        }}
        style={{
          width: '100%',
          aspectRatio: '16/9',
          background: template.colors.background,
          borderRadius: 'var(--r-md)',
          overflow: 'hidden',
          border: '1px solid var(--border-default)',
          position: 'relative',
        }}
      >
        {/* Playback Controls Overlay (Fixed UI - Unscaled) */}
        <div style={{ position: 'absolute', bottom: 12, left: 12, zIndex: 10, display: 'flex', gap: 8 }}>
          <Button
            variant="gold"
            size="sm"
            onClick={() => {
              if (elapsed >= (layout?.totalDurationSeconds ?? 0)) setElapsed(0);
              setIsPlaying(!isPlaying);
            }}
            style={{ borderRadius: 'var(--r-full)', padding: '6px 16px', boxShadow: 'var(--shadow-md)' }}
          >
            {isPlaying ? '⏸ Pause' : '▶ Play'}
          </Button>
        </div>

        <div style={{
          position: 'absolute', top: 12, right: 12, zIndex: 10,
          background: 'rgba(0,0,0,0.5)', padding: '2px 8px', borderRadius: 'var(--r-sm)',
          fontSize: 9, color: 'rgba(255,255,255,0.6)', letterSpacing: '0.1em', textTransform: 'uppercase', backdropFilter: 'blur(4px)'
        }}>
          Live Render (1080p Scoped)
        </div>

        {/* Scaled Preview Canvas */}
        <div style={{
            width: 1920,
            height: 1080,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            pointerEvents: 'none', // Don't block controls
            position: 'relative',
        }}>
            {sequences.length > 0 ? (
                <SequencePreview
                    schema={schema}
                    template={template}
                    sequences={sequences}
                    elapsed={elapsed}
                    isPlaying={isPlaying}
                    setElapsed={setElapsed}
                    overrideMap={overrideMap}
                    scale={scale}
                    canvasRef={containerRef}
                    freeElements={activeVideo?.freeElements}
                    selectedFreeElementId={selectedFreeElementId}
                    selectedItem={selectedItem}
                    onImageDrag={(entryId, offsetX, offsetY) =>
                      setElementOverride('entry', entryId, { offsetX, offsetY })
                    }
                    onFreeElementDrag={(id, x, y) => updateFreeElement(id, { x, y })}
                    onFreeElementResize={(id, width, height, x, y) => updateFreeElement(id, { width, height, x, y })}
                    onFreeElementSelect={(id) => { setSelectedFreeElement(id); if (id) setSelectedItem(null); }}
                    onItemSelect={(item) => { setSelectedItem(item); setSelectedFreeElement(null); }}
                    onRoleReorder={(draggedId, targetId, position) => reorderRole(draggedId, targetId, position)}
                    onRoleMakeInline={(roleId) => setRoleLayout(roleId, 'inline')}
                    onRoleToggleLayout={(roleId) => toggleRoleLayout(roleId)}
                    selectedCardElementId={selectedCardElementId}
                    onSelectCardElement={(id) => { setSelectedCardElementId(id); if (id) setSelectedFreeElement(null); }}
                    onMoveTextElement={(seqId, elId, x, y) => updateCardTextElement(seqId, elId, { x, y })}
                    onMoveFreeElement={(seqId, elId, x, y) => updateCardFreeElement(seqId, elId, { x, y })}
                    onResizeFreeElement={(seqId, elId, w, h, x, y) => updateCardFreeElement(seqId, elId, { width: w, height: h, x, y })}
                    onDropImage={(seqId, url, x, y) => addCardFreeElement(seqId, { id: Math.random().toString(36).slice(2, 10), url, type: 'image', x, y })}
                />
            ) : layoutType === 'scroll' ? (
                <ScrollPreview
                    schema={schema}
                    template={template}
                    currentY={currentY}
                    columns={columns}
                    overrideMap={overrideMap}
                    scale={scale}
                    canvasRef={containerRef}
                    onImageDrag={(entryId, offsetX, offsetY) =>
                      setElementOverride('entry', entryId, { offsetX, offsetY })
                    }
                    freeElements={activeVideo?.freeElements}
                    onFreeElementDrag={(id, x, y) => updateFreeElement(id, { x, y })}
                    selectedFreeElementId={selectedFreeElementId}
                    onFreeElementSelect={(id) => { setSelectedFreeElement(id); if (id) setSelectedItem(null); }}
                    onFreeElementResize={(id, width, height, x, y) => updateFreeElement(id, { width, height, x, y })}
                    selectedItem={selectedItem}
                    onItemSelect={(item) => { setSelectedItem(item); setSelectedFreeElement(null); }}
                    onRoleReorder={(draggedId, targetId, position) => reorderRole(draggedId, targetId, position)}
                    onRoleMakeInline={(roleId) => setRoleLayout(roleId, 'inline')}
                    onRoleToggleLayout={(roleId) => toggleRoleLayout(roleId)}
                />
            ) : layoutType === 'kinetic' ? (
                <KineticPreview
                    schema={schema}
                    template={template}
                    elapsed={elapsed}
                    overrideMap={overrideMap}
                />
            ) : layoutType === 'split-screen' ? (
                <SplitScreenPreview
                    schema={schema}
                    template={template}
                    currentY={currentY}
                    columns={columns}
                    elapsed={elapsed}
                    overrideMap={overrideMap}
                />
            ) : (
                <CardPreview
                    departments={schema.departments}
                    template={template}
                    elapsed={elapsed}
                    setElapsed={setElapsed}
                    isPlaying={isPlaying}
                    overrideMap={overrideMap}
                />
            )}
        </div>
      </div>

      {/* Timeline Scrubber */}
      {showScrubber && layout && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'var(--bg-elevated)', padding: '10px 16px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)' }}>
          <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--gold-20)', width: 45, textAlign: 'right' }}>
            {Math.floor(elapsed / 60)}:{(Math.floor(elapsed % 60)).toString().padStart(2, '0')}
          </span>
          <div style={{ flex: 1 }}>
            <Slider
              value={[elapsed]}
              min={0}
              max={layout.totalDurationSeconds}
              step={0.1}
              onValueChange={(val) => {
                setElapsed(Array.isArray(val) ? val[0] : val);
                if (isPlaying) setIsPlaying(false);
              }}
              className="[&_[data-slot=slider-range]]:bg-[var(--gold-30)] [&_[data-slot=slider-thumb]]:border-[var(--gold-30)]"
            />
          </div>
          <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text-muted)', width: 45 }}>
            {Math.floor(layout.totalDurationSeconds / 60)}:{(Math.floor(layout.totalDurationSeconds % 60)).toString().padStart(2, '0')}
          </span>
        </div>
      )}
    </div>
  );
}
