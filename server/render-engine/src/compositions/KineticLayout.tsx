import React from 'react';
import { useCurrentFrame, useVideoConfig, interpolate, Easing, AbsoluteFill, Sequence } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { TemplateObject } from '@shared/types/template.types';
import { getFontFamily, FontLoader } from '../components/FontLoader';
import { ElementOverride } from '@shared/types/project.types';
import { buildOverrideMap, getOverride, resolveStyle } from '@shared/utils/resolveOverride';

export interface KineticProps {
  departments: Department[];
  template: TemplateObject;
  departmentOverrides?: ElementOverride[];
  roleOverrides?: ElementOverride[];
  entryOverrides?: ElementOverride[];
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

export const KineticLayout: React.FC<KineticProps> = ({
  departments,
  template,
  departmentOverrides,
  roleOverrides,
  entryOverrides,
}) => {
  const { fps } = useVideoConfig();
  const secondsPerItem = 2.5; // Kinetic is usually faster
  const framesPerItem = Math.floor(secondsPerItem * fps);

  const overrideMap = React.useMemo(
    () => buildOverrideMap(departmentOverrides, roleOverrides, entryOverrides),
    [departmentOverrides, roleOverrides, entryOverrides]
  );

  const items = React.useMemo(() => {
    const sequence: { type: 'header' | 'entry', title: string, subtitle?: string, style?: any, fontList: string[] }[] = [];

    departments.forEach(dept => {
      dept.roles.forEach(role => {
        const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);
        const firstEntryOverride = role.entries[0] ? getOverride(overrideMap, 'entry', role.entries[0]._id || role.entries[0].id) : undefined;

        sequence.push({
          type: 'entry',
          title: role.entries.filter((e: any) => e.itemType !== 'text-block').map((e: any) => e.name).join(' & '),
          subtitle: role.title,
          fontList: [
            resolveStyle(firstEntryOverride, 'fontFamily', template.fonts.entryName.family),
            resolveStyle(roleOverride, 'fontFamily', template.fonts.roleTitle.family),
          ],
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
              letterSpacing: 8,
            }
          }
        });
      });
    });

    return sequence;
  }, [departments, template, overrideMap]);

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
