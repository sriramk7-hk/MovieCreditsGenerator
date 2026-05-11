'use client';

import React, { useRef, useState } from 'react';
import type { CardTextElement, FreeElement, VideoSequence } from '@shared/types/project.types';
import type { TemplateObject } from '@shared/types/template.types';
import { useCreditsStore } from '../../store/creditsStore';

const CANVAS_W = 1920;
const CANVAS_H = 1080;
const HANDLE = 18;

interface CardSequencePreviewProps {
  seq: VideoSequence;
  template: TemplateObject;
  elapsed: number;
  scale: number;
  selectedCardElementId: string | null;
  onSelectElement: (id: string | null) => void;
  onMoveTextElement: (elId: string, x: number, y: number) => void;
  onMoveFreeElement: (elId: string, x: number, y: number) => void;
  onResizeFreeElement: (elId: string, w: number, h: number, x: number, y: number) => void;
  onDropImage: (url: string, x: number, y: number) => void;
}

function cardAnimation(elapsed: number, duration: number, animationType: string) {
  const p = duration > 0 ? Math.min(elapsed / duration, 1) : 0;
  const fade = p < 0.1 ? p * 10 : p > 0.9 ? (1 - p) * 10 : 1;
  if (animationType === 'slide') {
    const offset = p < 0.1 ? (1 - p * 10) * 50 : p > 0.9 ? -(p - 0.9) * 10 * 50 : 0;
    return { opacity: fade, transform: `translateY(${offset}px)` };
  }
  if (animationType === 'zoom') {
    const s = p < 0.1 ? 0.8 + p * 10 * 0.2 : p > 0.9 ? 1 + (p - 0.9) * 10 * 0.2 : 1;
    return { opacity: fade, transform: `scale(${s})` };
  }
  // fade (default)
  return { opacity: fade, transform: `scale(${1 + p * 0.05})` };
}

