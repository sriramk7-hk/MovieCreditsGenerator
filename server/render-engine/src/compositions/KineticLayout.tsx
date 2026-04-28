import React from 'react';
import { useCurrentFrame, useVideoConfig, interpolate, Easing, AbsoluteFill, Sequence } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { TemplateObject } from '@shared/types/template.types';
import { getFontFamily, FontLoader } from '../components/FontLoader';

export interface KineticProps {
  departments: Department[];
  template: TemplateObject;
}

export const KineticEntry: React.FC<{
  title: string;
  subtitle?: string;
  style: any;
  fps: number;
  duration: number;
}> = ({ title, subtitle, style, fps, duration }) => {
  const frame = useCurrentFrame();

  // Base timing (staggered)
  const roleEntrance = interpolate(frame, [0, 15], [0, 1], { easing: Easing.out(Easing.exp), extrapolateRight: 'clamp' });
  const nameEntrance = interpolate(frame, [5, 20], [0, 1], { easing: Easing.out(Easing.exp), extrapolateRight: 'clamp' }); // 5 frames delayed

  const roleExit = interpolate(frame, [duration - 20, duration - 5], [0, 1], { easing: Easing.in(Easing.exp), extrapolateLeft: 'clamp' });
  const nameExit = interpolate(frame, [duration - 15, duration], [0, 1], { easing: Easing.in(Easing.exp), extrapolateLeft: 'clamp' });

  // Role: Slides from Left to Center, then Center to Left
  const roleOpacity = roleEntrance * (1 - roleExit);
  const roleTranslateX = interpolate(roleEntrance, [0, 1], [-100, 0]) + interpolate(roleExit, [0, 1], [0, -100]);

  // Name: Slides from Right to Center, then Center to Right
  const nameOpacity = nameEntrance * (1 - nameExit);
  const nameTranslateX = interpolate(nameEntrance, [0, 1], [100, 0]) + interpolate(nameExit, [0, 1], [0, 100]);

  // Determine correct style based on whether this is a header or an entry
  const isHeader = !subtitle;
  const mainStyle = isHeader ? style : style.name;
  const roleStyle = isHeader ? undefined : style.role;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      {!isHeader && (
        <span style={{ ...roleStyle, opacity: roleOpacity, transform: `translateX(${roleTranslateX}px)` }}>
          {subtitle}
        </span>
      )}
      <h2 style={{ ...mainStyle, margin: 0, opacity: nameOpacity, transform: `translateX(${nameTranslateX}px)` }}>
        {title}
      </h2>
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
      // sequence.push({
      //   type: 'header',
      //   title: dept.name,
      //   fontList: [dept.styleOverride?.fontFamily ?? template.fonts.departmentHeader.family],
      //   style: {
      //     color: dept.styleOverride?.color ?? template.colors.departmentHeader,
      //     fontFamily: getFontFamily(dept.styleOverride?.fontFamily ?? template.fonts.departmentHeader.family),
      //     fontSize: 72,
      //     textTransform: 'uppercase',
      //     letterSpacing: 16,
      //     fontWeight: 800,
      //   }
      // });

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
              fps={fps}
              duration={framesPerItem}
            />
          </AbsoluteFill>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
