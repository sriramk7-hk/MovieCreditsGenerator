'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useProjectStore } from '../../store/projectStore';
import type { VideoSequence, SequenceType } from '@shared/types/project.types';
import { generateObjectId } from '@shared/utils/positionUtils';

const PX_PER_SECOND = 8;
const MIN_DURATION = 0.5;

const TYPE_META: Record<SequenceType, { bg: string; border: string; label: string; textColor: string }> = {
  'card': {
    bg: 'rgba(255,215,0,0.12)',
    border: 'rgba(255,215,0,0.4)',
    label: 'Card',
    textColor: 'var(--gold-20)',
  },
  'opening-card': {
    bg: 'rgba(255,215,0,0.08)',
    border: 'rgba(255,215,0,0.25)',
    label: 'Opening',
    textColor: 'var(--gold-20)',
  },
  'name-card': {
    bg: 'rgba(168,85,247,0.08)',
    border: 'rgba(168,85,247,0.3)',
    label: 'Name',
    textColor: 'rgba(192,132,252,0.9)',
  },
  'scroll': {
    bg: 'rgba(255,255,255,0.04)',
    border: 'rgba(255,255,255,0.1)',
    label: 'Roll',
    textColor: 'var(--text-primary)',
  },
  'end-card': {
    bg: 'rgba(20,184,166,0.08)',
    border: 'rgba(20,184,166,0.25)',
    label: 'End',
    textColor: 'rgba(94,234,212,0.85)',
  },
};

const DEFAULT_DURATIONS: Record<SequenceType, number> = {
  'card': 5,
  'opening-card': 5,
  'name-card': 4,
  'scroll': 60,
  'end-card': 5,
};

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function getTickConfig(total: number): { major: number; minor: number } {
  if (total <= 30)  return { major: 10, minor: 2 };
  if (total <= 120) return { major: 30, minor: 10 };
  if (total <= 300) return { major: 60, minor: 15 };
  if (total <= 600) return { major: 120, minor: 30 };
  return { major: 300, minor: 60 };
}

// ── AddSequenceForm ──────────────────────────────────────────────────────────