export function CardSequencePreview({
  seq,
  template,
  elapsed,
  scale,
  selectedCardElementId,
  onSelectElement,
  onMoveTextElement,
  onMoveFreeElement,
  onResizeFreeElement,
  onDropImage,
}: CardSequencePreviewProps) {
  const schema = useCreditsStore((s) => s.schema);
  const canvasRef = useRef<HTMLDivElement>(null);

  const ovr = (seq.sequenceOverrides ?? {}) as {
    backgroundColor?: string;
    animationType?: string;
    textElements?: CardTextElement[];
    freeElements?: FreeElement[];
  };

  const textElements: CardTextElement[] = ovr.textElements ?? [];
  const freeElements: FreeElement[] = ovr.freeElements ?? [];
  const bg = ovr.backgroundColor ?? template.colors.background;
  const animType = ovr.animationType ?? template.layout.animationType ?? 'fade';
  const { opacity, transform } = cardAnimation(elapsed, seq.durationInSeconds, animType);

  // ── Text element drag ─────────────────────────────────────────────────────
  const textDragRef = useRef<{ id: string; startX: number; startY: number; baseX: number; baseY: number } | null>(null);
  const [liveTextPos, setLiveTextPos] = useState<{ id: string; x: number; y: number } | null>(null);

  function handleTextPointerDown(e: React.PointerEvent, el: CardTextElement) {
    e.currentTarget.setPointerCapture(e.pointerId);
    e.stopPropagation();
    textDragRef.current = { id: el.id, startX: e.clientX, startY: e.clientY, baseX: el.x, baseY: el.y };
  }
  function handleTextPointerMove(e: React.PointerEvent) {
    if (!textDragRef.current) return;
    const { id, baseX, baseY, startX, startY } = textDragRef.current;
    setLiveTextPos({ id, x: baseX + (e.clientX - startX) / scale, y: baseY + (e.clientY - startY) / scale });
  }
  function handleTextPointerUp(e: React.PointerEvent) {
    if (!textDragRef.current) return;
    const { id, baseX, baseY, startX, startY } = textDragRef.current;
    const dx = Math.abs(e.clientX - startX);
    const dy = Math.abs(e.clientY - startY);
    if (dx < 3 && dy < 3) {
      onSelectElement(id);
    } else {
      onMoveTextElement(id, Math.round(baseX + (e.clientX - startX) / scale), Math.round(baseY + (e.clientY - startY) / scale));
    }
    textDragRef.current = null;
    setLiveTextPos(null);
  }

  // ── Free element drag ─────────────────────────────────────────────────────
  const freeDragRef = useRef<{ id: string; startX: number; startY: number; baseX: number; baseY: number } | null>(null);
  const [liveFreePos, setLiveFreePos] = useState<{ id: string; x: number; y: number } | null>(null);

  function handleFreePointerDown(e: React.PointerEvent, el: FreeElement) {
    e.currentTarget.setPointerCapture(e.pointerId);
    e.stopPropagation();
    freeDragRef.current = { id: el.id, startX: e.clientX, startY: e.clientY, baseX: el.x, baseY: el.y };
  }
  function handleFreePointerMove(e: React.PointerEvent) {
    if (!freeDragRef.current) return;
    const { id, baseX, baseY, startX, startY } = freeDragRef.current;
    setLiveFreePos({ id, x: baseX + (e.clientX - startX) / scale, y: baseY + (e.clientY - startY) / scale });
  }
  function handleFreePointerUp(e: React.PointerEvent) {
    if (!freeDragRef.current) return;
    const { id, baseX, baseY, startX, startY } = freeDragRef.current;
    const dx = Math.abs(e.clientX - startX);
    const dy = Math.abs(e.clientY - startY);
    if (dx < 3 && dy < 3) {
      onSelectElement(id);
    } else {
      onMoveFreeElement(id, Math.round(baseX + (e.clientX - startX) / scale), Math.round(baseY + (e.clientY - startY) / scale));
    }
    freeDragRef.current = null;
    setLiveFreePos(null);
  }

  // ── Free element resize ───────────────────────────────────────────────────
  const resizeDragRef = useRef<{
    id: string; corner: 'nw' | 'ne' | 'sw' | 'se';
    startX: number; startY: number;
    baseW: number; baseH: number; baseX: number; baseY: number;
  } | null>(null);
  const [liveResize, setLiveResize] = useState<{ id: string; width: number; height: number; x: number; y: number } | null>(null);

  function handleResizePointerDown(e: React.PointerEvent, el: FreeElement, corner: 'nw' | 'ne' | 'sw' | 'se') {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const container = (e.currentTarget as HTMLElement).parentElement!;
    const rect = container.getBoundingClientRect();
    resizeDragRef.current = { id: el.id, corner, startX: e.clientX, startY: e.clientY, baseW: rect.width / scale, baseH: rect.height / scale, baseX: el.x, baseY: el.y };
  }
  function handleResizePointerMove(e: React.PointerEvent) {
    if (!resizeDragRef.current) return;
    const { id, corner, startX, startY, baseW, baseH, baseX, baseY } = resizeDragRef.current;
    const dx = (e.clientX - startX) / scale;
    const dy = (e.clientY - startY) / scale;
    let w = baseW, h = baseH, x = baseX, y = baseY;
    switch (corner) {
      case 'se': w = Math.max(10, baseW + dx); h = Math.max(10, baseH + dy); break;
      case 'sw': { const cw = Math.max(10, baseW - dx); x = baseX + baseW - cw; w = cw; h = Math.max(10, baseH + dy); break; }
      case 'ne': { const ch = Math.max(10, baseH - dy); y = baseY + baseH - ch; w = Math.max(10, baseW + dx); h = ch; break; }
      case 'nw': { const cw = Math.max(10, baseW - dx); const ch = Math.max(10, baseH - dy); x = baseX + baseW - cw; y = baseY + baseH - ch; w = cw; h = ch; break; }
    }
    setLiveResize({ id, width: Math.round(w), height: Math.round(h), x: Math.round(x), y: Math.round(y) });
  }
  function handleResizePointerUp() {
    if (resizeDragRef.current && liveResize) {
      onResizeFreeElement(liveResize.id, liveResize.width, liveResize.height, liveResize.x, liveResize.y);
      setLiveResize(null);
    }
    resizeDragRef.current = null;
  }

  // ── Drop from uploads panel ───────────────────────────────────────────────
  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const raw = e.dataTransfer.getData('application/x-media');
    if (!raw || !canvasRef.current) return;
    const { url } = JSON.parse(raw) as { url: string; type: string };
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.round((e.clientX - rect.left) / scale);
    const y = Math.round((e.clientY - rect.top) / scale);
    onDropImage(url, x, y);
  }

  // ── Resolve role reference text ───────────────────────────────────────────
  function resolveTextContent(el: CardTextElement): string {
    if (!el.roleId || !schema) return el.text;
    for (const dept of schema.departments) {
      const role = dept.roles.find(r => (r._id || r.id) === el.roleId);
      if (!role) continue;
      if (el.isRoleTitle) return role.title;
      return role.entries.map(e => e.name).join('\n');
    }
    return el.text;
  }

  const HO = -Math.round(HANDLE / 2);
  const handleBase: React.CSSProperties = {
    position: 'absolute', width: HANDLE, height: HANDLE,
    background: 'var(--gold-30)', border: '2px solid var(--bg-canvas)',
    borderRadius: 2, zIndex: 20, boxShadow: '0 0 0 1px var(--gold-40)',
  };

  return (
    <div
      ref={canvasRef}
      style={{ width: CANVAS_W, height: CANVAS_H, position: 'relative', background: bg, overflow: 'hidden', pointerEvents: 'auto' }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      onClick={() => onSelectElement(null)}
    >
      <div style={{ width: '100%', height: '100%', position: 'relative', opacity, transform, willChange: 'opacity, transform' }}>

        {/* Text elements */}
        {textElements.map((el) => {
          const livePos = liveTextPos?.id === el.id ? liveTextPos : null;
          const x = livePos ? livePos.x : el.x;
          const y = livePos ? livePos.y : el.y;
          const isSelected = selectedCardElementId === el.id;
          const content = resolveTextContent(el);
          return (
            <div
              key={el.id}
              style={{
                position: 'absolute',
                left: x,
                top: y,
                width: el.width,
                whiteSpace: el.width ? 'pre-wrap' : 'pre',
                color: el.color ?? template.colors.entryName,
                fontFamily: el.fontFamily ?? template.fonts.entryName.family,
                fontSize: el.fontSize ?? template.fonts.entryName.size,
                fontWeight: el.fontWeight ?? template.fonts.entryName.weight,
                fontStyle: el.fontStyle ?? 'normal',
                letterSpacing: el.letterSpacing != null ? `${el.letterSpacing}px` : undefined,
                textTransform: el.textTransform,
                textAlign: el.textAlign ?? 'left',
                cursor: liveTextPos?.id === el.id ? 'grabbing' : 'grab',
                userSelect: 'none',
                outline: isSelected ? '2px dashed var(--gold-40)' : 'none',
                outlineOffset: 4,
                zIndex: 10,
              }}
              onPointerDown={(e) => handleTextPointerDown(e, el)}
              onPointerMove={handleTextPointerMove}
              onPointerUp={handleTextPointerUp}
              onClick={(e) => e.stopPropagation()}
            >
              {content}
            </div>
          );
        })}

        {/* Free elements (images) */}
        {freeElements.map((el) => {
          const resPos = liveResize?.id === el.id ? { x: liveResize.x, y: liveResize.y } : null;
          const freePos = liveFreePos?.id === el.id ? liveFreePos : null;
          const x = resPos ? resPos.x : freePos ? freePos.x : el.x;
          const y = resPos ? resPos.y : freePos ? freePos.y : el.y;
          const width = liveResize?.id === el.id ? liveResize.width : el.width;
          const height = liveResize?.id === el.id ? liveResize.height : el.height;
          const isSelected = selectedCardElementId === el.id;
          return (
            <div
              key={el.id}
              style={{
                position: 'absolute', left: x, top: y, pointerEvents: 'auto',
                cursor: liveFreePos?.id === el.id ? 'grabbing' : 'grab',
                userSelect: 'none', zIndex: 15,
                outline: isSelected ? '2px dashed var(--gold-40)' : 'none',
                outlineOffset: 2,
              }}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => handleFreePointerDown(e, el)}
              onPointerMove={handleFreePointerMove}
              onPointerUp={handleFreePointerUp}
            >
              <img
                src={el.url}
                alt=""
                draggable={false}
                style={{ display: 'block', width, height, maxWidth: width ?? 200, maxHeight: height ?? 200, objectFit: 'contain' }}
              />
              {isSelected && (
                <>
                  <div style={{ ...handleBase, top: HO, left: HO, cursor: 'nw-resize' }}
                    onPointerDown={(e) => handleResizePointerDown(e, el, 'nw')}
                    onPointerMove={handleResizePointerMove} onPointerUp={handleResizePointerUp} />
                  <div style={{ ...handleBase, top: HO, right: HO, cursor: 'ne-resize' }}
                    onPointerDown={(e) => handleResizePointerDown(e, el, 'ne')}
                    onPointerMove={handleResizePointerMove} onPointerUp={handleResizePointerUp} />
                  <div style={{ ...handleBase, bottom: HO, left: HO, cursor: 'sw-resize' }}
                    onPointerDown={(e) => handleResizePointerDown(e, el, 'sw')}
                    onPointerMove={handleResizePointerMove} onPointerUp={handleResizePointerUp} />
                  <div style={{ ...handleBase, bottom: HO, right: HO, cursor: 'se-resize' }}
                    onPointerDown={(e) => handleResizePointerDown(e, el, 'se')}
                    onPointerMove={handleResizePointerMove} onPointerUp={handleResizePointerUp} />
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
