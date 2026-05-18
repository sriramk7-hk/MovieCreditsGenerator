'use client';

import React, { useMemo } from 'react';
import { CreditSchema, isTextBlock, type Role } from '../../types/credit.types';
import { TemplateObject } from '../../types/template.types';
import { getFontFamily } from '@/lib/fonts';
import { OverrideMap, getOverride, resolveStyle } from '@shared/utils/resolveOverride';

interface KineticPreviewProps {
  schema: CreditSchema;
  template: TemplateObject;
  elapsed: number;
  overrideMap: OverrideMap;
}

export function KineticPreview({
  schema,
  template,
  elapsed,
  overrideMap,
}: KineticPreviewProps) {
  const secondsPerItem = 2.5;

  const items = useMemo(() => {
    const sequence: { type: 'header' | 'entry', title: string, subtitle?: string, style?: any }[] = [];

    schema.departments.forEach(dept => {
      dept.roles.forEach(item => {
        if (isTextBlock(item)) return;
        const role = item as Role;
        const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);
        const firstEntryOverride = role.entries[0] ? getOverride(overrideMap, 'entry', role.entries[0]._id || role.entries[0].id) : undefined;

        sequence.push({
          type: 'entry',
          title: role.entries.map(e => e.name).join(' & '),
          subtitle: role.title,
          style: {
            name: {
              color: resolveStyle(firstEntryOverride, 'color', template.colors.entryName),
              fontFamily: getFontFamily(resolveStyle(firstEntryOverride, 'fontFamily', template.fonts.entryName.family)),
              fontSize: resolveStyle(firstEntryOverride, 'fontSize', template.fonts.entryName.size) * 4.8,
              fontWeight: 700,
            },
            role: {
              color: resolveStyle(roleOverride, 'color', template.colors.roleTitle),
              fontFamily: getFontFamily(resolveStyle(roleOverride, 'fontFamily', template.fonts.roleTitle.family)),
              fontSize: resolveStyle(roleOverride, 'fontSize', template.fonts.roleTitle.size) * 1.5,
              textTransform: 'uppercase',
              letterSpacing: '0.2em',
            }
          }
        });
      });
    });

    return sequence;
  }, [schema, template, overrideMap]);

  const currentIndex = Math.floor(elapsed / secondsPerItem);
  const activeItem = items[currentIndex];

  if (!activeItem) return null;

  // Simulate backend timing
  const itemElapsed = elapsed % secondsPerItem;
  const frameApprox = itemElapsed * 30; // Approx frames based on 30fps
  const totalFrames = secondsPerItem * 30;

  // Simulate interpolate function
  const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));
  const lerp = (progress: number, start: number, end: number) => start + (end - start) * progress;

  // Staggered logic
  const roleIn = clamp(frameApprox / 15, 0, 1);
  const nameIn = clamp((frameApprox - 5) / 15, 0, 1);
  const roleOut = clamp((frameApprox - (totalFrames - 20)) / 15, 0, 1);
  const nameOut = clamp((frameApprox - (totalFrames - 15)) / 15, 0, 1);

  const roleOpacity = roleIn * (1 - roleOut);
  const nameOpacity = nameIn * (1 - nameOut);

  // Left to Center to Left (Role)
  const roleTranslateX = lerp(roleIn, -100, 0) + lerp(roleOut, 0, -100);
  // Right to Center to Right (Name)
  const nameTranslateX = lerp(nameIn, 100, 0) + lerp(nameOut, 0, 100);

  return (
    <div style={{
      width: '100%',
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      textAlign: 'center',
      padding: '0 10%',
      overflow: 'hidden'
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2vh' }}>
        {activeItem.type === 'header' ? (
          <h1 style={{ ...activeItem.style, margin: 0, opacity: roleOpacity, transform: `translateX(${roleTranslateX}px)` }}>
            {activeItem.title}
          </h1>
        ) : (
          <>
            <span style={{ ...activeItem.style.role, opacity: roleOpacity, transform: `translateX(${roleTranslateX}px)` }}>
              {activeItem.subtitle}
            </span>
            <h2 style={{ ...activeItem.style.name, margin: 0, opacity: nameOpacity, transform: `translateX(${nameTranslateX}px)` }}>
              {activeItem.title}
            </h2>
          </>
        )}
      </div>
    </div>
  );
}
