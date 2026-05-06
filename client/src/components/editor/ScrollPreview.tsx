'use client';

import React, { useRef, useState } from 'react';
import { CreditSchema } from '../../types/credit.types';
import { TemplateObject } from '../../types/template.types';
import { getFontFamily } from '@/lib/fonts';
import { OverrideMap, getOverride, resolveStyle, fontWeightToNumber } from '@shared/utils/resolveOverride';
import { offsetTransform, fixedAnchorStyle } from '@shared/utils/positionUtils';
import { StyleOverride } from '@shared/types/project.types';

interface ScrollPreviewProps {
  schema: CreditSchema;
  template: TemplateObject;
  currentY: number;
  columns: number;
  overrideMap: OverrideMap;
  scale: number;
  onImageDrag?: (entryId: string, offsetX: number, offsetY: number) => void;
}

export function ScrollPreview({
  schema,
  template,
  currentY,
  columns,
  overrideMap,
  scale,
  onImageDrag,
}: ScrollPreviewProps) {
  const dragRef = useRef<{
    entryId: string;
    startX: number;
    startY: number;
    baseOffsetX: number;
    baseOffsetY: number;
  } | null>(null);

  const [liveDelta, setLiveDelta] = useState<{ entryId: string; dx: number; dy: number } | null>(null);

  function handleImagePointerDown(
    e: React.PointerEvent,
    entryId: string,
    baseOffsetX: number,
    baseOffsetY: number,
  ) {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { entryId, startX: e.clientX, startY: e.clientY, baseOffsetX, baseOffsetY };
  }

  function handleImagePointerMove(e: React.PointerEvent) {
    if (!dragRef.current) return;
    const dx = (e.clientX - dragRef.current.startX) / scale;
    const dy = (e.clientY - dragRef.current.startY) / scale;
    setLiveDelta({ entryId: dragRef.current.entryId, dx, dy });
  }

  function handleImagePointerUp(e: React.PointerEvent) {
    if (!dragRef.current) return;
    const dx = (e.clientX - dragRef.current.startX) / scale;
    const dy = (e.clientY - dragRef.current.startY) / scale;
    const finalX = Math.round(dragRef.current.baseOffsetX + dx);
    const finalY = Math.round(dragRef.current.baseOffsetY + dy);
    onImageDrag?.(dragRef.current.entryId, finalX, finalY);
    dragRef.current = null;
    setLiveDelta(null);
  }

  function imageEntryTransform(entryId: string, override?: StyleOverride): React.CSSProperties {
    if (liveDelta?.entryId === entryId) {
      const x = (override?.offsetX ?? 0) + liveDelta.dx;
      const y = (override?.offsetY ?? 0) + liveDelta.dy;
      return { transform: `translate(${x}px, ${y}px)`, zIndex: override?.zIndex ?? 1, position: 'relative' };
    }
    return offsetTransform(override);
  }

  // Collect isFixed entries for the overlay pass
  const fixedElements: React.ReactNode[] = [];

  function renderImageEntry(entry: { _id?: string; id?: string; imageUrl?: string; name: string }, entryOverride: StyleOverride | undefined, imgStyle: TemplateObject['imageStyle']) {
    const entryId = entry._id || entry.id || '';
    const isDragging = liveDelta?.entryId === entryId;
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
            maxWidth: entryOverride?.imageMaxWidth ?? imgStyle?.maxWidth ?? 200,
            maxHeight: entryOverride?.imageMaxHeight ?? imgStyle?.maxHeight ?? 200,
            borderRadius: entryOverride?.imageBorderRadius ?? imgStyle?.borderRadius ?? 0,
            opacity: entryOverride?.imageOpacity ?? imgStyle?.opacity ?? 1,
            objectFit: (entryOverride?.imageObjectFit ?? imgStyle?.objectFit ?? 'contain') as React.CSSProperties['objectFit'],
          }}
        />
      </div>
    );
  }

  const scrollContent = (
    <div
      style={{
        position: 'absolute',
        width: '100%',
        top: '100%',
        transform: `translateY(-${currentY}px)`,
        textAlign: 'center',
        willChange: 'transform',
      }}
    >
      <div style={{ height: template.spacing.topPadding }} />
      {schema.departments.map((dept, deptIdx) => {
        const deptOverride = getOverride(overrideMap, 'department', dept._id || dept.id);
        if (deptOverride?.isFixed) return null;

        return (
          <div key={deptIdx} style={offsetTransform(deptOverride)}>
            <div style={{ height: template.spacing.departmentGap }} />
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', width: '100%', gap: 0 }}>
              {dept.roles.map((role, roleIdx) => {
                const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);
                if (roleOverride?.isFixed) return null;
                const isInline = role.layoutType === 'inline';
                const roleCols = roleOverride?.columns || columns;
                const roleCharPos = roleOverride?.characterPosition || template.layout.characterPosition;

                return (
                  <div key={roleIdx} style={{
                    marginBottom: template.spacing.roleGap,
                    flex: isInline ? '1 1 0' : '1 1 100%',
                    padding: isInline ? '0 20px' : 0,
                    ...offsetTransform(roleOverride),
                  }}>
                    {role.title && (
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
                    )}

                    <div style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'center',
                      maxWidth: roleCols > 1 ? '85%' : '100%',
                      margin: '0 auto',
                    }}>
                      {role.entries.map((entry, idx) => {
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

                        return (
                          <React.Fragment key={idx}>
                            <div style={{
                              width: roleCols > 1 ? `calc(${100 / roleCols}% - ${template.spacing.entryGap}px)` : '100%',
                              color: resolveStyle(entryOverride, 'color', template.colors.entryName),
                              fontFamily: getFontFamily(resolveStyle(entryOverride, 'fontFamily', template.fonts.entryName.family)),
                              fontWeight: fontWeightToNumber(entryOverride?.fontWeight) || template.fonts.entryName.weight,
                              fontSize: resolveStyle(entryOverride, 'fontSize', template.fonts.entryName.size),
                              height: template.spacing.lineHeight,
                              lineHeight: `${template.spacing.lineHeight}px`,
                              marginRight: roleCols > 1 && !isLastInRow ? template.spacing.entryGap : 0,
                              ...offsetTransform(entryOverride),
                            }}>
                              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 12 }}>
                                {roleCharPos === 'left' && entry.characterName && (
                                  <span style={{
                                    color: resolveStyle(entryOverride, 'color', template.colors.characterName || '#cccccc'),
                                    fontFamily: getFontFamily(resolveStyle(entryOverride, 'fontFamily', template.fonts.characterName?.family || 'Arial')),
                                    fontSize: template.fonts.characterName?.size || template.fonts.entryName.size,
                                    fontStyle: template.fonts.characterName?.style || 'italic',
                                    fontWeight: template.fonts.characterName?.weight || fontWeightToNumber(entryOverride?.fontWeight) || template.fonts.entryName.weight,
                                  }}>
                                    {entry.characterName}
                                  </span>
                                )}
                                <span>{entry.name}</span>
                                {roleCharPos !== 'left' && entry.characterName && (
                                  <span style={{
                                    color: resolveStyle(entryOverride, 'color', template.colors.characterName || '#cccccc'),
                                    fontFamily: getFontFamily(resolveStyle(entryOverride, 'fontFamily', template.fonts.characterName?.family || 'Arial')),
                                    fontSize: template.fonts.characterName?.size || template.fonts.entryName.size,
                                    fontStyle: template.fonts.characterName?.style || 'italic',
                                    fontWeight: template.fonts.characterName?.weight || fontWeightToNumber(entryOverride?.fontWeight) || template.fonts.entryName.weight,
                                  }}>
                                    {entry.characterName}
                                  </span>
                                )}
                              </div>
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
          </div>
        );
      })}
      <div style={{ height: template.spacing.bottomPadding }} />
    </div>
  );

  // Build the fixed overlay — second pass for isFixed elements
  schema.departments.forEach((dept) => {
    const deptOverride = getOverride(overrideMap, 'department', dept._id || dept.id);
    if (deptOverride?.isFixed) {
      fixedElements.push(
        <div key={`fixed-dept-${dept._id || dept.id}`} style={fixedAnchorStyle(deptOverride)}>
          <div style={{
            color: resolveStyle(deptOverride, 'color', template.colors.departmentHeader),
            fontFamily: getFontFamily(resolveStyle(deptOverride, 'fontFamily', template.fonts.departmentHeader.family)),
            fontSize: resolveStyle(deptOverride, 'fontSize', template.fonts.departmentHeader.size),
          }}>
            {dept.name}
          </div>
        </div>
      );
    }

    dept.roles.forEach((role) => {
      const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);
      if (roleOverride?.isFixed) {
        fixedElements.push(
          <div key={`fixed-role-${role._id || role.id}`} style={fixedAnchorStyle(roleOverride)}>
            <div style={{
              color: resolveStyle(roleOverride, 'color', template.colors.roleTitle),
              fontFamily: getFontFamily(resolveStyle(roleOverride, 'fontFamily', template.fonts.roleTitle.family)),
              fontSize: resolveStyle(roleOverride, 'fontSize', template.fonts.roleTitle.size),
            }}>
              {role.title}
            </div>
          </div>
        );
      }

      role.entries.forEach((entry) => {
        const entryOverride = getOverride(overrideMap, 'entry', entry._id || entry.id);
        if (!entryOverride?.isFixed) return;

        fixedElements.push(
          <div key={`fixed-entry-${entry._id || entry.id}`} style={fixedAnchorStyle(entryOverride)}>
            {entry.type === 'image' && entry.imageUrl ? (
              renderImageEntry(entry, entryOverride, template.imageStyle)
            ) : (
              <div style={{
                color: resolveStyle(entryOverride, 'color', template.colors.entryName),
                fontFamily: getFontFamily(resolveStyle(entryOverride, 'fontFamily', template.fonts.entryName.family)),
                fontSize: resolveStyle(entryOverride, 'fontSize', template.fonts.entryName.size),
              }}>
                {entry.name}
              </div>
            )}
          </div>
        );
      });
    });
  });

  return (
    <>
      {scrollContent}
      {fixedElements.length > 0 && (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {fixedElements}
        </div>
      )}
    </>
  );
}
