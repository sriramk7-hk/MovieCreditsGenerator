'use client';

import React, { useRef, useState } from 'react';
import type { FreeElement } from '@shared/types/project.types';
import { buildTextEffectStyle } from '@shared/utils/textEffects';

const HANDLE = 20;

const FREE_EL_KEYFRAMES = `
  @keyframes sp-spin     { to { transform: rotate(360deg); } }
  @keyframes sp-pulse    { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.15); } }
  @keyframes sp-fadein   { from { opacity: 0; } to { opacity: 1; } }
`;

function buildFreeElAnimation(el: FreeElement): string {
  const anim = el.animationType ?? 'none';
  const iter = el.iteration === 'infinite' ? 'infinite' : (el.iteration ?? '1');
  const s = el.speed || 1;
  switch (anim) {
    case 'rotate':  return `sp-spin ${(360 / s).toFixed(3)}s linear ${iter}`;
    case 'pulse':   return `sp-pulse ${s}s ease-in-out ${iter}`;
    case 'fade-in': return `sp-fadein ${s}s ease-in forwards`;
    default:        return 'none';
  }
}

export interface FreeElementLayerProps {
  elements: FreeElement[];
  scale: number;
  // Scroll offset in canvas-px for relative (non-fixed) elements.
  // Pass undefined when the active segment is a card — hides relative elements.
  currentScrollY?: number;
  selectedFreeElementId: string | null;
  onSelect: (id: string | null) => void;
  onDrag: (id: string, x: number, y: number) => void;
  onResize: (id: string, w: number, h: number, x: number, y: number) => void;
  // z-index base; elements get baseZIndex + (total - arrayIndex)
  baseZIndex?: number;
}

