import React from 'react';
import { useCurrentFrame, useVideoConfig, interpolate, Easing, AbsoluteFill, Sequence } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { TemplateObject } from '@shared/types/template.types';
import { getFontFamily, FontLoader } from '../components/FontLoader';

export interface KineticProps {
  departments: Department[];
  template: TemplateObject;
}

const KineticEntry: React.FC<{
  title: string;
  subtitle?: string;
  style: any;
  frame: number;
  fps: number;
  duration: number;
}> = ({ title, subtitle, style, frame, fps, duration }) => {
  // Entrance animation (0 to 20 frames)
  const entranceProgress = interpolate(frame, [0, 20], [0, 1], {
    easing: Easing.out(Easing.exp),
    extrapolateRight: 'clamp',
  });

  // Exit animation (duration-20 to duration)
  const exitProgress = interpolate(frame, [duration - 15, duration], [0, 1], {
    easing: Easing.in(Easing.exp),
    extrapolateLeft: 'clamp',
  });

  const opacity = entranceProgress * (1 - exitProgress);
  const translateY = interpolate(entranceProgress, [0, 1], [40, 0]) + interpolate(exitProgress, [0, 1], [0, -40]);
  const scale = interpolate(entranceProgress, [0, 1], [0.95, 1]);

  return (
    <div style={{ opacity, transform: `translateY(${translateY}px) scale(${scale})`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      {subtitle && <span style={{ ...style.role }}>{subtitle}</span>}
      <h2 style={{ ...style.name, margin: 0 }}>{title}</h2>
    </div>
  );
};

export const KineticLayout: React.FC<KineticProps> = ({ departments, template }) => {
  const { fps } = useVideoConfig();
  const secondsPerItem = 2.5; // Kinetic is usually faster
  const framesPerItem = Math.floor(secondsPerItem * fps);

  const items = React.useMemo(() => {
    const sequence: { type: 'header' | 'entry', title: string, subtitle?: string, style?: any, fontList: string[] }[] = [];

    departments.forEach(dept => {
      sequence.push({
        type: 'header',
        title: dept.name,
        fontList: [dept.styleOverride?.fontFamily ?? template.fonts.departmentHeader.family],
        style: {
          color: dept.styleOverride?.color ?? template.colors.departmentHeader,
          fontFamily: getFontFamily(dept.styleOverride?.fontFamily ?? template.fonts.departmentHeader.family),
          fontSize: 72,
          textTransform: 'uppercase',
          letterSpacing: 16,
          fontWeight: 800,
        }
      });

      dept.roles.forEach(role => {
        sequence.push({
          type: 'entry',
          title: role.entries.map(e => e.name).join(' & '),
          subtitle: role.title,
          fontList: [
            role.entries[0]?.styleOverride?.fontFamily ?? template.fonts.entryName.family,
            role.styleOverride?.fontFamily ?? template.fonts.roleTitle.family
          ],
          style: {
            name: {
              color: role.entries[0]?.styleOverride?.color ?? template.colors.entryName,
              fontFamily: getFontFamily(role.entries[0]?.styleOverride?.fontFamily ?? template.fonts.entryName.family),
              fontSize: 110,
              fontWeight: 700,
            },
            role: {
              color: role.styleOverride?.color ?? template.colors.roleTitle,
              fontFamily: getFontFamily(role.styleOverride?.fontFamily ?? template.fonts.roleTitle.family),
              fontSize: 28,
              textTransform: 'uppercase',
              letterSpacing: 8,
            }
          }
        });
      });
    });

    return sequence;
  }, [departments, template]);

  return (
    <AbsoluteFill style={{ background: template.colors.background }}>
      {items.map((item, i) => (
        <Sequence key={i} from={i * framesPerItem} durationInFrames={framesPerItem}>
          <AbsoluteFill style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
            <FontLoader fonts={item.fontList} />
            <KineticEntry 
              title={item.title} 
              subtitle={item.subtitle} 
              style={item.style} 
              frame={useCurrentFrame()} // Note: this is relative to Sequence
              fps={fps}
              duration={framesPerItem}
            />
          </AbsoluteFill>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
