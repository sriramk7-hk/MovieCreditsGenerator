'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useProjectStore } from '../../store/projectStore';
import { useTemplateStore } from '../../store/templateStore';
import { useMergedTemplate } from '../../hooks/useMergedTemplate';
import type { FreeElement, VideoSequence, SequenceType, CardTextElement } from '@shared/types/project.types';
import { CARD_TYPES as CARD_TYPES_ARRAY } from '@shared/types/project.types';
import { generateObjectId } from '@shared/utils/positionUtils';

const CARD_TYPES = new Set(CARD_TYPES_ARRAY);

const PX_PER_SECOND = 8;
const MIN_DURATION  = 0.5;
const LABEL_W       = 60;
const RULER_H       = 14;
const SEQ_TRACK_H   = 52;
const FREE_TRACK_H  = 36;
const DROP_ZONE_H   = 28;
const CARD_EL_TRACK_H = FREE_TRACK_H; // card sub-element track height
const BODY_MAX_H    = RULER_H + DROP_ZONE_H + SEQ_TRACK_H + 4 * FREE_TRACK_H + 4 * CARD_EL_TRACK_H;
const EDGE_ZONE     = 60;   // px from left/right edge to trigger auto-scroll
const MAX_SCROLL_SPD = 14;  // px per animation frame at full speed

const TYPE_META: Record<SequenceType, { bg: string; border: string; label: string; textColor: string }> = {
  'card':         { bg: 'rgba(255,215,0,0.12)',   border: 'rgba(255,215,0,0.4)',    label: 'Card',    textColor: 'var(--gold-20)' },
  'opening-card': { bg: 'rgba(255,215,0,0.08)',   border: 'rgba(255,215,0,0.25)',   label: 'Opening', textColor: 'var(--gold-20)' },
  'name-card':    { bg: 'rgba(168,85,247,0.08)',  border: 'rgba(168,85,247,0.3)',   label: 'Name',    textColor: 'rgba(192,132,252,0.9)' },
  'scroll':       { bg: 'rgba(255,255,255,0.04)', border: 'rgba(255,255,255,0.1)',  label: 'Roll',    textColor: 'var(--text-primary)' },
  'end-card':     { bg: 'rgba(20,184,166,0.08)',  border: 'rgba(20,184,166,0.25)', label: 'End',     textColor: 'rgba(94,234,212,0.85)' },
  'split-screen': { bg: 'rgba(56,189,248,0.08)',  border: 'rgba(56,189,248,0.25)', label: 'Split',   textColor: 'rgba(125,211,252,0.9)' },
  'ai-html':      { bg: 'rgba(168,85,247,0.14)',  border: 'rgba(168,85,247,0.45)', label: 'AI',      textColor: 'rgba(192,132,252,0.95)' },
};

const DEFAULT_DURATIONS: Record<SequenceType, number> = {
  'card': 5, 'opening-card': 5, 'name-card': 4, 'scroll': 60, 'end-card': 5, 'split-screen': 60, 'ai-html': 5.5,
};

const FREE_EL_META = {
  image:     { bg: 'rgba(20,184,166,0.15)',  border: 'rgba(20,184,166,0.5)',  textColor: 'rgba(94,234,212,0.9)',   icon: '⬜' },
  animation: { bg: 'rgba(168,85,247,0.15)', border: 'rgba(168,85,247,0.5)', textColor: 'rgba(192,132,252,0.9)', icon: '✦'  },
  text:      { bg: 'rgba(234,179,8,0.15)',   border: 'rgba(234,179,8,0.5)',   textColor: 'rgba(253,224,71,0.9)',   icon: 'T'  },
};

function isCardTextEl(el: any): el is CardTextElement {
  return el && typeof el.text === 'string' && !('url' in el) && typeof el.x === 'number' && !('type' in el);
}

function truncateLabel(s: string, max = 10): string {
  return s.length > max ? s.slice(0, max) + '…' : s;
}

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function getTickConfig(total: number): { major: number; minor: number } {
  if (total <= 30)  return { major: 10,  minor: 2  };
  if (total <= 120) return { major: 30,  minor: 10 };
  if (total <= 300) return { major: 60,  minor: 15 };
  if (total <= 600) return { major: 120, minor: 30 };
  return { major: 300, minor: 60 };
}

// ── AddSequenceForm ──────────────────────────────────────────────────────────

type FormChoice = 'opening-card' | 'closing-card' | 'scroll' | 'ai-html';

