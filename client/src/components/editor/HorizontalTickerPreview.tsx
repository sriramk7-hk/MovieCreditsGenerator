'use client';

import React, { useMemo } from 'react';
import { CreditSchema, isTextBlock, type Role } from '../../types/credit.types';
import { TemplateObject } from '../../types/template.types';
import { getFontFamily } from '@/lib/fonts';

interface HorizontalTickerPreviewProps {
  schema: CreditSchema;
  template: TemplateObject;
  elapsed: number;
  scrollSpeed: number;
}

export function HorizontalTickerPreview({
  schema,
  template,
  elapsed,
  scrollSpeed
}: HorizontalTickerPreviewProps) {

  const currentX = elapsed * scrollSpeed * 2; // Match backend's scrollSpeed * 2

  const tickerElements = useMemo(() => {
    const elements: React.ReactNode[] = [];

    schema.departments.forEach((dept, deptIdx) => {
      // Department Name
      // elements.push(
      //   <span key={`dept-${dept.id}`} style={{
      //     color: dept.styleOverride?.color ?? template.colors.departmentHeader,
      //     fontFamily: getFontFamily(dept.styleOverride?.fontFamily ?? template.fonts.departmentHeader.family),
      //     fontWeight: 700,
      //     textTransform: 'uppercase',
      //     letterSpacing: 4,
      //     marginRight: 40,
      //     display: 'inline-block'
      //   }}>
      //     {dept.name}
      //   </span>
      // );

      dept.roles.forEach((item, itemIdx) => {
        if (isTextBlock(item)) return;
        const role = item as Role;
        const roleKey = (role._id ?? role.id) || `role-${deptIdx}-${itemIdx}`;
        const entryNames = role.entries.map((entry: any, entryIdx: number) => {
          const entryKey = (entry._id ?? entry.id) || `entry-${deptIdx}-${itemIdx}-${entryIdx}`;
          return (
            <span key={entryKey} style={{
              color: template.colors.entryName,
              fontFamily: getFontFamily(template.fonts.entryName.fontFamily || ""),
              fontWeight: 400,
            }}>
              {entry.name}
            </span>
          );
        });

        elements.push(
          <span key={`role-${roleKey}`} style={{ marginRight: 40, display: 'inline-block' }}>
            <span style={{
              color: template.colors.roleTitle,
              fontFamily: getFontFamily(template.fonts.roleTitle.fontFamily || ""),
              fontWeight: 400,
              fontStyle: 'italic',
              marginRight: 16
            }}>
              {role.title}
            </span>
            {entryNames.map((el, i) => (
              <React.Fragment key={i}>
                {el}
                {i < entryNames.length - 1 && <span style={{ color: template.colors.entryName, margin: '0 8px' }}>,</span>}
              </React.Fragment>
            ))}
          </span>
        );
      });

      if (deptIdx < schema.departments.length - 1) {
        elements.push(
          <span key={`sep-${deptIdx}`} style={{
            color: template.colors.accent || template.colors.departmentHeader,
            marginRight: 40,
            display: 'inline-block'
          }}>
            •
          </span>
        )
      }
    });

    return elements;
  }, [schema, template]);

  return (
    <div style={{
      width: '100%',
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      overflow: 'hidden',
      position: 'relative',
    }}>
      <div style={{
        whiteSpace: 'nowrap',
        display: 'flex',
        alignItems: 'center',
        position: 'absolute',
        // In the editor preview, we start from the right edge and move left based on elapsed time.
        // We use left: 100% to start at the right edge, then transform: translateX(-currentX)
        left: '100%',
        transform: `translateX(-${currentX}px)`,
        fontSize: template.fonts.entryName.fontSize || 0,
        willChange: 'transform'
      }}>
        {tickerElements}
      </div>
    </div>
  );
}
