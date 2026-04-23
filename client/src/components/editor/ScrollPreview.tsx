'use client';

import React from 'react';
import { CreditSchema } from '../../types/credit.types';
import { TemplateObject } from '../../types/template.types';
import { getFontFamily } from '@/lib/fonts';

interface ScrollPreviewProps {
  schema: CreditSchema;
  template: TemplateObject;
  currentY: number;
  columns: number;
}

export function ScrollPreview({
  schema,
  template,
  currentY,
  columns,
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
      {schema.departments.map(dept => (
        <div key={dept.id}>
          {/* Department Header Spacer */}
          <div style={{ height: template.spacing.departmentGap }} />
          
          <div style={{
            color: dept.styleOverride?.color ?? template.colors.departmentHeader,
            fontFamily: getFontFamily(dept.styleOverride?.fontFamily ?? template.fonts.departmentHeader.family),
            fontWeight: dept.styleOverride?.fontWeight === 'bold' ? 700 : dept.styleOverride?.fontWeight === 'light' ? 300 : template.fonts.departmentHeader.weight,
            fontStyle: template.fonts.departmentHeader.style === 'italic' ? 'italic' : 'normal',
            fontSize: dept.styleOverride?.fontSize ?? 24,
            height: template.spacing.lineHeight,
            lineHeight: `${template.spacing.lineHeight}px`,
            letterSpacing: dept.styleOverride?.letterSpacing ? `${dept.styleOverride.letterSpacing}px` : '0.05em',
            textTransform: (dept.styleOverride?.textTransform as any) ?? 'uppercase'
          }}>
            {dept.name}
          </div>

          {dept.roles.map(role => (
            <div key={role.id}>
              {role.title && (
                <>
                  {/* Role Gap */}
                  <div style={{ height: template.spacing.roleGap }} />
                  <div style={{
                    color: role.styleOverride?.color ?? template.colors.roleTitle,
                    fontFamily: getFontFamily(role.styleOverride?.fontFamily ?? template.fonts.roleTitle.family),
                    fontWeight: role.styleOverride?.fontWeight === 'bold' ? 700 : role.styleOverride?.fontWeight === 'light' ? 300 : template.fonts.roleTitle.weight,
                    fontStyle: template.fonts.roleTitle.style === 'italic' ? 'italic' : 'normal',
                    fontSize: role.styleOverride?.fontSize ?? 16,
                    height: template.spacing.lineHeight,
                    lineHeight: `${template.spacing.lineHeight}px`,
                    letterSpacing: role.styleOverride?.letterSpacing ? `${role.styleOverride.letterSpacing}px` : 'normal',
                    textTransform: (role.styleOverride?.textTransform as any) ?? 'none',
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
                maxWidth: columns > 1 ? '85%' : '100%',
                margin: '0 auto'
              }}>
                {role.entries.map((entry, idx) => {
                  const override = entry.styleOverride || {};
                  const isLastInRow = (idx + 1) % columns === 0 || (idx + 1) === role.entries.length;
                  
                  return (
                    <React.Fragment key={entry.id}>
                      <div style={{
                        width: columns > 1 ? `calc(${100 / columns}% - ${template.spacing.entryGap}px)` : '100%',
                        color: override.color ?? template.colors.entryName,
                        fontFamily: getFontFamily(override.fontFamily ?? template.fonts.entryName.family),
                        fontWeight: override.fontWeight === 'bold' ? 700 : override.fontWeight === 'light' ? 300 : template.fonts.entryName.weight,
                        fontSize: override.fontSize ?? 18,
                        height: template.spacing.lineHeight,
                        lineHeight: `${template.spacing.lineHeight}px`,
                        marginRight: columns > 1 && !isLastInRow ? template.spacing.entryGap : 0
                      }}>
                        {entry.name}
                      </div>
                      {/* If it's the last in row, add the entryGap below it */}
                      {isLastInRow && <div style={{ width: '100%', height: template.spacing.entryGap }} />}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ))}
      <div style={{ height: template.spacing.bottomPadding }} />
    </div>
  );
}
