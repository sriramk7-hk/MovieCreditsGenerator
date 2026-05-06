'use client';

import React, { useRef, useState } from 'react';
import { CreditSchema } from '../../types/credit.types';
import { TemplateObject } from '../../types/template.types';
import { getFontFamily } from '@/lib/fonts';
import {
  OverrideMap, getOverride, resolveStyle, fontWeightToNumber,
  AnimationAssetMap, getAnimationAsset,
} from '@shared/utils/resolveOverride';
import { offsetTransform, fixedAnchorStyle } from '@shared/utils/positionUtils';
import { AnimationAsset, FreeElement, StyleOverride } from '@shared/types/project.types';

const KEYFRAMES = `
  @keyframes sp-spin   { to { transform: rotate(360deg); } }
  @keyframes sp-pulse  { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.15); } }
  @keyframes sp-fadein { from { opacity: 0; } to { opacity: 1; } }
`;

function buildCssAnimation(asset: AnimationAsset): string {
  const iter = asset.iteration === 'infinite' ? 'infinite' : asset.iteration;
  const s = asset.speed || 1;
  switch (asset.animationType) {
    case 'rotate':  return `sp-spin ${(360 / s).toFixed(3)}s linear ${iter}`;
    case 'pulse':   return `sp-pulse ${s}s ease-in-out ${iter}`;
    case 'fade-in': return `sp-fadein ${s}s ease-in forwards`;
    default:        return 'none';
  }
}

interface AssetImgProps {
  asset: AnimationAsset;
  draggable?: boolean;
  onPointerDown?: (e: React.PointerEvent<HTMLImageElement>) => void;
  onPointerMove?: (e: React.PointerEvent<HTMLImageElement>) => void;
  onPointerUp?: (e: React.PointerEvent<HTMLImageElement>) => void;
  isDragging?: boolean;
}

