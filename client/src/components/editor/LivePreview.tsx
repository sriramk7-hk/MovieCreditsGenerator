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
import { buildOverrideMap, OverrideMap, buildAnimationMap, AnimationAssetMap } from '@shared/utils/resolveOverride';


export function LivePreview({
  customTemplate,
  customLayout
}: {
  customTemplate?: TemplateObject | null;
  customLayout?: LayoutResult | null;
}) {
  const schema = useCreditsStore((s) => s.schema);
  const template = customTemplate;
  const layout = customLayout;

  const { project, activeVideoId, setElementOverride, updateFreeElement } = useProjectStore();
  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);

  // Build override map from the active video deliverable
  const overrideMap: OverrideMap = useMemo(() => {
    return buildOverrideMap(
      activeVideo?.departmentOverrides,
      activeVideo?.roleOverrides,
      activeVideo?.entryOverrides,
    );
  }, [activeVideo?.departmentOverrides, activeVideo?.roleOverrides, activeVideo?.entryOverrides]);

  const animationMap: AnimationAssetMap = useMemo(() => {
    return buildAnimationMap(
      activeVideo?.departmentOverrides,
      activeVideo?.roleOverrides,
      activeVideo?.entryOverrides,
    );
  }, [activeVideo?.departmentOverrides, activeVideo?.roleOverrides, activeVideo?.entryOverrides]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0); // in seconds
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
            pointerEvents: 'none' // Don't block controls
        }}>
            {layoutType === 'scroll' ? (
                <ScrollPreview
                    schema={schema}
                    template={template}
                    currentY={currentY}
                    columns={columns}
                    overrideMap={overrideMap}
                    animationMap={animationMap}
                    scale={scale}
                    canvasRef={containerRef}
                    onImageDrag={(entryId, offsetX, offsetY) =>
                      setElementOverride('entry', entryId, { offsetX, offsetY })
                    }
                    freeElements={activeVideo?.freeElements}
                    onFreeElementDrag={(id, x, y) => updateFreeElement(id, { x, y })}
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
      {layout && (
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
