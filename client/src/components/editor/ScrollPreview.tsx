'use client';

import React, { useRef, useState } from 'react';
import { CreditSchema } from '../../types/credit.types';
import { TemplateObject } from '../../types/template.types';
import { getFontFamily } from '@/lib/fonts';
import {
  OverrideMap, getOverride, resolveStyle, fontWeightToNumber,
} from '@shared/utils/resolveOverride';
import { offsetTransform, fixedAnchorStyle } from '@shared/utils/positionUtils';
import { StyleOverride } from '@shared/types/project.types';

const FREE_EL_KEYFRAMES = `
  @keyframes sp-spin     { to { transform: rotate(360deg); } }
  @keyframes sp-pulse    { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.15); } }
  @keyframes sp-fadein   { from { opacity: 0; } to { opacity: 1; } }
  @keyframes sp-role-drop { 0% { background: rgba(255,200,50,0.22); box-shadow: 0 0 0 2px rgba(255,200,50,0.5); } 100% { background: transparent; box-shadow: none; } }
`;

type SelectedItem = { id: string; type: 'entry' | 'role' | 'dept' } | null;

interface ScrollPreviewProps {
  schema: CreditSchema;
  template: TemplateObject;
  currentY: number;
  columns: number;
  overrideMap: OverrideMap;
  scale: number;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  onImageDrag?: (entryId: string, offsetX: number, offsetY: number) => void;
  selectedItem?: SelectedItem;
  onItemSelect?: (item: SelectedItem) => void;
  onRoleReorder?: (draggedId: string, targetId: string, position: 'before' | 'after') => void;
  onRoleMakeInline?: (roleId: string) => void;
  onRoleToggleLayout?: (roleId: string) => void;
}

