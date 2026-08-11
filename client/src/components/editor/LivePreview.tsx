'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useCreditsStore } from '../../store/creditsStore';
import { useProjectStore } from '../../store/projectStore';
import type { TemplateObject, LayoutResult } from '../../types/template.types';
import { getFontFamily } from '@/lib/fonts';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { buildOverrideMap, OverrideMap } from '@shared/utils/resolveOverride';
import { generateObjectId } from '@shared/utils/positionUtils';
import { SequencePreview } from './SequencePreview';
import { FreeElementLayer } from './FreeElementLayer';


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
  const addScrollTextBlock = useCreditsStore((s) => s.addScrollTextBlock);
  const addEntryTextBlock = useCreditsStore((s) => s.addEntryTextBlock);
  const template = customTemplate;
  const layout = customLayout;

  const {
    project, activeVideoId,
    setElementOverride, updateFreeElement, addFreeElement, setSelectedFreeElement, selectedFreeElementId,
    selectedCardElementId, setSelectedCardElementId,
    updateCardTextElement, updateCardFreeElement, addCardFreeElement,
    updateSequenceManifest,
    selectedSequenceId,
  } = useProjectStore();
  const sequences = useMemo(() => {
    const video = project?.videos?.find(v => (v._id || v.id) === activeVideoId);
    return video?.sequences ?? [];
  }, [project, activeVideoId]);
  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);

  // ── Layer order (nested rows): split free elements into above/below sequence band ──
  //   For preview parity with the render engine, an element is "above" if its row index
  //   is smaller than the row of the first sequence; "below" otherwise. Legacy formats
  //   (flat string[] and the 'sequences' marker) are expanded here defensively.
  const effectiveRows = useMemo<string[][]>(() => {
    const raw: any = activeVideo?.layerOrder;
    const seqIds = sequences.map(s => s.id);
    const freeIds = (activeVideo?.freeElements ?? []).map((e: any) => e.id as string);
    const rows: string[][] = [];
    const seen = new Set<string>();
    const pushRow = (items: string[]) => {
      const cleaned: string[] = [];
      for (const id of items) {
        if (id === 'sequences') {
          for (const sid of seqIds) if (!seen.has(sid)) { rows.push([sid]); seen.add(sid); }
          continue;
        }
        if (!seen.has(id)) { cleaned.push(id); seen.add(id); }
      }
      if (cleaned.length) rows.push(cleaned);
    };
    if (Array.isArray(raw) && raw.length) {
      for (const entry of raw) {
        if (Array.isArray(entry)) pushRow(entry as string[]);
        else if (typeof entry === 'string') pushRow([entry]);
      }
    }
    for (const id of seqIds) if (!seen.has(id)) { rows.push([id]); seen.add(id); }
    for (const id of freeIds) if (!seen.has(id)) { rows.push([id]); seen.add(id); }
    return rows;
  }, [activeVideo, sequences]);

  // Row-index-of-item, for cheap lookup by id.
  const rowIndexById = useMemo(() => {
    const m = new Map<string, number>();
    effectiveRows.forEach((row, i) => row.forEach(id => m.set(id, i)));
    return m;
  }, [effectiveRows]);

  const firstSeqRowIdx = useMemo(() => {
    const seqIds = new Set(sequences.map(s => s.id));
    return effectiveRows.findIndex(row => row.some(id => seqIds.has(id)));
  }, [effectiveRows, sequences]);

  const visibleFreeElements = useMemo(() => {
    return (activeVideo?.freeElements ?? []).filter((el: any) => {
      if (el.startTime === undefined || el.durationInSeconds === undefined) return true;
      return elapsed >= el.startTime && elapsed < el.startTime + el.durationInSeconds;
    });
  }, [activeVideo?.freeElements, elapsed]);

  const aboveElements = useMemo(
    () => visibleFreeElements
      .filter((el: any) => firstSeqRowIdx < 0 || (rowIndexById.get(el.id) ?? Infinity) < firstSeqRowIdx)
      .sort((a: any, b: any) => (rowIndexById.get(a.id) ?? 0) - (rowIndexById.get(b.id) ?? 0)),
    [visibleFreeElements, rowIndexById, firstSeqRowIdx],
  );
  const belowElements = useMemo(
    () => visibleFreeElements
      .filter((el: any) => firstSeqRowIdx >= 0 && (rowIndexById.get(el.id) ?? -1) > firstSeqRowIdx)
      .sort((a: any, b: any) => (rowIndexById.get(a.id) ?? 0) - (rowIndexById.get(b.id) ?? 0)),
    [visibleFreeElements, rowIndexById, firstSeqRowIdx],
  );

  // Scroll offset for relative free elements
  const currentScrollY = useMemo(() => {
    let cursor = 0;
    for (const seq of sequences) {
      const start = typeof seq.startTime === 'number' ? seq.startTime : cursor;
      const end = start + seq.durationInSeconds;
      if (elapsed >= start && elapsed < end && seq.type === 'scroll') {
        return (elapsed - start) * (template?.layout.scrollSpeed ?? 0);
      }
      cursor = Math.max(cursor, end);
    }
    return undefined;
  }, [sequences, elapsed, template]);

  // Build override map from the active video deliverable
  const overrideMap: OverrideMap = useMemo(() => {
    return buildOverrideMap(
      activeVideo?.departmentOverrides,
      activeVideo?.roleOverrides,
      activeVideo?.entryOverrides,
    );
  }, [activeVideo?.departmentOverrides, activeVideo?.roleOverrides, activeVideo?.entryOverrides]);

  // The scroll sequence currently selected in the timeline (for manifest zone visibility)
  const selectedScrollSeq = useMemo(() => {
    const seq = activeVideo?.sequences?.find(s => s.id === selectedSequenceId);
    return seq?.type === 'scroll' ? seq : null;
  }, [activeVideo, selectedSequenceId]);

  const [manifestZoneDragOver, setManifestZoneDragOver] = useState(false);

  const requestRef = useRef<number | undefined>(undefined);
  const lastTimeRef = useRef<number | undefined>(undefined);

  // Spacebar play/pause — ignore when focus is inside a text input
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.code !== 'Space') return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.target as HTMLElement)?.isContentEditable) return;
      e.preventDefault();
      setElapsed((prev) => {
        const total = layout?.totalDurationSeconds ?? 0;
        if (!isPlaying && prev >= total) {
          // restart from beginning
          return 0;
        }
        return prev;
      });
      setIsPlaying(!isPlaying);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isPlaying, layout, setElapsed, setIsPlaying]);

  const animate = (time: number) => {
    if (lastTimeRef.current !== undefined) {
      const deltaTime = (time - lastTimeRef.current) / 1000;
      setElapsed((prev) => {
        const next = prev + deltaTime;
        if (layout && next >= layout.totalDurationSeconds) {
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
  }, [isPlaying, layout]);

  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  const baseW = template?.layout?.resolution?.width ?? 1920;
  const baseH = template?.layout?.resolution?.height ?? 1080;
  const isPortrait = baseH > baseW;
  const arLabel = baseH > baseW ? '9:16' : baseW === baseH ? '1:1' : '16:9';

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          setScale(Math.min(w / baseW, h / baseH));
        } else if (w > 0) {
          setScale(w / baseW);
        }
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [baseW, baseH]);

  const handleDropLivePreview = (e: any) => {
    e.preventDefault();

    const rect = containerRef.current!.getBoundingClientRect();
    const visualX = Math.round((e.clientX - rect.left) / scale);
    const visualY = Math.round((e.clientY - rect.top) / scale);
    const newId = generateObjectId();

    // Shared scroll-offset calculation for both text and media drops
    const fps = template?.layout.fps ?? 30;
    const frameAtElapsed = Math.floor(elapsed * fps);
    let alignedScrollY = 0;
    let inScrollSequence = false;
    let cursorFrame = 0;
    for (const seq of sequences) {
      const segFrames = Math.ceil(seq.durationInSeconds * fps);
      const segStartFrame = typeof seq.startTime === 'number' ? Math.floor(seq.startTime * fps) : cursorFrame;
      const segEndFrame = segStartFrame + segFrames;
      if (frameAtElapsed >= segStartFrame && frameAtElapsed < segEndFrame) {
        if (seq.type === 'scroll') {
          alignedScrollY = ((frameAtElapsed - segStartFrame) / fps) * (template?.layout.scrollSpeed ?? 0);
          inScrollSequence = true;
        }
        break;
      }
      cursorFrame = Math.max(cursorFrame, segEndFrame);
    }

    const x = visualX;
    const y = inScrollSequence ? visualY + alignedScrollY : visualY;
    const fixed = inScrollSequence ? undefined : true;

    // Text-block from tools panel dropped onto the canvas (not the manifest pill)
    const manifestRaw = e.dataTransfer.getData('application/x-scroll-manifest-item');
    if (manifestRaw) {
      const item = JSON.parse(manifestRaw) as { targetId: string; itemType: string; textContent?: string };
      if (item.itemType === 'text-block') {
        addFreeElement({ id: newId, type: 'text', text: 'Text', x, y, width: 300, ...(fixed ? { fixed } : {}), startTime: elapsed, durationInSeconds: 5 });
        // addFreeElement already places new element at the top of layerOrder.
      }
      return;
    }

    const raw = e.dataTransfer.getData('application/x-media');
    if (!raw) return;
    const { url, type, category } = JSON.parse(raw) as { url: string; type: 'image' | 'animation'; category?: string };

    // Cinematic categories become fullscreen backdrop/border layers regardless of drop position.
    const cinematicType = category === 'backdrop' ? 'backdrop'
                        : category === 'border'   ? 'border'
                        : null;
    if (cinematicType) {
      addFreeElement(
        { id: newId, url, type: cinematicType, x: 0, y: 0, startTime: elapsed } as any,
        cinematicType === 'backdrop' ? 'bottom' : 'top',
      );
      return;
    }

    addFreeElement({ id: newId, url, type, x, y, ...(fixed ? { fixed } : {}), startTime: elapsed, durationInSeconds: 5 });
    // addFreeElement already places the new element at the top of layerOrder.
  }

  if (!schema || !template) return <div style={{ width: '100%', aspectRatio: `${baseW}/${baseH}`, background: '#000' }} />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', gap: 12 }}>
      {/* Video Canvas Emulator */}
      <div
        ref={containerRef}
        onClick={(e) => { if (e.target === e.currentTarget) { setSelectedFreeElement(null); setSelectedItem(null); } }}
        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }}
        onDrop={handleDropLivePreview}
        style={{
          ...(isPortrait
            ? { height: '70vh', width: 'auto', aspectRatio: `${baseW} / ${baseH}`, margin: '0 auto' }
            : { width: '100%', aspectRatio: `${baseW} / ${baseH}` }
          ),
          background: template.colors.background,
          borderRadius: 'var(--r-md)',
          overflow: 'hidden',
          border: '1px solid var(--border-default)',
          position: 'relative',
        }}
      >
        {/* Small manifest dropzone — only shown when a scroll sequence is selected */}
        {selectedScrollSeq && (
          <div
            style={{
              position: 'absolute', bottom: 56, left: '50%', transform: 'translateX(-50%)',
              zIndex: 15, display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 220, height: 44,
              borderRadius: 22,
              border: `1.5px dashed ${manifestZoneDragOver ? 'rgba(255,200,50,0.7)' : 'rgba(255,200,50,0.3)'}`,
              background: manifestZoneDragOver ? 'rgba(255,200,50,0.12)' : 'rgba(0,0,0,0.45)',
              backdropFilter: 'blur(8px)',
              transition: 'border-color 0.15s, background 0.15s',
              cursor: 'default',
              gap: 8,
            }}
            onDragOver={(e) => {
              const types = e.dataTransfer.types;
              if (types.includes('application/x-scroll-manifest-item') || types.includes('application/x-media')) {
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = 'copy';
                setManifestZoneDragOver(true);
              }
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setManifestZoneDragOver(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setManifestZoneDragOver(false);
              const manifestRaw = e.dataTransfer.getData('application/x-scroll-manifest-item');
              if (manifestRaw) {
                const item = JSON.parse(manifestRaw) as { targetId: string; itemType: 'role' | 'text-block' | 'image'; textContent?: string };
                const manifest = selectedScrollSeq.renderManifest ?? [];
                if (!manifest.some(m => m.targetId === item.targetId)) {
                  updateSequenceManifest(selectedScrollSeq.id, [...manifest, { ...item, order: manifest.length }]);
                }
                return;
              }
              const mediaRaw = e.dataTransfer.getData('application/x-media');
              if (mediaRaw) {
                const { url } = JSON.parse(mediaRaw) as { url: string };
                const manifest = selectedScrollSeq.renderManifest ?? [];
                const newId = generateObjectId();
                updateSequenceManifest(selectedScrollSeq.id, [...manifest, { targetId: newId, itemType: 'image', order: manifest.length, imageUrl: url }]);
              }
            }}
          >
            <span style={{ fontSize: 11, color: manifestZoneDragOver ? 'rgba(255,200,50,0.9)' : 'rgba(255,200,50,0.5)', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', userSelect: 'none' }}>
              ↓ Add to manifest
            </span>
          </div>
        )}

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
          {arLabel} · {baseW} × {baseH}
        </div>

        {/* Scaled Preview Canvas — three z-index layers */}
        <div style={{
            width: baseW,
            height: baseH,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            pointerEvents: 'none',
            position: 'relative',
        }}>
            {/* Below sequences */}
            <div style={{ position: 'absolute', inset: 0, zIndex: 1 }}>
              <FreeElementLayer
                elements={belowElements as any}
                scale={scale}
                currentScrollY={currentScrollY}
                selectedFreeElementId={selectedFreeElementId}
                onSelect={(id) => { setSelectedFreeElement(id); if (id) setSelectedItem(null); }}
                onDrag={(id, x, y) => updateFreeElement(id, { x, y })}
                onResize={(id, w, h, x, y) => updateFreeElement(id, { width: w, height: h, x, y })}
                baseZIndex={1}
              />
            </div>

            {/* Sequence content */}
            <div style={{ position: 'absolute', inset: 0, zIndex: 50 }}>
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
                  selectedItem={selectedItem}
                  onImageDrag={(entryId, offsetX, offsetY) =>
                    setElementOverride('entry', entryId, { offsetX, offsetY })
                  }
                  onItemSelect={(item) => { setSelectedItem(item); setSelectedFreeElement(null); }}
                  onRoleReorder={(draggedId, targetId, position) => reorderRole(draggedId, targetId, position)}
                  onRoleMakeInline={(roleId) => setRoleLayout(roleId, 'inline')}
                  onRoleToggleLayout={(roleId) => toggleRoleLayout(roleId)}
                  onAddScrollTextBlock={addScrollTextBlock}
                  onAddEntryTextBlock={addEntryTextBlock}
                  selectedCardElementId={selectedCardElementId}
                  onSelectCardElement={(id) => { setSelectedCardElementId(id); if (id) setSelectedFreeElement(null); }}
                  onMoveTextElement={(seqId, elId, x, y) => updateCardTextElement(seqId, elId, { x, y })}
                  onMoveFreeElement={(seqId, elId, x, y) => updateCardFreeElement(seqId, elId, { x, y })}
                  onResizeFreeElement={(seqId, elId, w, h, x, y) => updateCardFreeElement(seqId, elId, { width: w, height: h, x, y })}
                  onDropImage={(seqId, url, x, y) => addCardFreeElement(seqId, { id: Math.random().toString(36).slice(2, 10), url, type: 'image', x, y })}
              />
            </div>

            {/* Above sequences */}
            <div style={{ position: 'absolute', inset: 0, zIndex: 100 }}>
              <FreeElementLayer
                elements={aboveElements as any}
                scale={scale}
                currentScrollY={currentScrollY}
                selectedFreeElementId={selectedFreeElementId}
                onSelect={(id) => { setSelectedFreeElement(id); if (id) setSelectedItem(null); }}
                onDrag={(id, x, y) => updateFreeElement(id, { x, y })}
                onResize={(id, w, h, x, y) => updateFreeElement(id, { width: w, height: h, x, y })}
                baseZIndex={51}
              />
            </div>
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
