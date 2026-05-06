'use client';

import React from 'react';
import { CreditSchema } from '../../types/credit.types';
import { TemplateObject } from '../../types/template.types';
import { getFontFamily } from '@/lib/fonts';
import { OverrideMap, getOverride, resolveStyle, fontWeightToNumber } from '@shared/utils/resolveOverride';

interface ScrollPreviewProps {
  schema: CreditSchema;
  template: TemplateObject;
  currentY: number;
  columns: number;
  overrideMap: OverrideMap;
}

export function ScrollPreview({
  schema,
  template,
  currentY,
  columns,
  overrideMap,
}: ScrollPreviewProps) {
  return (
    <div
      style={{
        position: 'absolute',
        width: '100%',
        top: '100%',
        transform: `translateY(-${currentY}px)`,
        textAlign: 'center',
        willChange: 'transform'
      }}
    >
      <div style={{ height: template.spacing.topPadding }} />
      {schema.departments.map((dept, index) => {
        const deptOverride = getOverride(overrideMap, 'department', dept._id || dept.id);

        return (
          <div key={index}>
            {/* Department Header */}
            {/* <div style={{
                color: resolveStyle(deptOverride, 'color', template.colors.departmentHeader),
                fontFamily: getFontFamily(resolveStyle(deptOverride, 'fontFamily', template.fonts.departmentHeader.family)),
                fontSize: resolveStyle(deptOverride, 'fontSize', template.fonts.departmentHeader.size),
                fontWeight: 700,
                letterSpacing: 4,
                textTransform: 'uppercase',
                height: template.spacing.lineHeight,
                lineHeight: `${template.spacing.lineHeight}px`,
                marginBottom: template.spacing.departmentGap / 2
            }}>
                {dept.name}
            </div> */}

            <div style={{ height: template.spacing.departmentGap }} />

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', width: '100%', gap: 0 }}>
              {dept.roles.map((role, index) => {
                const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);
                const isInline = role.layoutType === 'inline';

                return (
                  <div key={index} style={{
                    marginBottom: template.spacing.roleGap,
                    flex: isInline ? '1 1 0' : '1 1 100%',
                    padding: isInline ? '0 20px' : 0
                  }}>
                    {role.title && (
                      <>
                        <div style={{
                          color: resolveStyle(roleOverride, 'color', template.colors.roleTitle),
                          fontFamily: getFontFamily(resolveStyle(roleOverride, 'fontFamily', template.fonts.roleTitle.family)),
                          fontWeight: fontWeightToNumber(roleOverride?.fontWeight) || template.fonts.roleTitle.weight,
                          fontStyle: template.fonts.roleTitle.style === 'italic' ? 'italic' : 'normal',
                          fontSize: resolveStyle(roleOverride, 'fontSize', template.fonts.roleTitle.size),
                          height: template.spacing.lineHeight,
                          lineHeight: `${template.spacing.lineHeight}px`,
                          letterSpacing: roleOverride?.letterSpacing ? `${roleOverride.letterSpacing}px` : 'normal',
                          textTransform: (resolveStyle(roleOverride, 'textTransform', 'none') as any),
                          marginBottom: template.spacing.entryGap,
                        }}>
                          {role.title}
                        </div>
                      </>
                    )}

                    {/* Entries Grid */}
                    <div style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'center',
                      maxWidth: (roleOverride?.columns || columns) > 1 ? '85%' : '100%',
                      margin: '0 auto'
                    }}>
                      {role.entries.map((entry, idx) => {
                        const entryOverride = getOverride(overrideMap, 'entry', entry._id || entry.id);
                        const roleCols = roleOverride?.columns || columns;
                        const isLastInRow = (idx + 1) % roleCols === 0 || (idx + 1) === role.entries.length;
                        const roleCharPos = roleOverride?.characterPosition || template.layout.characterPosition;

                        if (entry.type === 'image' && entry.imageUrl) {
                          const imgStyle = template.imageStyle;
                          const entryImgOverride = getOverride(overrideMap, 'entry', entry._id || entry.id);
                          return (
                            <React.Fragment key={idx}>
                              <div style={{ width: '100%', display: 'flex', justifyContent: entryImgOverride?.imageObjectFit === 'fill' ? 'stretch' : (imgStyle?.alignment ?? 'center'), margin: `${imgStyle?.marginTop ?? 20}px 0 ${imgStyle?.marginBottom ?? 0}px` }}>
                                <img
                                  src={entry.imageUrl}
                                  alt={entry.name}
                                  style={{
                                    maxWidth: entryImgOverride?.imageMaxWidth ?? imgStyle?.maxWidth ?? 200,
                                    maxHeight: entryImgOverride?.imageMaxHeight ?? imgStyle?.maxHeight ?? 200,
                                    borderRadius: entryImgOverride?.imageBorderRadius ?? imgStyle?.borderRadius ?? 0,
                                    opacity: entryImgOverride?.imageOpacity ?? imgStyle?.opacity ?? 1,
                                    objectFit: (entryImgOverride?.imageObjectFit ?? imgStyle?.objectFit ?? 'contain') as React.CSSProperties['objectFit'],
                                  }}
                                />
                              </div>
                              {isLastInRow && <div style={{ width: '100%', height: template.spacing.entryGap }} />}
                            </React.Fragment>
                          )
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
                              marginRight: roleCols > 1 && !isLastInRow ? template.spacing.entryGap : 0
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
                            {/* If it's the last in row, add the entryGap below it */}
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
}