export function ScrollPreview({
  schema,
  template,
  currentY,
  columns,
  overrideMap,
  scale,
  canvasRef,
  onImageDrag,
  selectedItem,
  onItemSelect,
  onRoleReorder,
  onRoleMakeInline,
  onRoleToggleLayout,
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

  // ── Role block drag-and-drop ──────────────────────────────────────────────
  // The role title itself is the drag trigger: click → select, drag → reorder.
  // This avoids any overflow:hidden clipping issues from external handles.
  const [roleDragId, setRoleDragId] = useState<string | null>(null);
  const [roleDropTarget, setRoleDropTarget] = useState<{ id: string; position: 'before' | 'after' | 'inline' | 'cross-dept-error' } | null>(null);
  const [justDroppedRoleId, setJustDroppedRoleId] = useState<string | null>(null);
  const roleBlockRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const roleDragIdRef = useRef<string | null>(null);
  const roleDropTargetRef = useRef<{ id: string; position: 'before' | 'after' | 'inline' | 'cross-dept-error' } | null>(null);
  const roleTitleDragStartRef = useRef<{ roleId: string; startX: number; startY: number } | null>(null);
  const dropAnimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleRoleTitlePointerDown(e: React.PointerEvent, roleId: string) {
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    roleTitleDragStartRef.current = { roleId, startX, startY };

    function getDeptId(rId: string): string {
      for (const dept of schema.departments) {
        if (dept.roles.some(r => (r._id || r.id) === rId)) return dept._id || dept.id || '';
      }
      return '';
    }

    function onMove(ev: PointerEvent) {
      if (Math.abs(ev.clientX - startX) > 5 || Math.abs(ev.clientY - startY) > 5) {
        if (roleDragIdRef.current !== roleId) {
          roleDragIdRef.current = roleId;
          setRoleDragId(roleId);
        }
        let found: { id: string; position: 'before' | 'after' | 'inline' | 'cross-dept-error' } | null = null;
        for (const [id, el] of roleBlockRefs.current) {
          if (id === roleId) continue;
          const rect = el.getBoundingClientRect();
          if (ev.clientX >= rect.left && ev.clientX <= rect.right && ev.clientY >= rect.top && ev.clientY <= rect.bottom) {
            if (getDeptId(roleId) !== getDeptId(id)) {
              found = { id, position: 'cross-dept-error' };
            } else {
              const pct = (ev.clientY - rect.top) / rect.height;
              found = { id, position: pct < 0.28 ? 'before' : pct > 0.72 ? 'after' : 'inline' };
            }
            break;
          }
        }
        roleDropTargetRef.current = found;
        setRoleDropTarget(found);
      }
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const wasDragging = !!roleDragIdRef.current;
      const target = roleDropTargetRef.current;
      roleTitleDragStartRef.current = null;
      roleDragIdRef.current = null;
      roleDropTargetRef.current = null;
      setRoleDragId(null);
      setRoleDropTarget(null);
      if (wasDragging && target && target.position !== 'cross-dept-error') {
        if (target.position === 'inline') {
          onRoleMakeInline?.(roleId);
          onRoleMakeInline?.(target.id);
        } else {
          onRoleReorder?.(roleId, target.id, target.position);
        }
        setJustDroppedRoleId(roleId);
        if (dropAnimTimerRef.current) clearTimeout(dropAnimTimerRef.current);
        dropAnimTimerRef.current = setTimeout(() => setJustDroppedRoleId(null), 450);
      } else if (!wasDragging) {
        onItemSelect?.({ id: roleId, type: 'role' });
      }
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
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
        const deptOverride = getOverride(overrideMap, 'department', dept._id || dept.id);
        if (deptOverride?.isFixed) return null;

        return (
          <div key={deptIdx} style={{ position: 'relative', ...offsetTransform(deptOverride) }}>
            <div style={{ height: template.spacing.departmentGap }} />
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', width: '100%', gap: 0 }}>
              {dept.roles.map((role, roleIdx) => {
                const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);
                if (roleOverride?.isFixed) return null;
                const isInline      = role.layoutType === 'inline';
                const roleCols      = roleOverride?.columns || columns;
                const roleCharPos   = roleOverride?.characterPosition || template.layout.characterPosition;
                const titlePos      = roleOverride?.roleTitlePosition ?? template.layout.roleTitlePosition ?? 'top';
                const titleColWidth = 50;



                const roleId = role._id || role.id || '';
                const isDraggingThisRole = roleDragId === roleId;
                const isRoleSelectedBorder = selectedItem?.id === roleId && selectedItem?.type === 'role';
                const dropPos = roleDropTarget?.id === roleId ? roleDropTarget!.position : null;
                return (
                  <div
                    key={roleIdx}
                    ref={(el) => { if (el) roleBlockRefs.current.set(roleId, el); else roleBlockRefs.current.delete(roleId); }}
                    style={{
                      marginBottom: template.spacing.roleGap,
                      flex: isInline ? '1 1 0' : '1 1 100%',
                      padding: `4px ${isInline ? '20px' : '0px'}`,
                      ...offsetTransform(roleOverride),
                      position: 'relative',
                      border: `1px dashed ${isDraggingThisRole ? 'transparent' : isRoleSelectedBorder ? 'rgba(255,215,0,0.5)' : 'transparent'}`,
                      borderRadius: 4,
                      opacity: isDraggingThisRole ? 0.35 : 1,
                      transition: 'opacity 0.15s, border-color 0.15s',
                      animation: justDroppedRoleId === roleId ? 'sp-role-drop 0.4s ease-out' : undefined,
                    }}
                  >
                    {dropPos === 'before' && (
                      <div style={{ position: 'absolute', top: -2, left: 0, right: 0, height: 3, background: 'var(--gold-40)', borderRadius: 2, zIndex: 50, pointerEvents: 'none' }} />
                    )}
                    {dropPos === 'after' && (
                      <div style={{ position: 'absolute', bottom: -2, left: 0, right: 0, height: 3, background: 'var(--gold-40)', borderRadius: 2, zIndex: 50, pointerEvents: 'none' }} />
                    )}
                    {dropPos === 'inline' && (
                      <div style={{ position: 'absolute', inset: 0, border: '2px solid var(--gold-40)', borderRadius: 4, background: 'rgba(255,200,50,0.08)', zIndex: 50, pointerEvents: 'none' }} />
                    )}
                    {dropPos === 'cross-dept-error' && (
                      <div style={{ position: 'absolute', inset: 0, border: '2px solid rgba(255,80,80,0.75)', borderRadius: 4, background: 'rgba(255,50,50,0.08)', zIndex: 50, pointerEvents: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ color: 'rgba(255,120,120,0.95)', fontSize: 11, fontFamily: 'monospace', background: 'rgba(0,0,0,0.65)', padding: '2px 8px', borderRadius: 3 }}>Same dept only</span>
                      </div>
                    )}
                    {(() => {
                      const isRoleSelected = selectedItem?.id === roleId && selectedItem?.type === 'role';
                      const colGap = template.spacing.titleEntryGap ?? template.spacing.entryGap;

                      // Shared: base title text styles (same fonts/colors for both layouts)
                      const baseTitleStyle: React.CSSProperties = {
                        color: resolveStyle(roleOverride, 'color', template.colors.roleTitle),
                        fontFamily: getFontFamily(resolveStyle(roleOverride, 'fontFamily', template.fonts.roleTitle.family)),
                        fontWeight: fontWeightToNumber(roleOverride?.fontWeight) || template.fonts.roleTitle.weight,
                        fontStyle: resolveStyle(roleOverride, 'fontStyle', template.fonts.roleTitle.style === 'italic' ? 'italic' : 'normal'),
                        textDecoration: resolveStyle(roleOverride, 'textDecoration', template.fonts.roleTitle.decoration || 'none') as React.CSSProperties['textDecoration'],
                        textDecorationStyle: (roleOverride?.textDecorationStyle ?? template.fonts.roleTitle.decorationStyle) as React.CSSProperties['textDecorationStyle'],
                        textDecorationColor: roleOverride?.textDecorationColor ?? template.fonts.roleTitle.decorationColor,
                        textDecorationThickness: roleOverride?.textDecorationThickness ?? template.fonts.roleTitle.decorationThickness,
                        textUnderlineOffset: roleOverride?.underlineOffset ?? template.fonts.roleTitle.decorationOffset,
                        fontSize: resolveStyle(roleOverride, 'fontSize', template.fonts.roleTitle.size),
                        lineHeight: `${template.spacing.lineHeight}px`,
                        letterSpacing: roleOverride?.letterSpacing ? `${roleOverride.letterSpacing}px` : 'normal',
                        textTransform: resolveStyle(roleOverride, 'textTransform', 'none') as React.CSSProperties['textTransform'],
                        pointerEvents: 'auto',
                        cursor: isDraggingThisRole ? 'grabbing' : 'grab',
                        outline: isRoleSelected ? '2px dashed var(--gold-40)' : 'none',
                        outlineOffset: 4,
                        userSelect: 'none',
                      };

                      // Shared: per-entry row renderer (alignLeft controls justifyContent)
                      const renderEntryRow = (entry: typeof role.entries[0], idx: number, alignLeft: boolean) => {
                        const entryOverride = getOverride(overrideMap, 'entry', entry._id || entry.id);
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

                        const charStyle: React.CSSProperties = {
                          color: resolveStyle(entryOverride, 'color', template.colors.characterName || '#cccccc'),
                          fontFamily: getFontFamily(resolveStyle(entryOverride, 'fontFamily', template.fonts.characterName?.family || 'Arial')),
                          fontSize: template.fonts.characterName?.size || template.fonts.entryName.size,
                          fontStyle: template.fonts.characterName?.style || 'italic',
                          fontWeight: template.fonts.characterName?.weight || fontWeightToNumber(entryOverride?.fontWeight) || template.fonts.entryName.weight,
                        };

                        const textNode = (
                          <div style={{
                            color: resolveStyle(entryOverride, 'color', template.colors.entryName),
                            fontFamily: getFontFamily(resolveStyle(entryOverride, 'fontFamily', template.fonts.entryName.family)),
                            fontWeight: fontWeightToNumber(entryOverride?.fontWeight) || template.fonts.entryName.weight,
                            fontStyle: resolveStyle(entryOverride, 'fontStyle', template.fonts.entryName.style === 'italic' ? 'italic' : 'normal'),
                            textDecoration: resolveStyle(entryOverride, 'textDecoration', 'none') as React.CSSProperties['textDecoration'],
                            textDecorationStyle: (entryOverride?.textDecorationStyle ?? template.fonts.entryName.decorationStyle) as React.CSSProperties['textDecorationStyle'],
                            textDecorationColor: entryOverride?.textDecorationColor ?? template.fonts.entryName.decorationColor,
                            textDecorationThickness: entryOverride?.textDecorationThickness ?? template.fonts.entryName.decorationThickness,
                            textUnderlineOffset: entryOverride?.underlineOffset ?? template.fonts.entryName.decorationOffset,
                            fontSize: resolveStyle(entryOverride, 'fontSize', template.fonts.entryName.size),
                            display: 'flex', alignItems: 'baseline',
                            justifyContent: alignLeft ? 'flex-start' : 'center',
                            gap: 12,
                          }}>
                            {roleCharPos === 'left' && entry.characterName && <span style={charStyle}>{entry.characterName}</span>}
                            <span>{entry.name}</span>
                            {roleCharPos !== 'left' && entry.characterName && <span style={charStyle}>{entry.characterName}</span>}
                          </div>
                        );

                        const entryId = entry._id || entry.id || '';
                        const isEntrySelected = selectedItem?.id === entryId && selectedItem?.type === 'entry';
                        return (
                          <React.Fragment key={idx}>
                            <div
                              style={{ width: roleCols > 1 ? `calc(${100 / roleCols}% - ${template.spacing.entryGap}px)` : '100%', height: template.spacing.lineHeight, lineHeight: `${template.spacing.lineHeight}px`, marginRight: roleCols > 1 && !isLastInRow ? template.spacing.entryGap : 0, pointerEvents: 'auto', cursor: 'pointer', outline: isEntrySelected ? '2px dashed var(--gold-40)' : 'none', outlineOffset: 4, ...offsetTransform(entryOverride) }}
                              onClick={(e) => { e.stopPropagation(); onItemSelect?.({ id: entryId, type: 'entry' }); }}
                            >
                              {textNode}
                            </div>
                            {isLastInRow && <div style={{ width: '100%', height: template.spacing.entryGap }} />}
                          </React.Fragment>
                        );
                      };

                      // ── LEFT LAYOUT ──────────────────────────────────────────────────────
                      if (titlePos === 'left') {
                        return (
                          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', width: '100%', textAlign: 'left' }}>
                            {/* Title column */}
                            <div style={{ width: `${titleColWidth}%`, flexShrink: 0, paddingRight: colGap, boxSizing: 'border-box' }}>
                              {role.title ? (
                                <div style={{ ...baseTitleStyle, textAlign: 'right' }}
                                  onPointerDown={(e) => handleRoleTitlePointerDown(e, roleId)}
                                  onDoubleClick={(e) => { e.stopPropagation(); onRoleToggleLayout?.(roleId); }}>
                                  {role.title}
                                </div>
                              ) : (
                                <div style={{ height: 18, display: 'flex', justifyContent: 'flex-start', alignItems: 'center', pointerEvents: 'auto', cursor: isDraggingThisRole ? 'grabbing' : 'grab', color: 'rgba(255,215,0,0.35)', fontSize: 10, userSelect: 'none', letterSpacing: 3 }}
                                  onPointerDown={(e) => handleRoleTitlePointerDown(e, roleId)}>
                                  ⠿⠿
                                </div>
                              )}
                            </div>
                            {/* Entries column */}
                            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-start', alignContent: 'flex-start', textAlign: 'left' }}>
                              {role.entries.map((entry, idx) => renderEntryRow(entry, idx, true))}
                            </div>
                          </div>
                        );
                      }

                      // ── TOP LAYOUT ───────────────────────────────────────────────────────
                      return (
                        <>
                          {role.title ? (
                            <div style={{ ...baseTitleStyle, height: template.spacing.lineHeight, marginBottom: colGap }}
                              onPointerDown={(e) => handleRoleTitlePointerDown(e, roleId)}
                              onDoubleClick={(e) => { e.stopPropagation(); onRoleToggleLayout?.(roleId); }}>
                              {role.title}
                            </div>
                          ) : (
                            <div style={{ height: 18, display: 'flex', justifyContent: 'center', alignItems: 'center', pointerEvents: 'auto', cursor: isDraggingThisRole ? 'grabbing' : 'grab', color: 'rgba(255,215,0,0.35)', fontSize: 10, userSelect: 'none', letterSpacing: 3 }}
                              onPointerDown={(e) => handleRoleTitlePointerDown(e, roleId)}>
                              ⠿⠿
                            </div>
                          )}
                          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', maxWidth: roleCols > 1 ? '85%' : '100%', margin: '0 auto' }}>
                            {role.entries.map((entry, idx) => renderEntryRow(entry, idx, false))}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      <div style={{ height: template.spacing.bottomPadding }} />
    </div>
  );

  // ── Fixed-element overlay (isFixed StyleOverride only) ────────────────────
  const overlayNodes: React.ReactNode[] = [];
  schema.departments.forEach((dept) => {
    const deptOverride = getOverride(overrideMap, 'department', dept._id || dept.id);
    const deptId = dept._id || dept.id || '';

    if (deptOverride?.isFixed) {
      overlayNodes.push(
        <div key={`fixed-dept-${deptId}`} style={fixedAnchorStyle(deptOverride)}>
          <div style={{ color: resolveStyle(deptOverride, 'color', template.colors.departmentHeader), fontFamily: getFontFamily(resolveStyle(deptOverride, 'fontFamily', template.fonts.departmentHeader.family)), fontWeight: fontWeightToNumber(resolveStyle(deptOverride, 'fontWeight', template.fonts.departmentHeader.weight)) ?? undefined, fontStyle: resolveStyle(deptOverride, 'fontStyle', template.fonts.departmentHeader.style === 'italic' ? 'italic' : 'normal'), textDecoration: resolveStyle(deptOverride, 'textDecoration', 'none') as React.CSSProperties['textDecoration'], textDecorationStyle: (deptOverride?.textDecorationStyle ?? template.fonts.departmentHeader.decorationStyle) as React.CSSProperties['textDecorationStyle'], textDecorationColor: deptOverride?.textDecorationColor ?? template.fonts.departmentHeader.decorationColor, textDecorationThickness: deptOverride?.textDecorationThickness ?? template.fonts.departmentHeader.decorationThickness, textUnderlineOffset: deptOverride?.underlineOffset ?? template.fonts.departmentHeader.decorationOffset, fontSize: resolveStyle(deptOverride, 'fontSize', template.fonts.departmentHeader.size) }}>{dept.name}</div>
        </div>
      );
    }

    dept.roles.forEach((role) => {
      const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);
      const roleId = role._id || role.id || '';

      if (roleOverride?.isFixed) {
        overlayNodes.push(
          <div key={`fixed-role-${roleId}`} style={fixedAnchorStyle(roleOverride)}>
            <div style={{ color: resolveStyle(roleOverride, 'color', template.colors.roleTitle), fontFamily: getFontFamily(resolveStyle(roleOverride, 'fontFamily', template.fonts.roleTitle.family)), fontWeight: fontWeightToNumber(resolveStyle(roleOverride, 'fontWeight', template.fonts.roleTitle.weight)) ?? undefined, fontStyle: resolveStyle(roleOverride, 'fontStyle', template.fonts.roleTitle.style === 'italic' ? 'italic' : 'normal'), textDecoration: resolveStyle(roleOverride, 'textDecoration', 'none') as React.CSSProperties['textDecoration'], textDecorationStyle: (roleOverride?.textDecorationStyle ?? template.fonts.roleTitle.decorationStyle) as React.CSSProperties['textDecorationStyle'], textDecorationColor: roleOverride?.textDecorationColor ?? template.fonts.roleTitle.decorationColor, textDecorationThickness: roleOverride?.textDecorationThickness ?? template.fonts.roleTitle.decorationThickness, textUnderlineOffset: roleOverride?.underlineOffset ?? template.fonts.roleTitle.decorationOffset, fontSize: resolveStyle(roleOverride, 'fontSize', template.fonts.roleTitle.size) }}>{role.title}</div>
          </div>
        );
      }

      role.entries.forEach((entry) => {
        const entryOverride = getOverride(overrideMap, 'entry', entry._id || entry.id);
        const entryId = entry._id || entry.id || '';

        if (!entryOverride?.isFixed) return;
        const textNode = <div style={{ color: resolveStyle(entryOverride, 'color', template.colors.entryName), fontFamily: getFontFamily(resolveStyle(entryOverride, 'fontFamily', template.fonts.entryName.family)), fontWeight: fontWeightToNumber(resolveStyle(entryOverride, 'fontWeight', template.fonts.entryName.weight)) ?? undefined, fontStyle: resolveStyle(entryOverride, 'fontStyle', template.fonts.entryName.style === 'italic' ? 'italic' : 'normal'), textDecoration: resolveStyle(entryOverride, 'textDecoration', 'none') as React.CSSProperties['textDecoration'], textDecorationStyle: (entryOverride?.textDecorationStyle ?? template.fonts.entryName.decorationStyle) as React.CSSProperties['textDecorationStyle'], textDecorationColor: entryOverride?.textDecorationColor ?? template.fonts.entryName.decorationColor, textDecorationThickness: entryOverride?.textDecorationThickness ?? template.fonts.entryName.decorationThickness, textUnderlineOffset: entryOverride?.underlineOffset ?? template.fonts.entryName.decorationOffset, fontSize: resolveStyle(entryOverride, 'fontSize', template.fonts.entryName.size) }}>{entry.name}</div>;
        overlayNodes.push(
          <div key={`fixed-entry-${entryId}`} style={fixedAnchorStyle(entryOverride)}>
            {entry.type === 'image' && entry.imageUrl
              ? renderImageEntry(entry, entryOverride, template.imageStyle)
              : textNode}
          </div>
        );
      });
    });
  });

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: FREE_EL_KEYFRAMES }} />
      {scrollContent}
      {overlayNodes.length > 0 && (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {overlayNodes}
        </div>
      )}
    </>
  );
}
