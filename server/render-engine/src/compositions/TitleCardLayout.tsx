import React from 'react';
import { useCurrentFrame, useVideoConfig, interpolate, Easing } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { TemplateObject } from '@shared/types/template.types';
import { getFontFamily, FontLoader } from '../components/FontLoader';
import { ElementOverride } from '@shared/types/project.types';
import { buildOverrideMap, getOverride, resolveStyle } from '@shared/utils/resolveOverride';

export interface TitleCardProps {
  departments: Department[];
  template: TemplateObject;
  departmentOverrides?: ElementOverride[];
  roleOverrides?: ElementOverride[];
  entryOverrides?: ElementOverride[];
}

export const TitleCardLayout: React.FC<TitleCardProps> = ({
  departments,
  template,
  departmentOverrides,
  roleOverrides,
  entryOverrides,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const overrideMap = React.useMemo(
    () => buildOverrideMap(departmentOverrides, roleOverrides, entryOverrides),
    [departmentOverrides, roleOverrides, entryOverrides]
  );

  const secondsPerCard = template.layout.secondsPerCard || 3;
  const framesPerCard = secondsPerCard * fps;

  // Reuse the logic to flatten into cards
  const cards = React.useMemo(() => {
    const sequence: { type: 'header' | 'entry', title: string, subtitle?: string, style?: any, fontList: string[] }[] = [];

    departments.forEach(dept => {
      dept.roles.forEach(role => {
        const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);
        const firstEntryOverride = role.entries[0] ? getOverride(overrideMap, 'entry', role.entries[0]._id || role.entries[0].id) : undefined;

        const fontList = [
          resolveStyle(firstEntryOverride, 'fontFamily', template.fonts.entryName.family),
          resolveStyle(roleOverride, 'fontFamily', template.fonts.roleTitle.family),
        ];

        sequence.push({
          type: 'entry',
          title: role.entries.filter((e: any) => e.itemType !== 'text-block').map((e: any) => e.name).join(' & '),
          subtitle: role.title,
          fontList,
          style: {
            name: {
              color: resolveStyle(firstEntryOverride, 'color', template.colors.entryName),
              fontFamily: getFontFamily(resolveStyle(firstEntryOverride, 'fontFamily', template.fonts.entryName.family)),
              fontSize: resolveStyle(firstEntryOverride, 'fontSize', template.fonts.entryName.size) * 4.0,
            },
            role: {
              color: resolveStyle(roleOverride, 'color', template.colors.roleTitle),
              fontFamily: getFontFamily(resolveStyle(roleOverride, 'fontFamily', template.fonts.roleTitle.family)),
              fontSize: resolveStyle(roleOverride, 'fontSize', template.fonts.roleTitle.size) * 1.2,
              textTransform: 'uppercase',
              letterSpacing: 6,
              fontStyle: 'italic'
            }
          }
        });
      });
    });

    return sequence;
  }, [departments, template, overrideMap]);

  const currentIndex = Math.floor(frame / framesPerCard);
  const activeCard = cards[currentIndex];

  if (!activeCard) return null;

  const frameInCard = frame % framesPerCard;

  const animationType = template.layout.animationType || 'fade';

  // Cinematic Fade Animation (baseline for all effects)
  const fadeOpacity = interpolate(
    frameInCard,
    [0, 15, framesPerCard - 15, framesPerCard],
    [0, 1, 1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  let opacity = 1;
  let transform = 'none';

  if (animationType === 'fade') {
    opacity = fadeOpacity;
    const scale = interpolate(frameInCard, [0, framesPerCard], [1, 1.05], { easing: Easing.out(Easing.quad) });
    transform = `scale(${scale})`;
  } else if (animationType === 'slide') {
    opacity = fadeOpacity;
    const translateY = interpolate(
      frameInCard,
      [0, 15, framesPerCard - 15, framesPerCard],
      [50, 0, 0, -50],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.25, 0.1, 0.25, 1) }
    );
    transform = `translateY(${translateY}px)`;
  } else if (animationType === 'zoom') {
    opacity = fadeOpacity;
    const scale = interpolate(
      frameInCard,
      [0, 15, framesPerCard - 15, framesPerCard],
      [0.8, 1, 1, 1.2],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.25, 0.1, 0.25, 1) }
    );
    transform = `scale(${scale})`;
  }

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
      }}
    >
      <FontLoader fonts={activeCard.fontList} />

      <div style={{ opacity, transform, display: 'flex', flexDirection: 'column', gap: 24 }}>
        {activeCard.type === 'header' ? (
          <h1 style={{ ...activeCard.style, margin: 0 }}>{activeCard.title}</h1>
        ) : (
          <>
            <span style={{ ...activeCard.style.role }}>{activeCard.subtitle}</span>
            <h2 style={{ ...activeCard.style.name, margin: 0 }}>{activeCard.title}</h2>
          </>
        )}
      </div>
    </div>
  );
};