export function FreeElementLayer({
  elements,
  scale,
  currentScrollY,
  selectedFreeElementId,
  onSelect,
  onDrag,
  onResize,
  baseZIndex = 1,
}: FreeElementLayerProps) {
  // ── Drag (move element on canvas) ──────────────────────────────────────────
  const freeDragRef = useRef<{ id: string; startX: number; startY: number; baseX: number; baseY: number } | null>(null);
  const [liveFreePos, setLiveFreePos] = useState<{ id: string; x: number; y: number } | null>(null);

  function handleFreePointerDown(e: React.PointerEvent, el: FreeElement) {
    e.currentTarget.setPointerCapture(e.pointerId);
    e.stopPropagation();
    freeDragRef.current = { id: el.id, startX: e.clientX, startY: e.clientY, baseX: el.x, baseY: el.y };
  }
  function handleFreePointerMove(e: React.PointerEvent) {
    if (!freeDragRef.current) return;
    const { baseX, baseY, startX, startY, id } = freeDragRef.current;
    setLiveFreePos({ id, x: baseX + (e.clientX - startX) / scale, y: baseY + (e.clientY - startY) / scale });
  }
  function handleFreePointerUp(e: React.PointerEvent) {
    if (!freeDragRef.current) return;
    const { baseX, baseY, startX, startY, id } = freeDragRef.current;
    const dx = Math.abs(e.clientX - startX);
    const dy = Math.abs(e.clientY - startY);
    if (dx < 3 && dy < 3) {
      onSelect(id);
    } else {
      onDrag(id, Math.round(baseX + (e.clientX - startX) / scale), Math.round(baseY + (e.clientY - startY) / scale));
    }
    freeDragRef.current = null;
    setLiveFreePos(null);
  }

  // ── Resize (corner handles) ───────────────────────────────────────────────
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
    resizeDragRef.current = {
      id: el.id, corner,
      startX: e.clientX, startY: e.clientY,
      baseW: rect.width / scale, baseH: rect.height / scale,
      baseX: el.x, baseY: el.y,
    };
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
      onResize(liveResize.id, liveResize.width, liveResize.height, liveResize.x, liveResize.y);
      setLiveResize(null);
    }
    resizeDragRef.current = null;
  }

  const handleBase: React.CSSProperties = {
    position: 'absolute', width: HANDLE, height: HANDLE,
    background: 'var(--gold-30)', border: '2px solid var(--bg-canvas)',
    borderRadius: 2, zIndex: 20, boxShadow: '0 0 0 1px var(--gold-40)',
  };
  const HO = -Math.round(HANDLE / 2);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: FREE_EL_KEYFRAMES }} />
      {elements.map((el, i) => {
        const layerZ = baseZIndex + (elements.length - i);

        // Compute visual position
        let top: number;
        let left: number = liveResize?.id === el.id ? liveResize.x : liveFreePos?.id === el.id ? liveFreePos.x : el.x;

        if (el.fixed) {
          top = liveResize?.id === el.id ? liveResize.y : liveFreePos?.id === el.id ? liveFreePos.y : el.y;
        } else {
          // Relative element — needs scroll offset
          if (currentScrollY === undefined) return null; // hide during cards
          const baseY = liveResize?.id === el.id ? liveResize.y : liveFreePos?.id === el.id ? liveFreePos.y : el.y;
          top = baseY - currentScrollY;
          // Skip if fully off screen
          const elH = liveResize?.id === el.id ? liveResize.height : (el.height ?? 200);
          if (top < -elH || top > 1080) return null;
        }

        const width  = liveResize?.id === el.id ? liveResize.width  : el.width;
        const height = liveResize?.id === el.id ? liveResize.height : el.height;
        const isSelected = selectedFreeElementId === el.id;
        const isDragging  = liveFreePos?.id === el.id;

        return (
          <div
            key={el.id}
            style={{
              position: 'absolute', left, top,
              pointerEvents: 'auto',
              cursor: isDragging ? 'grabbing' : 'grab',
              userSelect: 'none',
              zIndex: layerZ,
              outline: isSelected ? '2px dashed var(--gold-40)' : 'none',
              outlineOffset: 2,
            }}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => handleFreePointerDown(e, el)}
            onPointerMove={handleFreePointerMove}
            onPointerUp={handleFreePointerUp}
          >
            {el.type === 'text' ? (
              <div
                draggable={false}
                style={{
                  display: 'block',
                  width: width ?? 200,
                  minHeight: height ?? 40,
                  padding: '4px 8px',
                  wordBreak: 'break-word',
                  whiteSpace: 'pre-wrap',
                  boxSizing: 'border-box',
                  ...buildTextEffectStyle((el.fontConfig ?? {}) as any),
                }}
              >
                {el.text ?? 'Text'}
              </div>
            ) : el.type === 'ai-html' ? (
              el.htmlConfig?.html ? (
                <iframe
                  draggable={false}
                  srcDoc={el.htmlConfig.html}
                  sandbox="allow-scripts"
                  style={{
                    display: 'block',
                    width: width ?? 1920, height: height ?? 1080,
                    border: 'none', background: 'transparent',
                    pointerEvents: 'none',
                  }}
                  title="AI Scene overlay"
                />
              ) : (
                <div
                  draggable={false}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    width: width ?? 1920, height: height ?? 1080,
                    background: 'rgba(30,10,50,0.35)',
                    border: '1px dashed rgba(192,132,252,0.5)',
                    color: 'rgba(216,180,254,0.9)',
                    fontFamily: 'serif', fontSize: 20, textAlign: 'center',
                    boxSizing: 'border-box', padding: 12,
                  }}
                >
                  AI Scene overlay<br />
                  <span style={{ fontSize: 12, opacity: 0.6 }}>
                    {el.htmlConfig?.prompt || 'No prompt yet — open inspector to generate.'}
                  </span>
                </div>
              )
            ) : el.type === 'animation' ? (
              el.url ? (
                <img src={el.url} alt="" draggable={false}
                  style={{ display: 'block', width, height, animation: buildFreeElAnimation(el) }} />
              ) : null
            ) : (
              el.url ? (
                <img src={el.url} alt="" draggable={false}
                  style={{ display: 'block', width, height, maxWidth: width ?? 200, maxHeight: height ?? 200, objectFit: (el.objectFit ?? 'contain') as React.CSSProperties['objectFit'], borderRadius: el.borderRadius ?? 0, opacity: el.opacity ?? 1 }} />
              ) : null
            )}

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
    </>
  );
}
