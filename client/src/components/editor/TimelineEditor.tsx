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

const TYPE_ICON: Record<SequenceType, string> = {
  'card':         '🃏',
  'opening-card': '▶',
  'name-card':    '✦',
  'scroll':       '⟳',
  'end-card':     '■',
  'split-screen': '⊡',
  'ai-html':      '✺',
};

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
  'ai-html': { bg: 'rgba(168,85,247,0.18)', border: 'rgba(168,85,247,0.55)', textColor: 'rgba(216,180,254,0.95)', icon: 'AI' },
  backdrop:  { bg: 'rgba(148,163,184,0.14)', border: 'rgba(148,163,184,0.45)', textColor: 'rgba(203,213,225,0.95)', icon: '▨'  },
  border:    { bg: 'rgba(148,163,184,0.14)', border: 'rgba(148,163,184,0.45)', textColor: 'rgba(203,213,225,0.95)', icon: '▢'  },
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

type FormChoice = 'opening-card' | 'closing-card' | 'scroll' | 'ai-html' | 'ai-html-overlay';

function AddSequenceForm({ onClose }: { onClose: () => void }) {
  const [choice, setChoice] = useState<FormChoice>('opening-card');
  const [duration, setDuration] = useState<number>(DEFAULT_DURATIONS['card']);
  const { addSequence, addFreeElement } = useProjectStore();

  function handleChoiceChange(c: FormChoice) {
    setChoice(c);
    const durKey: SequenceType = c === 'scroll' ? 'scroll' : c === 'ai-html' || c === 'ai-html-overlay' ? 'ai-html' : 'card';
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
        <option value="ai-html">AI Scene (sequence)</option>
        <option value="ai-html-overlay">AI Scene (overlay)</option>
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
            if (choice === 'ai-html-overlay') {
              addFreeElement({
                id: generateObjectId(),
                type: 'ai-html',
                x: 0, y: 0, width: 1920, height: 1080, fixed: true,
                startTime: 0,
                durationInSeconds: duration,
                htmlConfig: { html: '', prompt: '' },
              } as any);
              onClose();
              return;
            }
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
    selectedSequenceId, setSelectedSequenceId, updateSequence, setSequenceStartTime, moveInLayerOrder,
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

  // Effective stacking order as nested rows (string[][]). Each inner array = one layer row
  // whose items share the same z-position. Legacy flat `string[]` and the 'sequences'
  // marker are expanded here for any in-memory state that hasn't been re-saved yet.
  const effectiveRows = useMemo<string[][]>(() => {
    const raw: any = activeVideo?.layerOrder;
    const seqIds = sequences.map(s => s.id);
    const freeIds = freeElements.map(e => e.id);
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
  }, [activeVideo?.layerOrder, sequences, freeElements]);

  // Row index (0-based) of each item.
  const rowIndexById = useMemo(() => {
    const m: Record<string, number> = {};
    effectiveRows.forEach((row, i) => row.forEach(id => { m[id] = i; }));
    return m;
  }, [effectiveRows]);
  // Row rank (1-based) for label display.
  const layerRank = useMemo(() => {
    const m: Record<string, number> = {};
    effectiveRows.forEach((row, i) => row.forEach(id => { m[id] = i + 1; }));
    return m;
  }, [effectiveRows]);
  // Does this row contain any sequence? (drives row height)
  const rowIsSeqBand = useMemo(() => {
    const seqIdSet = new Set(sequences.map(s => s.id));
    return effectiveRows.map(row => row.some(id => seqIdSet.has(id)));
  }, [effectiveRows, sequences]);

  // Map sequence.id → effective start time (falls back to sequential if no explicit startTime)
  const seqStartById = useMemo(() => {
    const m = new Map<string, number>();
    let cursor = 0;
    for (const s of sequences) {
      const start = typeof s.startTime === 'number' ? s.startTime : cursor;
      m.set(s.id, start);
      cursor = Math.max(cursor, start + s.durationInSeconds);
    }
    return m;
  }, [sequences]);
  const getSeqStart = (id: string) => seqStartById.get(id) ?? 0;

  const [showAdd, setShowAdd] = useState(false);
  const [draggingId, setDraggingId]   = useState<string | null>(null);
  type DropMode = 'insert-before' | 'insert-after' | 'merge' | 'reject';
  type DropState = { rowIdx: number; mode: DropMode } | null;
  const [dropState, setDropState] = useState<DropState>(null);
  const dropStateRef = useRef<DropState>(null);
  const [isDropTarget, setIsDropTarget] = useState(false);

  const scrollRef      = useRef<HTMLDivElement>(null);
  const trackLabelsRef = useRef<HTMLDivElement>(null);
  const dragIdRef      = useRef<string | null>(null);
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

  const segmentStarts = useMemo(() => sequences.map(seq => getSeqStart(seq.id)), [sequences, seqStartById]);

  // ── Item time-range lookup (for overlap detection during vertical drop) ────
  function getItemTimeRange(id: string): [number, number] | null {
    const seq = sequences.find(s => s.id === id);
    if (seq) {
      const start = getSeqStart(seq.id);
      return [start, start + seq.durationInSeconds];
    }
    const el = freeElements.find(f => f.id === id);
    if (el) {
      const start = el.startTime ?? 0;
      const dur   = el.durationInSeconds ?? Math.max(totalDuration - start, MIN_DURATION);
      return [start, start + dur];
    }
    return null;
  }
  function rangesOverlap(a: [number, number], b: [number, number]): boolean {
    return a[0] < b[1] && b[0] < a[1];
  }
  // Whether a drop-into-row-N would merge OK (no temporal overlap between draggedId and any other id in the row).
  function canMergeInto(draggedId: string, targetRowIdx: number): boolean {
    const row = effectiveRows[targetRowIdx] ?? [];
    const dragged = getItemTimeRange(draggedId);
    if (!dragged) return true;
    for (const otherId of row) {
      if (otherId === draggedId) continue;
      const other = getItemTimeRange(otherId);
      if (other && rangesOverlap(dragged, other)) return false;
    }
    return true;
  }

  // Compute drop target from cursor Y over the timeline (label column coordinate space).
  // Returns { rowIdx, mode }: mode is 'insert-before' | 'insert-after' | 'merge' | 'reject'.
  //   Upper 25 % of a row → insert-before that row
  //   Lower 25 %          → insert-after that row
  //   Middle 50 %         → merge (or reject if temporal overlap with existing row items)
  function computeDropTargetFromY(clientY: number, draggedId: string): DropState {
    const col = trackLabelsRef.current;
    if (!col) return null;
    const rect = col.getBoundingClientRect();
    const relY = clientY - rect.top + col.scrollTop - RULER_H;
    let cumY = 0;
    for (let i = 0; i < effectiveRows.length; i++) {
      const h = rowIsSeqBand[i] ? SEQ_TRACK_H : FREE_TRACK_H;
      if (relY < cumY + h) {
        const localY = relY - cumY;
        if (localY < h * 0.25) return { rowIdx: i, mode: 'insert-before' };
        if (localY > h * 0.75) return { rowIdx: i, mode: 'insert-after' };
        return { rowIdx: i, mode: canMergeInto(draggedId, i) ? 'merge' : 'reject' };
      }
      cumY += h;
    }
    // Below all rows → insert as new bottom row.
    return { rowIdx: effectiveRows.length - 1, mode: 'insert-after' };
  }

  function commitDrop(id: string, state: DropState) {
    if (!state || state.mode === 'reject') return;
    const srcRowIdx = rowIndexById[id];
    if (srcRowIdx === undefined) return;
    // No-op scenarios: item is already sole occupant of an adjacent target position.
    if (state.mode === 'insert-before' && srcRowIdx === state.rowIdx && effectiveRows[srcRowIdx].length === 1) return;
    if (state.mode === 'insert-after'  && srcRowIdx === state.rowIdx && effectiveRows[srcRowIdx].length === 1) return;
    if (state.mode === 'merge'         && srcRowIdx === state.rowIdx) return;
    moveInLayerOrder(id, state.rowIdx, state.mode);
  }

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

  function handleSeqLeftResize(e: React.MouseEvent, id: string) {
    e.preventDefault(); e.stopPropagation();
    isResizingRef.current = true;
    const seq = sequences.find(s => s.id === id);
    if (!seq) return;
    const startX = e.clientX;
    const origStart = getSeqStart(id);
    const origDur = seq.durationInSeconds;
    const endTime = origStart + origDur;
    function onMove(ev: MouseEvent) {
      edgeMouseXRef.current = ev.clientX;
      const snapped = Math.round(((ev.clientX - startX) / PX_PER_SECOND) * 2) / 2;
      const newStart = Math.max(0, Math.min(endTime - MIN_DURATION, origStart + snapped));
      setSequenceStartTime(id, newStart);
      updateSequence(id, { durationInSeconds: Math.max(MIN_DURATION, endTime - newStart) });
    }
    function onUp() { isResizingRef.current = false; stopEdgeAutoScroll(); document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); }
    startEdgeAutoScroll();
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  function handleSeqBodyMouseDown(e: React.MouseEvent, id: string) {
    if (isResizingRef.current) return;
    e.preventDefault(); e.stopPropagation();
    const origStart = getSeqStart(id);
    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;
    let mode: 'none' | 'horizontal' | 'vertical' = 'none';
    const isSelected = selectedSequenceId === id;
    function onMove(ev: MouseEvent) {
      moved = true;
      edgeMouseXRef.current = ev.clientX;
      if (mode === 'none') {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        mode = Math.abs(dy) > Math.abs(dx) ? 'vertical' : 'horizontal';
        if (mode === 'vertical') {
          stopEdgeAutoScroll();
          startLayerDrag(id);
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          return;
        }
      }
      const newStart = Math.max(0, origStart + Math.round(((ev.clientX - startX) / PX_PER_SECOND) * 2) / 2);
      setSequenceStartTime(id, newStart);
    }
    function onUp() {
      stopEdgeAutoScroll();
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      if (!moved) { setSelectedFreeElement(null); setSelectedSequenceId(isSelected ? null : id); }
    }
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
    const startY = e.clientY;
    const origStart = el.startTime ?? 0;
    let moved = false;
    let mode: 'none' | 'horizontal' | 'vertical' = 'none';
    function onMove(ev: MouseEvent) {
      moved = true;
      edgeMouseXRef.current = ev.clientX;
      if (mode === 'none') {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        mode = Math.abs(dy) > Math.abs(dx) ? 'vertical' : 'horizontal';
        if (mode === 'vertical') {
          stopEdgeAutoScroll();
          startLayerDrag(id);
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          return;
        }
      }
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
  // (Retained for card-nested drag/drop wiring; layer-order changes go through
  //  handleTrackMouseDown / moveInLayerOrder instead.)

  function handleDragStart(e: React.DragEvent, id: string) {
    if (isResizingRef.current) { e.preventDefault(); return; }
    dragIdRef.current = id;
    e.dataTransfer.effectAllowed = 'move';
  }

  function handleDrop(_e: React.DragEvent, _targetId: string) {
    dragIdRef.current = null;
  }

  // ── Layer drag-to-reorder (label column + block bodies) ─────────────────
  // Shared helper: start a vertical layer-reorder drag session for the given item id.
  function startLayerDrag(id: string) {
    setDraggingId(id);
    dropStateRef.current = null;
    setDropState(null);

    function onMove(ev: MouseEvent) {
      const next = computeDropTargetFromY(ev.clientY, id);
      dropStateRef.current = next;
      setDropState(next);
    }
    function onUp() {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      commitDrop(id, dropStateRef.current);
      setDraggingId(null);
      setDropState(null);
      dropStateRef.current = null;
    }
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  function handleTrackMouseDown(e: React.MouseEvent, id: string) {
    e.preventDefault();
    startLayerDrag(id);
  }

  // ── Media drop from panel ─────────────────────────────────────────────────

  function handleMediaDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDropTarget(false);
    const raw = e.dataTransfer.getData('application/x-media');
    if (!raw) return;
    const { url, type, category } = JSON.parse(raw) as { url: string; type: 'image' | 'animation'; category?: string };
    const el = scrollRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const startTime = Math.max(0, Math.round(((e.clientX - rect.left + el.scrollLeft) / PX_PER_SECOND) * 2) / 2);
    const newId = generateObjectId();

    // Cinematic categories become fullscreen backdrop/border layers. The store
    // fills in fullscreen width/height/x/y/fixed defaults for these types.
    const cinematicType = category === 'backdrop' ? 'backdrop'
                        : category === 'border'   ? 'border'
                        : null;
    if (cinematicType) {
      addFreeElement(
        { id: newId, url, type: cinematicType, x: 0, y: 0, startTime } as any,
        cinematicType === 'backdrop' ? 'bottom' : 'top',
      );
      return;
    }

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

    addFreeElement({ id: newId, url, type, x, y, ...(fixed ? { fixed } : {}), startTime, durationInSeconds: 5 } as any);
    // addFreeElement already places new element at the top of layerOrder.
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

          {effectiveRows.map((row, rowIdx) => {
            const isSeqBand = rowIsSeqBand[rowIdx];
            const rowHeight = isSeqBand ? SEQ_TRACK_H : FREE_TRACK_H;
            // Represent the whole row by its FIRST item's meta (label/color).
            const firstId = row[0];
            const firstSeq = sequences.find(s => s.id === firstId);
            const firstEl  = firstSeq ? null : freeElements.find(f => f.id === firstId);
            const meta = firstSeq ? TYPE_META[firstSeq.type]
                       : firstEl  ? (FREE_EL_META[firstEl.type as keyof typeof FREE_EL_META] ?? FREE_EL_META.image)
                       : { bg: 'transparent', border: 'var(--border-subtle)', textColor: 'var(--text-muted)', label: 'row' };
            const rowLabel = firstSeq ? (firstSeq.label ?? (meta as any).label)
                           : firstEl  ? (
                                firstEl.type === 'backdrop' ? 'Backdrop'
                              : firstEl.type === 'border'   ? 'Border'
                              : firstEl.text ? `"${firstEl.text.slice(0, 10)}${firstEl.text.length > 10 ? '…' : ''}"`
                              : firstEl.type
                             )
                           : 'row';
            const extra = row.length > 1 ? ` +${row.length - 1}` : '';
            const anySelected = row.some(id => selectedSequenceId === id || selectedFreeElementId === id);
            const anyDragging = row.some(id => draggingId === id);
            const rowDrop = dropState && dropState.rowIdx === rowIdx ? dropState.mode : null;
            const bg = rowDrop === 'merge' ? 'rgba(52,211,153,0.15)'
                     : rowDrop === 'reject' ? 'rgba(239,68,68,0.15)'
                     : anySelected ? 'rgba(255,215,0,0.06)' : meta.bg;
            const borderColor = rowDrop === 'merge' ? 'rgba(52,211,153,0.7)'
                              : rowDrop === 'reject' ? 'rgba(239,68,68,0.7)'
                              : (anySelected ? 'var(--gold-30)' : (meta as any).border);
            return (
              <div
                key={`row-${rowIdx}`}
                onClick={() => {
                  const target = row[0];
                  if (firstSeq) { setSelectedSequenceId(selectedSequenceId === target ? null : target); setSelectedFreeElement(null); setSelectedCardElementId(null); }
                  else if (firstEl) { setSelectedFreeElement(selectedFreeElementId === target ? null : target); setSelectedSequenceId(null); setSelectedCardElementId(null); }
                }}
                title={`Row ${rowIdx + 1} · ${row.length} item${row.length > 1 ? 's' : ''}`}
                style={{
                  height: rowHeight, flexShrink: 0,
                  display: 'flex', alignItems: 'center', gap: 4, paddingLeft: 6,
                  borderBottom: '1px solid var(--border-subtle)',
                  borderLeft: `2px solid ${borderColor}`,
                  opacity: anyDragging ? 0.35 : 1,
                  position: 'relative',
                  background: bg,
                  cursor: 'pointer',
                  transition: 'background 0.1s',
                }}
              >
                {rowDrop === 'insert-before' && <div style={{ position: 'absolute', top: -1, left: 0, right: 0, height: 2, background: 'var(--gold-30)', zIndex: 10 }} />}
                {rowDrop === 'insert-after'  && <div style={{ position: 'absolute', bottom: -1, left: 0, right: 0, height: 2, background: 'var(--gold-30)', zIndex: 10 }} />}
                <span
                  onMouseDown={(e) => { e.stopPropagation(); handleTrackMouseDown(e, firstId); }}
                  title="Drag to reorder layer"
                  style={{ cursor: 'grab', fontSize: 10, color: 'rgba(255,255,255,0.25)', userSelect: 'none', lineHeight: 1 }}
                >⠿</span>
                {firstSeq && <span style={{ fontSize: 11, lineHeight: 1, flexShrink: 0 }}>{TYPE_ICON[firstSeq.type]}</span>}
                {firstEl  && <span style={{ fontSize: 10, color: (meta as any).textColor, lineHeight: 1, flexShrink: 0 }}>{(meta as any).icon}</span>}
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
                  <span style={{ fontSize: firstSeq ? 9 : 8, fontWeight: firstSeq ? 700 : 600, color: (meta as any).textColor, letterSpacing: '0.06em', textTransform: firstSeq ? 'uppercase' : 'none', whiteSpace: 'nowrap', lineHeight: '1.3', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {rowLabel}{extra}
                  </span>
                  <span style={{ fontSize: 7, color: 'var(--text-muted)', whiteSpace: 'nowrap', lineHeight: '1.3' }}>
                    L{rowIdx + 1}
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
                height: DROP_ZONE_H, width: timelineWidth,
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

            {/* ── Track rows in layer order (nested) ───────────────────────── */}
            {effectiveRows.map((row, rowIdx) => {
              const isSeqBand = rowIsSeqBand[rowIdx];
              const rowHeight = isSeqBand ? SEQ_TRACK_H : FREE_TRACK_H;
              const rowDrop = dropState && dropState.rowIdx === rowIdx ? dropState.mode : null;
              const rowBg = rowDrop === 'merge' ? 'rgba(52,211,153,0.08)'
                          : rowDrop === 'reject' ? 'rgba(239,68,68,0.08)'
                          : 'transparent';
              return (
                <div
                  key={`row-${rowIdx}`}
                  style={{ height: rowHeight, position: 'relative', cursor: 'crosshair', borderBottom: '1px solid var(--border-subtle)', background: rowBg, transition: 'background 0.1s' }}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).dataset.blockId || (e.target as HTMLElement).dataset.freeElId || (e.target as HTMLElement).dataset.resizeHandle) return;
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
                  {rowDrop === 'insert-before' && <div style={{ position: 'absolute', top: -1, left: 0, right: 0, height: 2, background: 'var(--gold-30)', zIndex: 10 }} />}
                  {rowDrop === 'insert-after'  && <div style={{ position: 'absolute', bottom: -1, left: 0, right: 0, height: 2, background: 'var(--gold-30)', zIndex: 10 }} />}

                  {row.map((entryId) => {
                    // ── Sequence block ────────────────────────────────
                    const seq = sequences.find(s => s.id === entryId);
                    if (seq) {
                      const meta = TYPE_META[seq.type];
                      const leftPx = getSeqStart(seq.id) * PX_PER_SECOND;
                      const widthPx = Math.max(seq.durationInSeconds * PX_PER_SECOND - 2, 20);
                      const isSelected = selectedSequenceId === seq.id;
                      return (
                        <div
                          key={seq.id}
                          data-block-id={seq.id}
                          onMouseDown={(e) => handleSeqBodyMouseDown(e, seq.id)}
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
                          title={`${seq.label ?? meta.label} — ${seq.durationInSeconds}s @ ${getSeqStart(seq.id)}s`}
                          style={{
                            position: 'absolute', top: 4, left: leftPx, width: widthPx, height: rowHeight - 8,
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
                          <div data-resize-handle="true" onMouseDown={(e) => handleSeqLeftResize(e, seq.id)} onClick={(e) => e.stopPropagation()}
                            style={{ position: 'absolute', left: 0, top: 0, width: 8, height: '100%', cursor: 'col-resize', background: 'linear-gradient(to left, transparent, rgba(255,255,255,0.12))', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {resizeHandleDots}
                          </div>
                          <div data-resize-handle="true" onMouseDown={(e) => handleResizeStart(e, seq.id)} onClick={(e) => e.stopPropagation()}
                            style={{ position: 'absolute', right: 0, top: 0, width: 8, height: '100%', cursor: 'col-resize', background: 'linear-gradient(to right, transparent, rgba(255,255,255,0.12))', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {resizeHandleDots}
                          </div>
                        </div>
                      );
                    }

                    // ── Free element block ────────────────────────────
                    const el = freeElements.find(f => f.id === entryId);
                    if (!el) return null;
                    const meta = FREE_EL_META[el.type as keyof typeof FREE_EL_META] ?? FREE_EL_META.image;
                    const elStart   = el.startTime ?? 0;
                    const elDur     = el.durationInSeconds ?? Math.max(totalDuration - elStart, MIN_DURATION);
                    const leftPx    = elStart * PX_PER_SECOND;
                    const widthPx   = Math.max(elDur * PX_PER_SECOND - 2, 20);
                    const isSelected = selectedFreeElementId === el.id;
                    return (
                      <div
                        key={el.id}
                        data-free-el-id={el.id}
                        onMouseDown={(e) => handleFreeElBodyMouseDown(e, el.id)}
                        title={`${
                          el.type === 'image' ? 'Image'
                          : el.type === 'backdrop' ? 'Backdrop'
                          : el.type === 'border' ? 'Border'
                          : el.type
                        } — ${elDur}s @ ${elStart}s`}
                        style={{
                          position: 'absolute', top: 4, left: leftPx, width: widthPx, height: rowHeight - 8,
                          background: meta.bg, border: `1px solid ${isSelected ? 'var(--gold-30)' : meta.border}`,
                          borderRadius: 'var(--r-sm)', cursor: 'grab',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, overflow: 'hidden',
                          boxShadow: isSelected ? '0 0 0 2px var(--gold-40)' : 'none',
                          transition: 'box-shadow 0.15s', userSelect: 'none', zIndex: isSelected ? 5 : 2,
                        }}
                      >
                        <span style={{ fontSize: 8, color: isSelected ? 'var(--gold-20)' : meta.textColor, pointerEvents: 'none', letterSpacing: '0.04em' }}>{meta.icon}</span>
                        {widthPx > 36 && <span style={{ fontSize: 8, color: isSelected ? 'var(--gold-20)' : meta.textColor, pointerEvents: 'none' }}>{elDur}s</span>}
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
                    );
                  })}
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