function AddSequenceForm({ onClose }: { onClose: () => void }) {
  const [choice, setChoice] = useState<FormChoice>('opening-card');
  const [duration, setDuration] = useState<number>(DEFAULT_DURATIONS['card']);
  const { addSequence } = useProjectStore();

  function handleChoiceChange(c: FormChoice) {
    setChoice(c);
    const durKey: SequenceType = c === 'scroll' ? 'scroll' : c === 'ai-html' ? 'ai-html' : 'card';
    setDuration(DEFAULT_DURATIONS[durKey]);
  }

  const inputStyle: React.CSSProperties = {
    padding: '6px 10px', fontSize: 12,
    background: 'var(--bg-input)', border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--r-sm)', color: 'var(--text-primary)', outline: 'none', width: '100%',
  };

  return (
    <div style={{
      position: 'absolute', bottom: 'calc(100% + 6px)', right: 0,
      background: 'var(--bg-elevated)', border: '1px solid var(--border-default)',
      borderRadius: 'var(--r-md)', padding: 16, width: 248,
      boxShadow: 'var(--shadow-md)', zIndex: 200,
      display: 'flex', flexDirection: 'column', gap: 10,
    }}>
      <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>Add Sequence</span>
      <select style={inputStyle} value={choice} onChange={(e) => handleChoiceChange(e.target.value as FormChoice)}>
        <option value="opening-card">Opening Card</option>
        <option value="closing-card">Closing Card</option>
        <option value="scroll">Credits Roll</option>
        <option value="ai-html">AI Scene</option>
      </select>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>Duration (s)</span>
        <input
          style={{ ...inputStyle, width: 'auto', flex: 1 }}
          type="number" min={0.5} step={0.5} value={duration}
          onChange={(e) => { const v = parseFloat(e.target.value); if (v >= 0.5) setDuration(v); }}
        />
      </div>
      <div style={{ display: 'flex', gap: 6 }}>
        <button onClick={onClose} style={{ flex: 1, padding: '6px 0', fontSize: 11, cursor: 'pointer', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', background: 'transparent', color: 'var(--text-muted)' }}>Cancel</button>
        <button
          onClick={() => {
            const isScroll   = choice === 'scroll';
            const isAIScene  = choice === 'ai-html';
            const seq: VideoSequence = {
              id: generateObjectId(),
              type: isScroll ? 'scroll' : isAIScene ? 'ai-html' : 'card',
              durationInSeconds: duration,
              label: choice === 'opening-card' ? 'Opening Card' : choice === 'closing-card' ? 'Closing Card' : isAIScene ? 'AI Scene' : undefined,
              ...(isScroll || isAIScene ? { renderManifest: [] } : { sequenceOverrides: { backgroundColor: 'transparent' } }),
              ...(isAIScene ? { htmlConfig: { html: '', prompt: '' } } : {}),
            };
            addSequence(seq, choice === 'opening-card' ? 'front' : 'back');
            onClose();
          }}
          style={{ flex: 1, padding: '6px 0', fontSize: 11, cursor: 'pointer', fontWeight: 600, border: '1px solid var(--border-gold)', borderRadius: 'var(--r-sm)', background: 'var(--gold-glow)', color: 'var(--gold-20)' }}
        >Add</button>
      </div>
    </div>
  );
}

// ── TimelineEditor ────────────────────────────────────────────────────────────

export interface TimelineEditorProps {
  sequences: VideoSequence[];
  elapsed: number;
  isPlaying: boolean;
  setElapsed: React.Dispatch<React.SetStateAction<number>>;
  setIsPlaying: (v: boolean) => void;
  totalDuration: number;
}

export function TimelineEditor({
  sequences, elapsed, isPlaying, setElapsed, setIsPlaying, totalDuration,
}: TimelineEditorProps) {
  const {
    selectedSequenceId, setSelectedSequenceId, reorderSequences, updateSequence,
    selectedFreeElementId, setSelectedFreeElement, updateFreeElement, addFreeElement, setLayerOrder,
    selectedCardElementId, setSelectedCardElementId,
    moveVideoFreeElementToCard, moveCardElementToVideo,
    project, activeVideoId,
  } = useProjectStore();
  const { template: baseTemplate } = useTemplateStore();
  const mergedTemplate = useMergedTemplate(baseTemplate);

  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);
  const freeElements: FreeElement[] = activeVideo?.freeElements ?? [];

  // Card sub-element data (only when a card sequence is selected)
  const selectedCardSeq = useMemo(() => {
    const seq = sequences.find(s => s.id === selectedSequenceId);
    return seq && CARD_TYPES.has(seq.type) ? seq : null;
  }, [sequences, selectedSequenceId]);
  const cardTextElements: CardTextElement[] = selectedCardSeq?.sequenceOverrides?.textElements ?? [];
  const cardFreeElements: FreeElement[]     = selectedCardSeq?.sequenceOverrides?.freeElements ?? [];
  const allCardElements = useMemo(
    () => [...cardTextElements.map(e => ({ ...e, _isText: true })), ...cardFreeElements.map(e => ({ ...e, _isText: false }))],
    [cardTextElements, cardFreeElements],
  );

  // Effective stacking order (index 0 = top / highest z-index)
  const effectiveLayerOrder = useMemo(() => {
    const lo = activeVideo?.layerOrder;
    const ids = freeElements.map(e => e.id);
    if (!lo || lo.length === 0) return ['sequences', ...ids];
    const missing = ids.filter(id => !lo.includes(id));
    return [...lo, ...missing];
  }, [activeVideo?.layerOrder, freeElements]);

  const seqLayerIdx = effectiveLayerOrder.indexOf('sequences');

  // L1 = topmost free layer (index 0 among free-element entries), updates on every reorder
  const freeLayerRank = useMemo(() => {
    const freeIds = effectiveLayerOrder.filter(id => id !== 'sequences');
    return freeIds.reduce<Record<string, number>>((acc, id, idx) => { acc[id] = idx + 1; return acc; }, {});
  }, [effectiveLayerOrder]);

  const [showAdd, setShowAdd] = useState(false);
  const [draggingId, setDraggingId]   = useState<string | null>(null);
  const [dropIdx, setDropIdx]         = useState<number | null>(null);
  const [isDropTarget, setIsDropTarget] = useState(false);

  const scrollRef      = useRef<HTMLDivElement>(null);
  const trackLabelsRef = useRef<HTMLDivElement>(null);
  const dragIdRef      = useRef<string | null>(null);
  const dropIdxRef     = useRef<number | null>(null);
  const isResizingRef  = useRef(false);
  const edgeRafRef     = useRef<number | undefined>(undefined);
  const edgeMouseXRef  = useRef(0);

  const timelineWidth = Math.max(totalDuration * PX_PER_SECOND, 480) + 80;
  const seqsContentWidth = useMemo(
    () => sequences.reduce((sum, s) => sum + s.durationInSeconds, 0) * PX_PER_SECOND,
    [sequences],
  );
  const { major, minor } = useMemo(() => getTickConfig(Math.max(totalDuration, 1)), [totalDuration]);

  const ticks = useMemo(() => {
    const dur = Math.max(totalDuration, 1);
    const result: { time: number; isMajor: boolean }[] = [];
    for (let t = 0; t <= dur + minor * 0.1; t += minor) {
      const rounded = Math.round(t * 10) / 10;
      result.push({ time: rounded, isMajor: Math.abs(rounded % major) < minor * 0.1 });
    }
    return result;
  }, [totalDuration, major, minor]);

  const segmentStarts = useMemo(() => {
    let t = 0;
    return sequences.map((seq) => { const start = t; t += seq.durationInSeconds; return start; });
  }, [sequences]);

  // Keep playhead in view while playing
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !isPlaying) return;
    const headX = elapsed * PX_PER_SECOND;
    const viewEnd = el.scrollLeft + el.clientWidth;
    if (headX > viewEnd - 80) el.scrollLeft = headX - el.clientWidth / 2;
  }, [elapsed, isPlaying]);

  function getSeekTime(clientX: number): number {
    const el = scrollRef.current;
    if (!el) return elapsed;
    const rect = el.getBoundingClientRect();
    return Math.max(0, Math.min(totalDuration, (clientX - rect.left + el.scrollLeft) / PX_PER_SECOND));
  }

  // ── Edge auto-scroll (fires during any drag) ──────────────────────────────

  function startEdgeAutoScroll() {
    stopEdgeAutoScroll();
    function tick() {
      const el = scrollRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        const rel  = edgeMouseXRef.current - rect.left;
        let spd = 0;
        if (rel < EDGE_ZONE)              spd = -Math.ceil(MAX_SCROLL_SPD * (1 - rel / EDGE_ZONE));
        else if (rel > rect.width - EDGE_ZONE) spd = Math.ceil(MAX_SCROLL_SPD * (1 - (rect.width - rel) / EDGE_ZONE));
        if (spd !== 0) el.scrollLeft = Math.max(0, Math.min(el.scrollWidth - el.clientWidth, el.scrollLeft + spd));
      }
      edgeRafRef.current = requestAnimationFrame(tick);
    }
    edgeRafRef.current = requestAnimationFrame(tick);
  }

  function stopEdgeAutoScroll() {
    if (edgeRafRef.current !== undefined) { cancelAnimationFrame(edgeRafRef.current); edgeRafRef.current = undefined; }
  }

  // ── Playhead drag ─────────────────────────────────────────────────────────

  function handlePlayheadMouseDown(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation();
    if (isPlaying) setIsPlaying(false);
    function onMove(ev: MouseEvent) { edgeMouseXRef.current = ev.clientX; setElapsed(getSeekTime(ev.clientX)); }
    function onUp() { stopEdgeAutoScroll(); document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); }
    startEdgeAutoScroll();
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  // ── Sequence resize ───────────────────────────────────────────────────────

  function handleResizeStart(e: React.MouseEvent, id: string) {
    e.preventDefault(); e.stopPropagation();
    isResizingRef.current = true;
    const seq = sequences.find((s) => s.id === id);
    if (!seq) return;
    const startX = e.clientX;
    const startDur = seq.durationInSeconds;
    function onMove(ev: MouseEvent) {
      edgeMouseXRef.current = ev.clientX;
      updateSequence(id, { durationInSeconds: Math.max(MIN_DURATION, Math.round((startDur + (ev.clientX - startX) / PX_PER_SECOND) * 2) / 2) });
    }
    function onUp() { isResizingRef.current = false; stopEdgeAutoScroll(); document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); }
    startEdgeAutoScroll();
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  function handleLeftResizeStart(e: React.MouseEvent, id: string, index: number) {
    e.preventDefault(); e.stopPropagation();
    isResizingRef.current = true;
    const seq = sequences[index];
    const prevSeq = index > 0 ? sequences[index - 1] : null;
    const startX = e.clientX;
    const startDur = seq.durationInSeconds;
    const prevStartDur = prevSeq?.durationInSeconds ?? 0;
    function onMove(ev: MouseEvent) {
      edgeMouseXRef.current = ev.clientX;
      const delta = Math.round(((ev.clientX - startX) / PX_PER_SECOND) * 2) / 2;
      if (prevSeq) {
        const clamped = Math.min(Math.max(delta, -(prevStartDur - MIN_DURATION)), startDur - MIN_DURATION);
        updateSequence(prevSeq.id, { durationInSeconds: prevStartDur + clamped });
        updateSequence(id, { durationInSeconds: startDur - clamped });
      } else {
        updateSequence(id, { durationInSeconds: Math.max(MIN_DURATION, startDur - delta) });
      }
    }
    function onUp() { isResizingRef.current = false; stopEdgeAutoScroll(); document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); }
    startEdgeAutoScroll();
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  // ── Free element resize / drag ─────────────────────────────────────────────

  function handleFreeElRightResize(e: React.MouseEvent, id: string) {
    e.preventDefault(); e.stopPropagation();
    isResizingRef.current = true;
    const el = freeElements.find(f => f.id === id);
    if (!el) return;
    const startX = e.clientX;
    const origDur = el.durationInSeconds ?? Math.max(totalDuration - (el.startTime ?? 0), MIN_DURATION);
    function onMove(ev: MouseEvent) {
      edgeMouseXRef.current = ev.clientX;
      updateFreeElement(id, { durationInSeconds: Math.max(MIN_DURATION, Math.round((origDur + (ev.clientX - startX) / PX_PER_SECOND) * 2) / 2) });
    }
    function onUp() { isResizingRef.current = false; stopEdgeAutoScroll(); document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); }
    startEdgeAutoScroll();
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  function handleFreeElLeftResize(e: React.MouseEvent, id: string) {
    e.preventDefault(); e.stopPropagation();
    isResizingRef.current = true;
    const el = freeElements.find(f => f.id === id);
    if (!el) return;
    const startX = e.clientX;
    const origStart = el.startTime ?? 0;
    const origDur = el.durationInSeconds ?? Math.max(totalDuration - origStart, MIN_DURATION);
    const endTime = origStart + origDur;
    function onMove(ev: MouseEvent) {
      edgeMouseXRef.current = ev.clientX;
      const snapped = Math.round(((ev.clientX - startX) / PX_PER_SECOND) * 2) / 2;
      const newStart = Math.max(0, Math.min(endTime - MIN_DURATION, origStart + snapped));
      updateFreeElement(id, { startTime: newStart, durationInSeconds: Math.max(MIN_DURATION, endTime - newStart) });
    }
    function onUp() { isResizingRef.current = false; stopEdgeAutoScroll(); document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); }
    startEdgeAutoScroll();
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  function handleFreeElBodyMouseDown(e: React.MouseEvent, id: string) {
    if (isResizingRef.current) return;
    e.preventDefault(); e.stopPropagation();
    const el = freeElements.find(f => f.id === id);
    if (!el) return;
    const startX = e.clientX;
    const origStart = el.startTime ?? 0;
    let moved = false;
    function onMove(ev: MouseEvent) {
      moved = true;
      edgeMouseXRef.current = ev.clientX;
      updateFreeElement(id, { startTime: Math.max(0, origStart + Math.round(((ev.clientX - startX) / PX_PER_SECOND) * 2) / 2) });
    }
    function onUp() {
      stopEdgeAutoScroll();
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      if (!moved) { setSelectedSequenceId(null); setSelectedFreeElement(selectedFreeElementId === id ? null : id); }
    }
    startEdgeAutoScroll();
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  // ── Sequence block drag-to-reorder ────────────────────────────────────────

  function handleDragStart(e: React.DragEvent, id: string) {
    if (isResizingRef.current) { e.preventDefault(); return; }
    dragIdRef.current = id;
    e.dataTransfer.effectAllowed = 'move';
  }

  function handleDrop(e: React.DragEvent, targetId: string) {
    e.preventDefault();
    const srcId = dragIdRef.current;
    if (!srcId || srcId === targetId) return;
    const ids = sequences.map((s) => s.id);
    const reordered = [...ids];
    reordered.splice(ids.indexOf(srcId), 1);
    reordered.splice(ids.indexOf(targetId), 0, srcId);
    reorderSequences(reordered);
    dragIdRef.current = null;
  }

  // ── Layer drag-to-reorder (label column) ─────────────────────────────────

  function handleTrackMouseDown(e: React.MouseEvent, id: string) {
    e.preventDefault();
    const origIdx = effectiveLayerOrder.indexOf(id);
    setDraggingId(id);
    dropIdxRef.current = origIdx;

    function onMove(ev: MouseEvent) {
      const col = trackLabelsRef.current;
      if (!col) return;
      const rect = col.getBoundingClientRect();
      const relY = ev.clientY - rect.top + col.scrollTop - RULER_H;
      let cumY = 0;
      let insertIdx = effectiveLayerOrder.length;
      for (let i = 0; i < effectiveLayerOrder.length; i++) {
        const h = effectiveLayerOrder[i] === 'sequences' ? SEQ_TRACK_H : FREE_TRACK_H;
        if (relY < cumY + h / 2) { insertIdx = i; break; }
        cumY += h;
      }
      dropIdxRef.current = insertIdx;
      setDropIdx(insertIdx);
    }

    function onUp() {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      const newIdx = dropIdxRef.current;
      if (newIdx !== null && newIdx !== origIdx && newIdx !== origIdx + 1) {
        const newOrder = [...effectiveLayerOrder];
        newOrder.splice(origIdx, 1);
        newOrder.splice(newIdx > origIdx ? newIdx - 1 : newIdx, 0, id);
        setLayerOrder(newOrder);
      }
      setDraggingId(null);
      setDropIdx(null);
    }
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  // ── Media drop from panel ─────────────────────────────────────────────────

  function handleMediaDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDropTarget(false);
    const raw = e.dataTransfer.getData('application/x-media');
    if (!raw) return;
    const { url, type } = JSON.parse(raw) as { url: string; type: 'image' | 'animation' };
    const el = scrollRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const startTime = Math.max(0, Math.round(((e.clientX - rect.left + el.scrollLeft) / PX_PER_SECOND) * 2) / 2);
    const newId = generateObjectId();

    // Compute scroll offset at startTime using frame-based arithmetic (mirrors LivePreview drop handler)
    const fps = mergedTemplate?.layout.fps ?? 30;
    const scrollSpeed = mergedTemplate?.layout.scrollSpeed ?? 0;
    const frameAtStart = Math.floor(startTime * fps);
    let alignedScrollY = 0;
    let inScrollSequence = false;
    let segStartFrame = 0;
    for (const seq of sequences) {
      const segFrames = Math.ceil(seq.durationInSeconds * fps);
      const segEndFrame = segStartFrame + segFrames;
      if (frameAtStart >= segStartFrame && frameAtStart < segEndFrame) {
        if (seq.type === 'scroll') {
          alignedScrollY = ((frameAtStart - segStartFrame) / fps) * scrollSpeed;
          inScrollSequence = true;
        }
        break;
      }
      segStartFrame = segEndFrame;
    }

    const x = 760;
    const visualY = 540;
    const y = inScrollSequence ? visualY + alignedScrollY : visualY;
    const fixed = inScrollSequence ? undefined : true;

    addFreeElement({ id: newId, url, type, x, y, ...(fixed ? { fixed } : {}), startTime, durationInSeconds: 5 });
    // Place new layer at the top (above sequences and all existing layers)
    setLayerOrder([newId, ...effectiveLayerOrder]);
  }

  const playheadX = elapsed * PX_PER_SECOND;

  const resizeHandleDots = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, pointerEvents: 'none' }}>
      {[0, 1, 2].map((n) => <div key={n} style={{ width: 2, height: 2, borderRadius: '50%', background: 'rgba(255,255,255,0.3)' }} />)}
    </div>
  );

  return (
    <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>

      {/* ── Toolbar ──────────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 14px', borderBottom: '1px solid var(--border-subtle)', flexShrink: 0 }}>
        <button
          onClick={() => { if (elapsed >= totalDuration && totalDuration > 0) setElapsed(0); setIsPlaying(!isPlaying); }}
          style={{ padding: '3px 12px', fontSize: 11, fontWeight: 600, cursor: 'pointer', border: '1px solid var(--border-gold)', borderRadius: 'var(--r-sm)', background: 'var(--gold-glow)', color: 'var(--gold-20)', minWidth: 64 }}
        >
          {isPlaying ? '⏸' : '▶'}
        </button>
        <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--gold-20)', letterSpacing: '0.04em', minWidth: 40 }}>{formatTime(elapsed)}</span>
        <span style={{ fontSize: 11, color: 'var(--border-subtle)' }}>/</span>
        <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text-muted)', letterSpacing: '0.04em' }}>{formatTime(totalDuration)}</span>
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          {sequences.length} seg{sequences.length !== 1 ? 's' : ''}{freeElements.length > 0 ? ` · ${freeElements.length} layer${freeElements.length !== 1 ? 's' : ''}` : ''}
        </span>
        <div style={{ position: 'relative' }}>
          <button
            onClick={() => setShowAdd((v) => !v)}
            style={{ padding: '3px 10px', fontSize: 11, fontWeight: 600, cursor: 'pointer', border: '1px solid var(--border-gold)', borderRadius: 'var(--r-sm)', background: 'var(--gold-glow)', color: 'var(--gold-20)' }}
          >
            + Add
          </button>
          {showAdd && <AddSequenceForm onClose={() => setShowAdd(false)} />}
        </div>
      </div>

      {/* ── Two-column body ───────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', overflow: 'hidden' }}>

        {/* LEFT: fixed label column — overflow hidden, scrollTop synced from right */}
        <div ref={trackLabelsRef} style={{ width: LABEL_W, flexShrink: 0, borderRight: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', overflow: 'hidden', maxHeight: BODY_MAX_H }}>

          {/* ruler spacer — sticky to match ruler in right column */}
          <div style={{ height: RULER_H, flexShrink: 0, borderBottom: '1px solid var(--border-subtle)', position: 'sticky', top: 0, background: 'var(--bg-elevated)', zIndex: 5 }} />

          {/* drop zone spacer — top of stack */}
          <div style={{ height: DROP_ZONE_H, flexShrink: 0, borderBottom: '1px solid var(--border-subtle)' }} />

          {effectiveLayerOrder.map((entry, visualIdx) => {
            if (entry === 'sequences') {
              return (
                <div key="sequences" style={{ height: SEQ_TRACK_H, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', borderBottom: '1px solid var(--border-subtle)', position: 'relative' }}>
                  {dropIdx === visualIdx && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: 'var(--gold-30)', zIndex: 10 }} />}
                  <span style={{ fontSize: 8, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>SEQS</span>
                  {dropIdx === visualIdx + 1 && <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 2, background: 'var(--gold-30)', zIndex: 10 }} />}
                </div>
              );
            }

            const el = freeElements.find(f => f.id === entry);
            if (!el) return null;
            const meta = FREE_EL_META[el.type] ?? FREE_EL_META.image;
            const isAbove = visualIdx < seqLayerIdx;
            const isDragging = draggingId === el.id;
            const isSelectedEl = selectedFreeElementId === el.id;

            return (
              <div
                key={el.id}
                onClick={() => { setSelectedFreeElement(isSelectedEl ? null : el.id); setSelectedSequenceId(null); setSelectedCardElementId(null); }}
                style={{
                  height: FREE_TRACK_H, flexShrink: 0,
                  display: 'flex', alignItems: 'center', gap: 4, paddingLeft: 6,
                  borderBottom: '1px solid var(--border-subtle)',
                  borderLeft: isSelectedEl ? '2px solid var(--gold-30)' : '2px solid transparent',
                  opacity: isDragging ? 0.35 : 1,
                  position: 'relative',
                  background: isSelectedEl ? 'rgba(255,215,0,0.04)' : 'transparent',
                  transition: 'opacity 0.12s',
                  cursor: 'pointer',
                }}
              >
                {dropIdx === visualIdx && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: 'var(--gold-30)', zIndex: 10 }} />}
                <span
                  onMouseDown={(e) => { e.stopPropagation(); handleTrackMouseDown(e, el.id); }}
                  title="Drag to reorder layer"
                  style={{ cursor: 'grab', fontSize: 10, color: 'rgba(255,255,255,0.25)', userSelect: 'none', lineHeight: 1 }}
                >⠿</span>
                <span style={{ fontSize: 10, color: meta.textColor, lineHeight: 1 }}>{meta.icon}</span>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
                  <span style={{ fontSize: 8, color: 'var(--text-muted)', whiteSpace: 'nowrap', lineHeight: '1.3' }}>
                    L{freeLayerRank[el.id]}
                  </span>
                  <span style={{ fontSize: 7, color: isAbove ? 'rgba(94,234,212,0.6)' : 'rgba(255,255,255,0.2)', whiteSpace: 'nowrap', lineHeight: '1.3' }}>
                    {isAbove ? '↑ top' : '↓ btm'}
                  </span>
                </div>
              </div>
            );
          })}

          {/* Card sub-track label rows — only when a card seq is selected */}
          {selectedCardSeq && allCardElements.map((el) => {
            const _isText = el._isText;
            const label = _isText
              ? truncateLabel((el as CardTextElement).text ?? 'Text', 14)
              : truncateLabel((el as FreeElement).type ?? 'element', 14);
            const icon = _isText ? 'T' : (FREE_EL_META[(el as FreeElement).type]?.icon ?? '⬜');
            const isCardElSelected = selectedCardElementId === el.id;
            return (
              <div
                key={el.id}
                onClick={() => { setSelectedCardElementId(isCardElSelected ? null : el.id); setSelectedFreeElement(null); }}
                style={{
                  height: CARD_EL_TRACK_H, flexShrink: 0,
                  display: 'flex', alignItems: 'center', gap: 4, paddingLeft: 18,
                  borderBottom: '1px solid var(--border-subtle)',
                  borderLeft: isCardElSelected ? '2px solid rgba(168,85,247,0.8)' : '2px solid transparent',
                  background: isCardElSelected ? 'rgba(120,80,220,0.15)' : 'rgba(120,80,220,0.06)',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: 9, color: isCardElSelected ? 'rgba(220,180,255,1)' : 'rgba(180,130,255,0.7)', lineHeight: 1, fontWeight: 600 }}>{icon}</span>
                <span style={{ fontSize: 8, color: isCardElSelected ? 'rgba(220,180,255,0.9)' : 'rgba(200,170,255,0.6)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1 }}>{label}</span>
              </div>
            );
          })}

        </div>

        {/* RIGHT: scrollable content column — horizontal + vertical */}
        <div
          ref={scrollRef}
          style={{ flex: 1, overflowX: 'auto', overflowY: 'auto', position: 'relative', maxHeight: BODY_MAX_H }}
          onScroll={(e) => {
            if (trackLabelsRef.current) trackLabelsRef.current.scrollTop = (e.currentTarget).scrollTop;
          }}
        >
          <div style={{ width: timelineWidth, position: 'relative' }}>

            {/* Ruler — sticky so it stays visible while scrolling vertically */}
            <div
              style={{ height: RULER_H, position: 'sticky', top: 0, zIndex: 5, background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border-subtle)', userSelect: 'none', cursor: 'crosshair' }}
              onClick={(e) => { setElapsed(getSeekTime(e.clientX)); if (isPlaying) setIsPlaying(false); }}
            >
              {ticks.map(({ time, isMajor }) => (
                <div key={time} style={{ position: 'absolute', left: time * PX_PER_SECOND, top: 0, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', pointerEvents: 'none' }}>
                  <div style={{ width: 1, height: isMajor ? 10 : 5, background: isMajor ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.08)' }} />
                  {isMajor && <span style={{ position: 'absolute', top: 4, left: 3, fontSize: 9, color: 'var(--text-muted)', whiteSpace: 'nowrap', letterSpacing: '0.04em', pointerEvents: 'none' }}>{formatTime(time)}</span>}
                </div>
              ))}
            </div>

            {/* Drop zone — top of stack, new layers land above sequences */}
            <div
              style={{
                height: DROP_ZONE_H, width: Math.max(seqsContentWidth, 120),
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: `1px dashed ${isDropTarget ? 'var(--gold-30)' : 'var(--border-subtle)'}`,
                background: isDropTarget ? 'rgba(255,215,0,0.04)' : 'transparent',
                transition: 'border-color 0.15s, background 0.15s',
                margin: '2px 0', borderRadius: 'var(--r-sm)',
              }}
              onDragOver={(e) => { e.preventDefault(); setIsDropTarget(true); }}
              onDragLeave={() => setIsDropTarget(false)}
              onDrop={handleMediaDrop}
            >
              <span style={{ fontSize: 9, color: isDropTarget ? 'var(--gold-20)' : 'var(--text-muted)', pointerEvents: 'none', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                + drop media to add top layer
              </span>
            </div>

            {/* ── Track rows in layer order ───────────────────────────────── */}
            {effectiveLayerOrder.map((entry) => {

              // SEQS track
              if (entry === 'sequences') {
                return (
                  <div
                    key="sequences"
                    style={{ height: SEQ_TRACK_H, position: 'relative', cursor: 'crosshair', borderBottom: '1px solid var(--border-subtle)' }}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).dataset.blockId || (e.target as HTMLElement).dataset.resizeHandle) return;
                      setElapsed(getSeekTime(e.clientX));
                      if (isPlaying) setIsPlaying(false);
                    }}
                    onDragOver={(e) => {
                      if (e.dataTransfer.types.includes('application/x-card-element')) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }
                    }}
                    onDrop={(e) => {
                      const raw = e.dataTransfer.getData('application/x-card-element');
                      if (raw) { e.preventDefault(); const d = JSON.parse(raw); moveCardElementToVideo(d.seqId, d.elId, d.isText, d.element, d.cardStartTime, d.cardDuration); }
                    }}
                  >
                    {sequences.map((seq, i) => {
                      const meta = TYPE_META[seq.type];
                      const leftPx = segmentStarts[i] * PX_PER_SECOND;
                      const widthPx = Math.max(seq.durationInSeconds * PX_PER_SECOND - 2, 20);
                      const isSelected = selectedSequenceId === seq.id;
                      return (
                        <div
                          key={seq.id}
                          data-block-id={seq.id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, seq.id)}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = e.dataTransfer.types.includes('application/x-free-element') && CARD_TYPES.has(seq.type) ? 'move' : 'copy';
                          }}
                          onDrop={(e) => {
                            e.stopPropagation();
                            const freeRaw = e.dataTransfer.getData('application/x-free-element');
                            if (freeRaw && CARD_TYPES.has(seq.type)) {
                              const { elId } = JSON.parse(freeRaw);
                              moveVideoFreeElementToCard(elId, seq.id);
                              return;
                            }
                            handleDrop(e, seq.id);
                          }}
                          onClick={(e) => { e.stopPropagation(); setSelectedFreeElement(null); setSelectedSequenceId(isSelected ? null : seq.id); }}
                          title={`${seq.label ?? meta.label} — ${seq.durationInSeconds}s`}
                          style={{
                            position: 'absolute', top: 4, left: leftPx, width: widthPx, height: 44,
                            background: meta.bg, border: `1px solid ${isSelected ? 'var(--gold-30)' : meta.border}`,
                            borderRadius: 'var(--r-sm)', cursor: 'grab',
                            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                            gap: 1, overflow: 'hidden',
                            boxShadow: isSelected ? '0 0 0 2px var(--gold-40)' : 'none',
                            transition: 'box-shadow 0.15s', userSelect: 'none', zIndex: isSelected ? 5 : 2,
                          }}
                        >
                          <span style={{ fontSize: 9, fontWeight: 700, color: isSelected ? 'var(--gold-20)' : meta.textColor, letterSpacing: '0.06em', textTransform: 'uppercase', pointerEvents: 'none' }}>{meta.label}</span>
                          {widthPx > 44 && <span style={{ fontSize: 8, color: 'var(--text-muted)', pointerEvents: 'none' }}>{seq.durationInSeconds}s</span>}
                          <div data-resize-handle="true" onMouseDown={(e) => handleLeftResizeStart(e, seq.id, i)} onClick={(e) => e.stopPropagation()}
                            style={{ position: 'absolute', left: 0, top: 0, width: 8, height: '100%', cursor: 'col-resize', background: 'linear-gradient(to left, transparent, rgba(255,255,255,0.12))', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {resizeHandleDots}
                          </div>
                          <div data-resize-handle="true" onMouseDown={(e) => handleResizeStart(e, seq.id)} onClick={(e) => e.stopPropagation()}
                            style={{ position: 'absolute', right: 0, top: 0, width: 8, height: '100%', cursor: 'col-resize', background: 'linear-gradient(to right, transparent, rgba(255,255,255,0.12))', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {resizeHandleDots}
                          </div>
                        </div>
                      );
                    })}
                    {sequences.length === 0 && (
                      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>No sequences — click "+ Add" to start</span>
                      </div>
                    )}
                  </div>
                );
              }

              // Free element track
              const el = freeElements.find(f => f.id === entry);
              if (!el) return null;
              const meta = FREE_EL_META[el.type] ?? FREE_EL_META.image;
              const elStart   = el.startTime ?? 0;
              const elDur     = el.durationInSeconds ?? Math.max(totalDuration - elStart, MIN_DURATION);
              const leftPx    = elStart * PX_PER_SECOND;
              const widthPx   = Math.max(elDur * PX_PER_SECOND - 2, 20);
              const isSelected = selectedFreeElementId === el.id;

              return (
                <div
                  key={el.id}
                  style={{ height: FREE_TRACK_H, position: 'relative', cursor: 'crosshair', borderBottom: '1px solid var(--border-subtle)' }}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).dataset.freeElId) return;
                    setElapsed(getSeekTime(e.clientX));
                    if (isPlaying) setIsPlaying(false);
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    const cardRaw = e.dataTransfer.getData('application/x-card-element');
                    if (cardRaw) {
                      e.preventDefault();
                      const d = JSON.parse(cardRaw);
                      moveCardElementToVideo(d.seqId, d.elId, d.isText, d.element, d.cardStartTime, d.cardDuration);
                      return;
                    }
                    handleMediaDrop(e);
                  }}
                >
                  <div
                    data-free-el-id={el.id}
                    onMouseDown={(e) => handleFreeElBodyMouseDown(e, el.id)}
                    title={`${el.type === 'image' ? 'Image' : el.type} — ${elDur}s @ ${elStart}s`}
                    style={{
                      position: 'absolute', top: 4, left: leftPx, width: widthPx, height: FREE_TRACK_H - 8,
                      background: meta.bg, border: `1px solid ${isSelected ? 'var(--gold-30)' : meta.border}`,
                      borderRadius: 'var(--r-sm)', cursor: 'grab',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, overflow: 'hidden',
                      boxShadow: isSelected ? '0 0 0 2px var(--gold-40)' : 'none',
                      transition: 'box-shadow 0.15s', userSelect: 'none', zIndex: isSelected ? 5 : 2,
                    }}
                  >
                    <span style={{ fontSize: 8, color: isSelected ? 'var(--gold-20)' : meta.textColor, pointerEvents: 'none', letterSpacing: '0.04em' }}>{meta.icon}</span>
                    {widthPx > 36 && <span style={{ fontSize: 8, color: isSelected ? 'var(--gold-20)' : meta.textColor, pointerEvents: 'none' }}>{elDur}s</span>}
                    {/* Drag-to-card handle — separate draggable so it doesn't conflict with mousedown repositioning */}
                    {widthPx > 28 && (
                      <div
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('application/x-free-element', JSON.stringify({ elId: el.id }));
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => e.stopPropagation()}
                        title="Drag onto a card sequence to move element there"
                        style={{
                          position: 'absolute', top: 2, right: 10, width: 10, height: 10,
                          cursor: 'grab', display: 'flex', alignItems: 'center', justifyContent: 'center',
                          zIndex: 15, opacity: 0.5, fontSize: 8, color: meta.textColor,
                        }}
                      >⇱</div>
                    )}
                    <div onMouseDown={(e) => handleFreeElLeftResize(e, el.id)} onClick={(e) => e.stopPropagation()}
                      style={{ position: 'absolute', left: 0, top: 0, width: 8, height: '100%', cursor: 'col-resize', background: 'linear-gradient(to left, transparent, rgba(255,255,255,0.12))', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {resizeHandleDots}
                    </div>
                    <div onMouseDown={(e) => handleFreeElRightResize(e, el.id)} onClick={(e) => e.stopPropagation()}
                      style={{ position: 'absolute', right: 0, top: 0, width: 8, height: '100%', cursor: 'col-resize', background: 'linear-gradient(to right, transparent, rgba(255,255,255,0.12))', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {resizeHandleDots}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Card sub-track content rows */}
            {selectedCardSeq && (() => {
              const cardIdx = sequences.findIndex(s => s.id === selectedSequenceId);
              const cardStartPx = (segmentStarts[cardIdx] ?? 0) * PX_PER_SECOND;
              const cardWidthPx = Math.max(selectedCardSeq.durationInSeconds * PX_PER_SECOND - 2, 20);
              return allCardElements.map((el) => {
                const _isText = el._isText;
                const icon = _isText ? 'T' : (FREE_EL_META[(el as FreeElement).type]?.icon ?? '⬜');
                const label = _isText
                  ? truncateLabel((el as CardTextElement).text ?? 'Text', 12)
                  : truncateLabel((el as FreeElement).type ?? 'element', 12);
                const isCardElSelected = selectedCardElementId === el.id;
                return (
                  <div
                    key={el.id}
                    style={{ height: CARD_EL_TRACK_H, position: 'relative', borderBottom: '1px solid var(--border-subtle)', background: isCardElSelected ? 'rgba(120,80,220,0.12)' : 'rgba(120,80,220,0.04)' }}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest('[data-card-el-id]')) return;
                      setElapsed(getSeekTime(e.clientX));
                    }}
                  >
                    <div
                      data-card-el-id={el.id}
                      draggable
                      onClick={(e) => { e.stopPropagation(); setSelectedCardElementId(isCardElSelected ? null : el.id); setSelectedFreeElement(null); }}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/x-card-element', JSON.stringify({
                          seqId: selectedSequenceId,
                          elId: el.id,
                          isText: _isText,
                          element: el,
                          cardStartTime: segmentStarts[cardIdx] ?? 0,
                          cardDuration: selectedCardSeq.durationInSeconds,
                        }));
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      title={`${_isText ? 'Text' : 'Element'}: ${label}`}
                      style={{
                        position: 'absolute', top: 4, left: cardStartPx, width: cardWidthPx, height: CARD_EL_TRACK_H - 8,
                        background: isCardElSelected ? 'rgba(168,85,247,0.35)' : 'rgba(140,90,255,0.25)',
                        border: `1px solid ${isCardElSelected ? 'var(--gold-30)' : 'rgba(180,130,255,0.5)'}`,
                        borderRadius: 'var(--r-sm)', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, overflow: 'hidden',
                        boxShadow: isCardElSelected ? '0 0 0 2px var(--gold-40)' : 'none',
                        userSelect: 'none',
                      }}
                    >
                      <span style={{ fontSize: 9, color: isCardElSelected ? 'var(--gold-20)' : 'rgba(220,190,255,0.9)', pointerEvents: 'none', fontWeight: 600 }}>{icon}</span>
                      {cardWidthPx > 40 && <span style={{ fontSize: 8, color: isCardElSelected ? 'var(--gold-20)' : 'rgba(200,170,255,0.7)', pointerEvents: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: cardWidthPx - 24 }}>{label}</span>}
                    </div>
                  </div>
                );
              });
            })()}

            {/* Playhead */}
            <div style={{ position: 'absolute', top: 0, left: playheadX, width: 1, height: '100%', background: 'var(--gold-30)', pointerEvents: 'none', zIndex: 20 }}>
              <div style={{ position: 'absolute', top: 0, left: -4, width: 0, height: 0, borderLeft: '5px solid transparent', borderRight: '5px solid transparent', borderTop: '7px solid var(--gold-30)' }} />
            </div>
            <div onMouseDown={handlePlayheadMouseDown} style={{ position: 'absolute', top: 0, left: playheadX - 5, width: 11, height: '100%', cursor: 'ew-resize', zIndex: 21, background: 'transparent' }} />

          </div>
        </div>
      </div>
    </div>
  );
}
