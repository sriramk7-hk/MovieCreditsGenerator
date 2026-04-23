'use client';

import React, { useMemo } from 'react';
import { CreditSchema } from '../../types/credit.types';
import { TemplateObject } from '../../types/template.types';
import { getFontFamily } from '@/lib/fonts';

interface KineticPreviewProps {
  schema: CreditSchema;
  template: TemplateObject;
  elapsed: number;
}

export function KineticPreview({
  schema,
  template,
  elapsed,
}: KineticPreviewProps) {
  const secondsPerItem = 2.5;
  
  const items = useMemo(() => {
    const sequence: { type: 'header' | 'entry', title: string, subtitle?: string, style?: any }[] = [];

    schema.departments.forEach(dept => {
      sequence.push({
        type: 'header',
        title: dept.name,
        style: {
          color: dept.styleOverride?.color ?? template.colors.departmentHeader,
          fontFamily: getFontFamily(dept.styleOverride?.fontFamily ?? template.fonts.departmentHeader.family),
          fontSize: '4vw',
          textTransform: 'uppercase',
          letterSpacing: '0.4em',
          fontWeight: 800,
        }
      });

      dept.roles.forEach(role => {
        sequence.push({
          type: 'entry',
          title: role.entries.map(e => e.name).join(' & '),
          subtitle: role.title,
          style: {
            name: {
              color: role.entries[0]?.styleOverride?.color ?? template.colors.entryName,
              fontFamily: getFontFamily(role.entries[0]?.styleOverride?.fontFamily ?? template.fonts.entryName.family),
              fontSize: '6vw',
              fontWeight: 700,
            },
            role: {
              color: role.styleOverride?.color ?? template.colors.roleTitle,
              fontFamily: getFontFamily(role.styleOverride?.fontFamily ?? template.fonts.roleTitle.family),
              fontSize: '1.5vw',
              textTransform: 'uppercase',
              letterSpacing: '0.2em',
            }
          }
        });
      });
    });

    return sequence;
  }, [schema, template]);

  const currentIndex = Math.floor(elapsed / secondsPerItem);
  const activeItem = items[currentIndex];
  
  if (!activeItem) return null;

  const itemElapsed = elapsed % secondsPerItem;
  
  // Quick CSS-only animation simulation
  const opacity = itemElapsed < 0.3 ? (itemElapsed / 0.3) : itemElapsed > (secondsPerItem - 0.3) ? (secondsPerItem - itemElapsed) / 0.3 : 1;
  const translateY = itemElapsed < 0.3 ? (1 - itemElapsed / 0.3) * 20 : 0;

  return (
    <div style={{
      width: '100%',
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      textAlign: 'center',
      padding: '0 10%',
      opacity: Math.max(0, opacity),
      transform: `translateY(${translateY}px)`,
      transition: 'none' // We update via React state (elapsed)
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2vh' }}>
        {activeItem.type === 'header' ? (
          <h1 style={{ ...activeItem.style, margin: 0 }}>{activeItem.title}</h1>
        ) : (
          <>
            <span style={{ ...activeItem.style.role }}>{activeItem.subtitle}</span>
            <h2 style={{ ...activeItem.style.name, margin: 0 }}>{activeItem.title}</h2>
          </>
        )}
      </div>
    </div>
  );
}