function AddSequenceForm({ onClose }: { onClose: () => void }) {
  const [type, setType] = useState<SequenceType>('card');
  const [duration, setDuration] = useState<number>(DEFAULT_DURATIONS['card']);
  const { addSequence } = useProjectStore();

  function handleTypeChange(t: SequenceType) {
    setType(t);
    setDuration(DEFAULT_DURATIONS[t]);
  }

  function handleAdd() {
    addSequence({ id: generateObjectId(), type, durationInSeconds: duration });
    onClose();
  }

  const inputStyle: React.CSSProperties = {
    padding: '6px 10px',
    fontSize: 12,
    background: 'var(--bg-input)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--r-sm)',
    color: 'var(--text-primary)',
    outline: 'none',
    width: '100%',
  };

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 'calc(100% + 6px)',
        right: 0,
        background: 'var(--bg-elevated)',
        border: '1px solid var(--border-default)',
        borderRadius: 'var(--r-md)',
        padding: 16,
        width: 248,
        boxShadow: 'var(--shadow-md)',
        zIndex: 200,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>Add Sequence</span>

      <select style={inputStyle} value={type} onChange={(e) => handleTypeChange(e.target.value as SequenceType)}>
        <option value="card">Card</option>
        <option value="scroll">Credits Roll</option>
      </select>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>Duration (s)</span>
        <input
          style={{ ...inputStyle, width: 'auto', flex: 1 }}
          type="number"
          min={0.5}
          step={0.5}
          value={duration}
          onChange={(e) => {
            const v = parseFloat(e.target.value);
            if (v >= 0.5) setDuration(v);
          }}
        />
      </div>

      <div style={{ display: 'flex', gap: 6 }}>
        <button
          onClick={onClose}
          style={{
            flex: 1, padding: '6px 0', fontSize: 11, cursor: 'pointer',
            border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)',
            background: 'transparent', color: 'var(--text-muted)',
          }}
        >
          Cancel
        </button>
        <button
          onClick={handleAdd}
          style={{
            flex: 1, padding: '6px 0', fontSize: 11, cursor: 'pointer', fontWeight: 600,
            border: '1px solid var(--border-gold)', borderRadius: 'var(--r-sm)',
            background: 'var(--gold-glow)', color: 'var(--gold-20)',
          }}
        >
          Add
        </button>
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
  sequences,
  elapsed,
  isPlaying,
  setElapsed,
  setIsPlaying,
  totalDuration,
}: TimelineEditorProps) {
  const { selectedSequenceId, setSelectedSequenceId, reorderSequences, updateSequence } = useProjectStore();
  const [showAdd, setShowAdd] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const dragIdRef = useRef<string | null>(null);
  // Prevents HTML5 block drag from firing while a resize is in progress
  const isResizingRef = useRef(false);

  const timelineWidth = Math.max(totalDuration * PX_PER_SECOND, 480) + 80;
  const { major, minor } = useMemo(() => getTickConfig(Math.max(totalDuration, 1)), [totalDuration]);

  const ticks = useMemo(() => {
    const dur = Math.max(totalDuration, 1);
    const result: { time: number; isMajor: boolean }[] = [];
    for (let t = 0; t <= dur + minor * 0.1; t += minor) {
      const rounded = Math.round(t * 10) / 10;
      const isMajor = Math.abs(rounded % major) < minor * 0.1;
      result.push({ time: rounded, isMajor });
    }
    return result;
  }, [totalDuration, major, minor]);

  const segmentStarts = useMemo(() => {
    let t = 0;
    return sequences.map((seq) => {
      const start = t;
      t += seq.durationInSeconds;
      return start;
    });
  }, [sequences]);

  // Keep playhead in view while playing
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !isPlaying) return;
    const headX = elapsed * PX_PER_SECOND;
    const viewEnd = el.scrollLeft + el.clientWidth;
    if (headX > viewEnd - 80) {
      el.scrollLeft = headX - el.clientWidth / 2;
    }
  }, [elapsed, isPlaying]);

  // ── Seek helpers ──────────────────────────────────────────────────────────

  function getSeekTime(clientX: number): number {
    const el = scrollRef.current;
    if (!el) return elapsed;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left + el.scrollLeft;
    return Math.max(0, Math.min(totalDuration, x / PX_PER_SECOND));
  }

  // ── Playhead drag ─────────────────────────────────────────────────────────

  function handlePlayheadMouseDown(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (isPlaying) setIsPlaying(false);

    function onMove(ev: MouseEvent) {
      setElapsed(getSeekTime(ev.clientX));
    }
    function onUp() {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    }
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  // ── Block resize ──────────────────────────────────────────────────────────

  function handleResizeStart(e: React.MouseEvent, id: string) {
    e.preventDefault();
    e.stopPropagation();
    isResizingRef.current = true;

    const seq = sequences.find((s) => s.id === id);
    if (!seq) return;
    const startX = e.clientX;
    const startDuration = seq.durationInSeconds;

    function onMove(ev: MouseEvent) {
      const delta = ev.clientX - startX;
      // Snap to 0.5s increments
      const raw = startDuration + delta / PX_PER_SECOND;
      const snapped = Math.max(MIN_DURATION, Math.round(raw * 2) / 2);
      updateSequence(id, { durationInSeconds: snapped });
    }
    function onUp() {
      isResizingRef.current = false;
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    }
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  function handleLeftResizeStart(e: React.MouseEvent, id: string, index: number) {
    e.preventDefault();
    e.stopPropagation();
    isResizingRef.current = true;

    const seq = sequences[index];
    const prevSeq = index > 0 ? sequences[index - 1] : null;
    const startX = e.clientX;
    const startDuration = seq.durationInSeconds;
    const prevStartDuration = prevSeq?.durationInSeconds ?? 0;

    function onMove(ev: MouseEvent) {
      // Positive delta = dragged right = current shrinks, prev grows
      const raw = (ev.clientX - startX) / PX_PER_SECOND;
      const delta = Math.round(raw * 2) / 2;

      if (prevSeq) {
        const maxShrinkCurrent = startDuration - MIN_DURATION;
        const maxShrinkPrev = prevStartDuration - MIN_DURATION;
        const clamped = Math.min(Math.max(delta, -maxShrinkPrev), maxShrinkCurrent);
        updateSequence(prevSeq.id, { durationInSeconds: prevStartDuration + clamped });
        updateSequence(id, { durationInSeconds: startDuration - clamped });
      } else {
        updateSequence(id, { durationInSeconds: Math.max(MIN_DURATION, startDuration - delta) });
      }
    }
    function onUp() {
      isResizingRef.current = false;
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    }
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  // ── Block drag-to-reorder (HTML5) ─────────────────────────────────────────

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
    const srcIdx = ids.indexOf(srcId);
    const tgtIdx = ids.indexOf(targetId);
    const reordered = [...ids];
    reordered.splice(srcIdx, 1);
    reordered.splice(tgtIdx, 0, srcId);
    reorderSequences(reordered);
    dragIdRef.current = null;
  }

  const playheadX = elapsed * PX_PER_SECOND;

  return (
    <div
      style={{
        background: 'var(--bg-elevated)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--r-sm)',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
      }}
    >
      {/* ── Toolbar ─────────────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '7px 14px',
          borderBottom: '1px solid var(--border-subtle)',
          flexShrink: 0,
        }}
      >
        <button
          onClick={() => {
            if (elapsed >= totalDuration && totalDuration > 0) setElapsed(0);
            setIsPlaying(!isPlaying);
          }}
          style={{
            padding: '3px 12px', fontSize: 11, fontWeight: 600, cursor: 'pointer',
            border: '1px solid var(--border-gold)', borderRadius: 'var(--r-sm)',
            background: 'var(--gold-glow)', color: 'var(--gold-20)', minWidth: 64,
          }}
        >
          {isPlaying ? '⏸' : '▶'}
        </button>

        <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--gold-20)', letterSpacing: '0.04em', minWidth: 40 }}>
          {formatTime(elapsed)}
        </span>
        <span style={{ fontSize: 11, color: 'var(--border-subtle)' }}>/</span>
        <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
          {formatTime(totalDuration)}
        </span>

        <div style={{ flex: 1 }} />

        <span style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          {sequences.length} segment{sequences.length !== 1 ? 's' : ''}
        </span>

        <div style={{ position: 'relative' }}>
          <button
            onClick={() => setShowAdd((v) => !v)}
            style={{
              padding: '3px 10px', fontSize: 11, fontWeight: 600, cursor: 'pointer',
              border: '1px solid var(--border-gold)', borderRadius: 'var(--r-sm)',
              background: 'var(--gold-glow)', color: 'var(--gold-20)',
            }}
          >
            + Add
          </button>
          {showAdd && <AddSequenceForm onClose={() => setShowAdd(false)} />}
        </div>
      </div>

      {/* ── Scrollable Timeline Body ─────────────────────────────────── */}
      <div
        ref={scrollRef}
        style={{ overflowX: 'auto', overflowY: 'hidden', position: 'relative' }}
      >
        <div style={{ width: timelineWidth, position: 'relative' }}>

          {/* Ruler — click to seek */}
          <div
            style={{
              height: 24, position: 'relative',
              borderBottom: '1px solid var(--border-subtle)',
              userSelect: 'none', cursor: 'crosshair',
            }}
            onClick={(e) => {
              setElapsed(getSeekTime(e.clientX));
              if (isPlaying) setIsPlaying(false);
            }}
          >
            {ticks.map(({ time, isMajor }) => (
              <div
                key={time}
                style={{
                  position: 'absolute', left: time * PX_PER_SECOND, top: 0,
                  height: '100%', display: 'flex', flexDirection: 'column',
                  justifyContent: 'flex-end', pointerEvents: 'none',
                }}
              >
                <div style={{
                  width: 1,
                  height: isMajor ? 10 : 5,
                  background: isMajor ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.08)',
                }} />
                {isMajor && (
                  <span style={{
                    position: 'absolute', top: 4, left: 3,
                    fontSize: 9, color: 'var(--text-muted)',
                    whiteSpace: 'nowrap', letterSpacing: '0.04em', pointerEvents: 'none',
                  }}>
                    {formatTime(time)}
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Track — click background to seek */}
          <div
            style={{ height: 52, position: 'relative', cursor: 'crosshair' }}
            onClick={(e) => {
              if ((e.target as HTMLElement).dataset.blockId || (e.target as HTMLElement).dataset.resizeHandle) return;
              setElapsed(getSeekTime(e.clientX));
              if (isPlaying) setIsPlaying(false);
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
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.stopPropagation(); handleDrop(e, seq.id); }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedSequenceId(isSelected ? null : seq.id);
                  }}
                  title={`${seq.label ?? meta.label} — ${seq.durationInSeconds}s`}
                  style={{
                    position: 'absolute',
                    top: 4, left: leftPx,
                    width: widthPx, height: 44,
                    background: meta.bg,
                    border: `1px solid ${isSelected ? 'var(--gold-30)' : meta.border}`,
                    borderRadius: 'var(--r-sm)',
                    cursor: 'grab',
                    display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center',
                    gap: 1, overflow: 'hidden',
                    boxShadow: isSelected ? '0 0 0 2px var(--gold-40)' : 'none',
                    transition: 'box-shadow 0.15s',
                    userSelect: 'none',
                    zIndex: isSelected ? 5 : 2,
                  }}
                >
                  <span style={{
                    fontSize: 9, fontWeight: 700,
                    color: isSelected ? 'var(--gold-20)' : meta.textColor,
                    letterSpacing: '0.06em', textTransform: 'uppercase',
                    pointerEvents: 'none',
                  }}>
                    {meta.label}
                  </span>
                  {widthPx > 44 && (
                    <span style={{ fontSize: 8, color: 'var(--text-muted)', pointerEvents: 'none' }}>
                      {seq.durationInSeconds}s
                    </span>
                  )}

                  {/* Left-edge resize handle */}
                  <div
                    data-resize-handle="true"
                    onMouseDown={(e) => handleLeftResizeStart(e, seq.id, i)}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      left: 0, top: 0,
                      width: 8, height: '100%',
                      cursor: 'col-resize',
                      background: 'linear-gradient(to left, transparent, rgba(255,255,255,0.12))',
                      zIndex: 10,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, pointerEvents: 'none' }}>
                      {[0, 1, 2].map((n) => (
                        <div key={n} style={{ width: 2, height: 2, borderRadius: '50%', background: 'rgba(255,255,255,0.3)' }} />
                      ))}
                    </div>
                  </div>

                  {/* Right-edge resize handle */}
                  <div
                    data-resize-handle="true"
                    onMouseDown={(e) => handleResizeStart(e, seq.id)}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      right: 0, top: 0,
                      width: 8, height: '100%',
                      cursor: 'col-resize',
                      background: 'linear-gradient(to right, transparent, rgba(255,255,255,0.12))',
                      zIndex: 10,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, pointerEvents: 'none' }}>
                      {[0, 1, 2].map((n) => (
                        <div key={n} style={{ width: 2, height: 2, borderRadius: '50%', background: 'rgba(255,255,255,0.3)' }} />
                      ))}
                    </div>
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

          {/* Playhead visual line */}
          <div
            style={{
              position: 'absolute', top: 0, left: playheadX,
              width: 1, height: '100%',
              background: 'var(--gold-30)',
              pointerEvents: 'none', zIndex: 20,
            }}
          >
            <div style={{
              position: 'absolute', top: 0, left: -4,
              width: 0, height: 0,
              borderLeft: '5px solid transparent',
              borderRight: '5px solid transparent',
              borderTop: '7px solid var(--gold-30)',
            }} />
          </div>

          {/* Playhead drag handle — wider invisible hit area */}
          <div
            onMouseDown={handlePlayheadMouseDown}
            style={{
              position: 'absolute', top: 0,
              left: playheadX - 5,
              width: 11, height: '100%',
              cursor: 'ew-resize',
              zIndex: 21,
              background: 'transparent',
            }}
          />

        </div>
      </div>
    </div>
  );
}
