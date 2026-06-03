'use client';

import React, { useState, useEffect } from 'react';
import { Department, isTextBlock, type Role } from '../../types/credit.types';
import { TemplateObject } from '../../types/template.types';
import { getFontFamily } from '@/lib/fonts';
import { OverrideMap, getOverride, resolveStyle } from '@shared/utils/resolveOverride';
import { buildCardAnimationStyle, animationFraction } from '@shared/utils/cardAnimation';

interface CardPreviewProps {
  departments: Department[];
  template: TemplateObject | any;
  elapsed: number;
  setElapsed: (val: number) => void;
  isPlaying: boolean;
  overrideMap: OverrideMap;
}

export function CardPreview({
  departments,
  template,
  elapsed,
  setElapsed,
  isPlaying,
  overrideMap,
}: CardPreviewProps) {
  const secondsPerCard = template.layout.secondsPerCard || 3;

  // Flatten departments/roles into a sequence of "Cards"
  const cards = React.useMemo(() => {
    const sequence: { type: 'header' | 'entry', title: string, subtitle?: string, style?: any }[] = [];

    departments.forEach(dept => {
      dept.roles.forEach(item => {
        if (isTextBlock(item)) return;
        const role = item as Role;
        const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);
        const firstEntryOverride = role.entries[0] ? getOverride(overrideMap, 'entry', role.entries[0]._id || role.entries[0].id) : undefined;

        sequence.push({
          type: 'entry',
          title: role.entries.map((e: any) => e.name).join(' & '),
          subtitle: role.title,
          style: {
            name: {
              color: resolveStyle(firstEntryOverride, 'color', template.colors.entryName),
              fontFamily: getFontFamily(resolveStyle(firstEntryOverride, 'fontFamily', template.fonts.entryName.family)),
              fontSize: resolveStyle(firstEntryOverride, 'fontSize', template.fonts.entryName.size) * 2.6,
            },
            role: {
              color: resolveStyle(roleOverride, 'color', template.colors.roleTitle),
              fontFamily: getFontFamily(resolveStyle(roleOverride, 'fontFamily', template.fonts.roleTitle.family)),
              fontSize: resolveStyle(roleOverride, 'fontSize', template.fonts.roleTitle.size) * 1.5,
              textTransform: 'uppercase',
              letterSpacing: 4,
              fontStyle: 'italic'
            }
          }
        });
      });
    });

    return sequence;
  }, [departments, template, overrideMap]);

  const currentIndex = Math.floor(elapsed / secondsPerCard);
  const activeCard = cards[currentIndex % cards.length];

  const cardProgress = (elapsed % secondsPerCard) / secondsPerCard;
  const animFrac = animationFraction(template.layout.animationDurationSec, secondsPerCard);
  const { opacity, transform, filter } = buildCardAnimationStyle(
    cardProgress,
    template.layout.animationType,
    { enterFraction: animFrac, exitFraction: animFrac },
  );

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: template.colors.background,
        textAlign: 'center',
        padding: 40,
        overflow: 'hidden',
      }}
    >
      {activeCard && (
        <div style={{ opacity, transform, filter, willChange: 'opacity, transform, filter', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {activeCard.type === 'header' ? (
            <h1 style={{ ...activeCard.style, margin: 0 }}>{activeCard.title}</h1>
          ) : (
            <>
              <span style={{ ...activeCard.style.role }}>{activeCard.subtitle}</span>
              <h2 style={{ ...activeCard.style.name, margin: 0 }}>{activeCard.title}</h2>
            </>
          )}
        </div>
      )}

      {/* Indicator */}
      <div style={{ position: 'absolute', bottom: 20, right: 20, fontSize: 10, opacity: 0.3, color: template.colors.entryName }}>
        CARD {currentIndex + 1} / {cards.length}
      </div>
    </div>
  );
}