function AssetImg({ asset, draggable: isDraggable, onPointerDown, onPointerMove, onPointerUp, isDragging }: AssetImgProps) {
  return (
    <img
      src={asset.assetUrl}
      alt=""
      draggable={false}
      style={{
        display: 'block',
        flexShrink: 0,
        width: asset.width,
        height: asset.height,
        animation: buildCssAnimation(asset),
        cursor: isDraggable ? (isDragging ? 'grabbing' : 'grab') : 'default',
        pointerEvents: isDraggable ? 'auto' : 'none',
        userSelect: 'none',
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    />
  );
}

// Wraps children in a flex row/column placing the asset on the correct side.
// offset = translate delta from the asset's natural inline position.
function wrapWithAsset(
  children: React.ReactNode,
  asset: AnimationAsset,
  offset: { x: number; y: number },
): React.ReactNode {
  const vertical = asset.position === 'top' || asset.position === 'bottom';
  const before   = asset.position === 'left' || asset.position === 'top';
  const offsetStyle: React.CSSProperties = (offset.x || offset.y)
    ? { transform: `translate(${offset.x}px, ${offset.y}px)` }
    : {};
  const assetEl = (
    <div style={offsetStyle}>
      <AssetImg asset={asset} draggable={false} />
    </div>
  );
  return (
    <div style={{ display: 'flex', flexDirection: vertical ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
      {before  && assetEl}
      {children}
      {!before && assetEl}
    </div>
  );
}

interface ScrollPreviewProps {
  schema: CreditSchema;
  template: TemplateObject;
  currentY: number;
  columns: number;
  overrideMap: OverrideMap;
  animationMap: AnimationAssetMap;
  scale: number;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  freeElements?: FreeElement[];
  onImageDrag?: (entryId: string, offsetX: number, offsetY: number) => void;
  onFreeElementDrag?: (id: string, x: number, y: number) => void;
}

export function ScrollPreview({
  schema,
  template,
  currentY,
  columns,
  overrideMap,
  animationMap,
  scale,
  canvasRef,
  freeElements,
  onImageDrag,
  onFreeElementDrag,
}: ScrollPreviewProps) {

  // ── Image-entry drag ─────────────────────────────────────────────────────
  const imageDragRef = useRef<{
    entryId: string; startX: number; startY: number;
    baseOffsetX: number; baseOffsetY: number;
  } | null>(null);
  const [liveImageDelta, setLiveImageDelta] = useState<{ entryId: string; dx: number; dy: number } | null>(null);

  function handleImagePointerDown(e: React.PointerEvent, entryId: string, baseOffsetX: number, baseOffsetY: number) {
    e.currentTarget.setPointerCapture(e.pointerId);
    imageDragRef.current = { entryId, startX: e.clientX, startY: e.clientY, baseOffsetX, baseOffsetY };
  }
  function handleImagePointerMove(e: React.PointerEvent) {
    if (!imageDragRef.current) return;
    setLiveImageDelta({ entryId: imageDragRef.current.entryId, dx: (e.clientX - imageDragRef.current.startX) / scale, dy: (e.clientY - imageDragRef.current.startY) / scale });
  }
  function handleImagePointerUp(e: React.PointerEvent) {
    if (!imageDragRef.current) return;
    const dx = (e.clientX - imageDragRef.current.startX) / scale;
    const dy = (e.clientY - imageDragRef.current.startY) / scale;
    onImageDrag?.(imageDragRef.current.entryId, Math.round(imageDragRef.current.baseOffsetX + dx), Math.round(imageDragRef.current.baseOffsetY + dy));
    imageDragRef.current = null;
    setLiveImageDelta(null);
  }

  function imageEntryTransform(entryId: string, override?: StyleOverride): React.CSSProperties {
    if (liveImageDelta?.entryId === entryId) {
      const x = (override?.offsetX ?? 0) + liveImageDelta.dx;
      const y = (override?.offsetY ?? 0) + liveImageDelta.dy;
      return { transform: `translate(${x}px, ${y}px)`, zIndex: override?.zIndex ?? 1, position: 'relative' };
    }
    return offsetTransform(override);
  }

  function assetOffset(asset: AnimationAsset): { x: number; y: number } {
    return { x: asset.x ?? 0, y: asset.y ?? 0 };
  }

  // ── Free element drag (delta from stored x/y) ────────────────────────────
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
    onFreeElementDrag?.(id, Math.round(baseX + (e.clientX - startX) / scale), Math.round(baseY + (e.clientY - startY) / scale));
    freeDragRef.current = null;
    setLiveFreePos(null);
  }

  function freePos(el: FreeElement): { x: number; y: number } {
    if (liveFreePos?.id === el.id) return { x: liveFreePos.x, y: liveFreePos.y };
    return { x: el.x, y: el.y };
  }

  function renderFreeEl(el: FreeElement, keyPrefix: string): React.ReactNode {
    const pos = freePos(el);
    const isDragging = liveFreePos?.id === el.id;
    return (
      <div
        key={`${keyPrefix}-${el.id}`}
        style={{ position: 'absolute', left: pos.x, top: pos.y, pointerEvents: 'auto', cursor: isDragging ? 'grabbing' : 'grab', userSelect: 'none', zIndex: 15 }}
        onPointerDown={(e) => handleFreePointerDown(e, el)}
        onPointerMove={handleFreePointerMove}
        onPointerUp={handleFreePointerUp}
      >
        {el.type === 'animation' ? (
          <img src={el.url} alt="" draggable={false} style={{ display: 'block', width: el.width, height: el.height, animation: buildCssAnimation({ assetUrl: el.url, animationType: el.animationType ?? 'rotate', speed: el.speed ?? 45, iteration: el.iteration ?? 'infinite', position: 'left', x: 0, y: 0 }) }} />
        ) : (
          <img src={el.url} alt="" draggable={false} style={{ display: 'block', width: el.width, height: el.height, maxWidth: el.width ?? 200, maxHeight: el.height ?? 200, objectFit: 'contain' }} />
        )}
      </div>
    );
  }

  // ── Image entry renderer ─────────────────────────────────────────────────
  function renderImageEntry(
    entry: { _id?: string; id?: string; imageUrl?: string; name: string },
    entryOverride: StyleOverride | undefined,
    imgStyle: TemplateObject['imageStyle'],
  ) {
    const entryId = entry._id || entry.id || '';
    const isDragging = liveImageDelta?.entryId === entryId;
    return (
      <div
        style={{
          width: '100%',
          display: 'flex',
          justifyContent: entryOverride?.imageObjectFit === 'fill' ? 'stretch' : (imgStyle?.alignment ?? 'center'),
          margin: `${imgStyle?.marginTop ?? 20}px 0 ${imgStyle?.marginBottom ?? 0}px`,
          ...imageEntryTransform(entryId, entryOverride),
          pointerEvents: 'auto',
          cursor: isDragging ? 'grabbing' : 'grab',
          userSelect: 'none',
        }}
        onPointerDown={(e) => handleImagePointerDown(e, entryId, entryOverride?.offsetX ?? 0, entryOverride?.offsetY ?? 0)}
        onPointerMove={handleImagePointerMove}
        onPointerUp={handleImagePointerUp}
      >
        <img
          src={entry.imageUrl}
          alt={entry.name}
          draggable={false}
          style={{
            maxWidth:      entryOverride?.imageMaxWidth     ?? imgStyle?.maxWidth     ?? 200,
            maxHeight:     entryOverride?.imageMaxHeight    ?? imgStyle?.maxHeight    ?? 200,
            borderRadius:  entryOverride?.imageBorderRadius ?? imgStyle?.borderRadius ?? 0,
            opacity:       entryOverride?.imageOpacity      ?? imgStyle?.opacity      ?? 1,
            objectFit:     (entryOverride?.imageObjectFit ?? imgStyle?.objectFit ?? 'contain') as React.CSSProperties['objectFit'],
          }}
        />
      </div>
    );
  }

  // ── Scroll content ────────────────────────────────────────────────────────
  const scrollContent = (
    <div style={{ position: 'absolute', width: '100%', top: '100%', transform: `translateY(-${currentY}px)`, textAlign: 'center', willChange: 'transform' }}>
      <div style={{ height: template.spacing.topPadding }} />
      {schema.departments.map((dept, deptIdx) => {
        const deptOverride  = getOverride(overrideMap, 'department', dept._id || dept.id);
        const deptAnimation = getAnimationAsset(animationMap, 'department', dept._id || dept.id);
        if (deptOverride?.isFixed) return null;

        return (
          <div key={deptIdx} style={offsetTransform(deptOverride)}>
            <div style={{ height: template.spacing.departmentGap }} />
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', width: '100%', gap: 0 }}>
              {dept.roles.map((role, roleIdx) => {
                const roleOverride  = getOverride(overrideMap, 'role', role._id || role.id);
                const roleAnimation = getAnimationAsset(animationMap, 'role', role._id || role.id);
                if (roleOverride?.isFixed) return null;
                const isInline    = role.layoutType === 'inline';
                const roleCols    = roleOverride?.columns || columns;
                const roleCharPos = roleOverride?.characterPosition || template.layout.characterPosition;

                return (
                  <div key={roleIdx} style={{ marginBottom: template.spacing.roleGap, flex: isInline ? '1 1 0' : '1 1 100%', padding: isInline ? '0 20px' : 0, ...offsetTransform(roleOverride) }}>
                    {role.title && (() => {
                      const titleNode = (
                        <div style={{
                          color: resolveStyle(roleOverride, 'color', template.colors.roleTitle),
                          fontFamily: getFontFamily(resolveStyle(roleOverride, 'fontFamily', template.fonts.roleTitle.family)),
                          fontWeight: fontWeightToNumber(roleOverride?.fontWeight) || template.fonts.roleTitle.weight,
                          fontStyle: template.fonts.roleTitle.style === 'italic' ? 'italic' : 'normal',
                          fontSize: resolveStyle(roleOverride, 'fontSize', template.fonts.roleTitle.size),
                          height: template.spacing.lineHeight,
                          lineHeight: `${template.spacing.lineHeight}px`,
                          letterSpacing: roleOverride?.letterSpacing ? `${roleOverride.letterSpacing}px` : 'normal',
                          textTransform: (resolveStyle(roleOverride, 'textTransform', 'none') as React.CSSProperties['textTransform']),
                          marginBottom: template.spacing.entryGap,
                        }}>
                          {role.title}
                        </div>
                      );
                      if (roleAnimation) {
                        return wrapWithAsset(titleNode, roleAnimation, assetOffset(roleAnimation));
                      }
                      return titleNode;
                    })()}

                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', maxWidth: roleCols > 1 ? '85%' : '100%', margin: '0 auto' }}>
                      {role.entries.map((entry, idx) => {
                        const entryOverride  = getOverride(overrideMap, 'entry', entry._id || entry.id);
                        const entryAnimation = getAnimationAsset(animationMap, 'entry', entry._id || entry.id);
                        if (entryOverride?.isFixed) return null;
                        const isLastInRow = (idx + 1) % roleCols === 0 || (idx + 1) === role.entries.length;

                        if (entry.type === 'image' && entry.imageUrl) {
                          return (
                            <React.Fragment key={idx}>
                              {renderImageEntry(entry, entryOverride, template.imageStyle)}
                              {isLastInRow && <div style={{ width: '100%', height: template.spacing.entryGap }} />}
                            </React.Fragment>
                          );
                        }

                        const textNode = (
                          <div style={{
                            color: resolveStyle(entryOverride, 'color', template.colors.entryName),
                            fontFamily: getFontFamily(resolveStyle(entryOverride, 'fontFamily', template.fonts.entryName.family)),
                            fontWeight: fontWeightToNumber(entryOverride?.fontWeight) || template.fonts.entryName.weight,
                            fontSize: resolveStyle(entryOverride, 'fontSize', template.fonts.entryName.size),
                            display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 12,
                          }}>
                            {roleCharPos === 'left' && entry.characterName && (
                              <span style={{ color: resolveStyle(entryOverride, 'color', template.colors.characterName || '#cccccc'), fontFamily: getFontFamily(resolveStyle(entryOverride, 'fontFamily', template.fonts.characterName?.family || 'Arial')), fontSize: template.fonts.characterName?.size || template.fonts.entryName.size, fontStyle: template.fonts.characterName?.style || 'italic', fontWeight: template.fonts.characterName?.weight || fontWeightToNumber(entryOverride?.fontWeight) || template.fonts.entryName.weight }}>
                                {entry.characterName}
                              </span>
                            )}
                            <span>{entry.name}</span>
                            {roleCharPos !== 'left' && entry.characterName && (
                              <span style={{ color: resolveStyle(entryOverride, 'color', template.colors.characterName || '#cccccc'), fontFamily: getFontFamily(resolveStyle(entryOverride, 'fontFamily', template.fonts.characterName?.family || 'Arial')), fontSize: template.fonts.characterName?.size || template.fonts.entryName.size, fontStyle: template.fonts.characterName?.style || 'italic', fontWeight: template.fonts.characterName?.weight || fontWeightToNumber(entryOverride?.fontWeight) || template.fonts.entryName.weight }}>
                                {entry.characterName}
                              </span>
                            )}
                          </div>
                        );

                        return (
                          <React.Fragment key={idx}>
                            <div style={{ width: roleCols > 1 ? `calc(${100 / roleCols}% - ${template.spacing.entryGap}px)` : '100%', height: template.spacing.lineHeight, lineHeight: `${template.spacing.lineHeight}px`, marginRight: roleCols > 1 && !isLastInRow ? template.spacing.entryGap : 0, ...offsetTransform(entryOverride) }}>
                              {entryAnimation
                                ? wrapWithAsset(textNode, entryAnimation, assetOffset(entryAnimation))
                                : textNode}
                            </div>
                            {isLastInRow && <div style={{ width: '100%', height: template.spacing.entryGap }} />}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            {deptAnimation && (() => {
              const off = assetOffset(deptAnimation);
              return (
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
                  <div style={(off.x || off.y) ? { transform: `translate(${off.x}px, ${off.y}px)` } : {}}>
                    <AssetImg asset={deptAnimation} />
                  </div>
                </div>
              );
            })()}
          </div>
        );
      })}
      <div style={{ height: template.spacing.bottomPadding }} />

      {/* Relative free elements — scroll with credits */}
      {freeElements?.filter(el => !el.fixed).map(el => renderFreeEl(el, 'free'))}
    </div>
  );

  // ── Fixed-element overlay (isFixed StyleOverride only) ────────────────────
  const overlayNodes: React.ReactNode[] = [];
  schema.departments.forEach((dept) => {
    const deptOverride  = getOverride(overrideMap, 'department', dept._id || dept.id);
    const deptAnimation = getAnimationAsset(animationMap, 'department', dept._id || dept.id);
    const deptId = dept._id || dept.id || '';

    if (deptOverride?.isFixed) {
      const nameNode = <div style={{ color: resolveStyle(deptOverride, 'color', template.colors.departmentHeader), fontFamily: getFontFamily(resolveStyle(deptOverride, 'fontFamily', template.fonts.departmentHeader.family)), fontSize: resolveStyle(deptOverride, 'fontSize', template.fonts.departmentHeader.size) }}>{dept.name}</div>;
      overlayNodes.push(
        <div key={`fixed-dept-${deptId}`} style={fixedAnchorStyle(deptOverride)}>
          {deptAnimation
            ? wrapWithAsset(nameNode, deptAnimation, assetOffset(deptAnimation))
            : nameNode}
        </div>
      );
    }

    dept.roles.forEach((role) => {
      const roleOverride  = getOverride(overrideMap, 'role', role._id || role.id);
      const roleAnimation = getAnimationAsset(animationMap, 'role', role._id || role.id);
      const roleId = role._id || role.id || '';

      if (roleOverride?.isFixed) {
        const titleNode = <div style={{ color: resolveStyle(roleOverride, 'color', template.colors.roleTitle), fontFamily: getFontFamily(resolveStyle(roleOverride, 'fontFamily', template.fonts.roleTitle.family)), fontSize: resolveStyle(roleOverride, 'fontSize', template.fonts.roleTitle.size) }}>{role.title}</div>;
        overlayNodes.push(
          <div key={`fixed-role-${roleId}`} style={fixedAnchorStyle(roleOverride)}>
            {roleAnimation
              ? wrapWithAsset(titleNode, roleAnimation, assetOffset(roleAnimation))
              : titleNode}
          </div>
        );
      }

      role.entries.forEach((entry) => {
        const entryOverride  = getOverride(overrideMap, 'entry', entry._id || entry.id);
        const entryAnimation = getAnimationAsset(animationMap, 'entry', entry._id || entry.id);
        const entryId = entry._id || entry.id || '';

        if (!entryOverride?.isFixed) return;
        const textNode = <div style={{ color: resolveStyle(entryOverride, 'color', template.colors.entryName), fontFamily: getFontFamily(resolveStyle(entryOverride, 'fontFamily', template.fonts.entryName.family)), fontSize: resolveStyle(entryOverride, 'fontSize', template.fonts.entryName.size) }}>{entry.name}</div>;
        overlayNodes.push(
          <div key={`fixed-entry-${entryId}`} style={fixedAnchorStyle(entryOverride)}>
            {entry.type === 'image' && entry.imageUrl
              ? renderImageEntry(entry, entryOverride, template.imageStyle)
              : entryAnimation
                ? wrapWithAsset(textNode, entryAnimation, assetOffset(entryAnimation))
                : textNode}
          </div>
        );
      });
    });
  });

  // Fixed free elements — pinned to canvas frame, rendered in overlay
  freeElements?.filter(el => el.fixed).forEach(el => {
    overlayNodes.push(renderFreeEl(el, 'fixed-free'));
  });

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: KEYFRAMES }} />
      {scrollContent}
      {overlayNodes.length > 0 && (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {overlayNodes}
        </div>
      )}
    </>
  );
}
