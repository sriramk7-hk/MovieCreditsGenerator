import React from 'react';
import { useCurrentFrame, useVideoConfig, interpolate, Easing } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { TemplateObject } from '@shared/types/template.types';
import { getFontFamily, FontLoader } from '../components/FontLoader';

export interface TitleCardProps {
  departments: Department[];
  template: TemplateObject;
}

export const TitleCardLayout: React.FC<TitleCardProps> = ({ departments, template }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const secondsPerCard = template.layout.secondsPerCard || 3;
  const framesPerCard = secondsPerCard * fps;

  // Reuse the logic to flatten into cards
  const cards = React.useMemo(() => {
    const sequence: { type: 'header' | 'entry', title: string, subtitle?: string, style?: any, fontList: string[] }[] = [];

    departments.forEach(dept => {
      // sequence.push({
      //   type: 'header',
      //   title: dept.name,
      //   fontList: [dept.styleOverride?.fontFamily ?? template.fonts.departmentHeader.family],
      //   style: {
      //     color: dept.styleOverride?.color ?? template.colors.departmentHeader,
      //     fontFamily: getFontFamily(dept.styleOverride?.fontFamily ?? template.fonts.departmentHeader.family),
      //     fontSize: 80,
      //     textTransform: 'uppercase',
      //     letterSpacing: 12,
      //   }
      // });

      dept.roles.forEach(role => {
        const fontList = [
          role.entries[0]?.styleOverride?.fontFamily ?? template.fonts.entryName.family,
          role.styleOverride?.fontFamily ?? template.fonts.roleTitle.family
        ];

        sequence.push({
          type: 'entry',
          title: role.entries.map(e => e.name).join(' & '),
          subtitle: role.title,
          fontList,
          style: {
            name: {
              color: role.entries[0]?.styleOverride?.color ?? template.colors.entryName,
              fontFamily: getFontFamily(role.entries[0]?.styleOverride?.fontFamily ?? template.fonts.entryName.family),
              fontSize: 100,
            },
            role: {
              color: role.styleOverride?.color ?? template.colors.roleTitle,
              fontFamily: getFontFamily(role.styleOverride?.fontFamily ?? template.fonts.roleTitle.family),
              fontSize: 32,
              textTransform: 'uppercase',
              letterSpacing: 6,
              fontStyle: 'italic'
            }
          }
        });
      });
    });

    return sequence;
  }, [departments, template]);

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
    // Slide up: starts lower (+50px), ends higher (-50px)
    const translateY = interpolate(
      frameInCard,
      [0, 15, framesPerCard - 15, framesPerCard],
      [50, 0, 0, -50],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.25, 0.1, 0.25, 1) }
    );
    transform = `translateY(${translateY}px)`;
  } else if (animationType === 'zoom') {
    opacity = fadeOpacity;
    // Zoom in: starts small (0.8), ends large (1.2)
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

      <div style={{ opacity, transform: `scale(${scale})`, display: 'flex', flexDirection: 'column', gap: 24 }}>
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
