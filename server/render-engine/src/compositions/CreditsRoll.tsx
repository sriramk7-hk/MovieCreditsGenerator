import React from 'react';
import { useCurrentFrame, useVideoConfig, interpolate, Easing } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { CreditEntry as CreditEntryComp } from '../components/CreditEntry';
import { DepartmentHeader } from '../components/DepartmentHeader';
import { TemplateObject } from '@shared/types/template.types';
import { FontLoader, getFontFamily } from '../components/FontLoader';
import { ElementOverride } from '@shared/types/project.types';
import { buildOverrideMap, getOverride, resolveStyle, fontWeightToNumber } from '@shared/utils/resolveOverride';

export interface CreditsRollProps {
  creditId: string;
  templateId: string;
  template: TemplateObject;
  totalHeightPx: number;
  scrollSpeed: number;    // pixels per second
  fps: number;
  departments: Department[];
  departmentOverrides?: ElementOverride[];
  roleOverrides?: ElementOverride[];
  entryOverrides?: ElementOverride[];
}

export const CreditsRoll: React.FC<CreditsRollProps> = ({
  template,
  scrollSpeed,
  departments,
  departmentOverrides,
  roleOverrides,
  entryOverrides,
}) => {
  const frame = useCurrentFrame();
  const { height, fps } = useVideoConfig();

  const { colors, fonts, spacing, layout } = template;

  const overrideMap = React.useMemo(
    () => buildOverrideMap(departmentOverrides, roleOverrides, entryOverrides),
    [departmentOverrides, roleOverrides, entryOverrides]
  );

  // Collect all unique fonts to load
  const usedFonts = React.useMemo(() => {
    const set = new Set<string>();
    // Template defaults
    set.add(fonts.departmentHeader.family);
    set.add(fonts.roleTitle.family);
    set.add(fonts.entryName.family);

    // Overrides
    overrideMap.department.forEach((o) => { if (o.fontFamily) set.add(o.fontFamily); });
    overrideMap.role.forEach((o) => { if (o.fontFamily) set.add(o.fontFamily); });
    overrideMap.entry.forEach((o) => { if (o.fontFamily) set.add(o.fontFamily); });

    return Array.from(set);
  }, [fonts, overrideMap]);

  // Smooth scroll from bottom (height) to top (-totalHeightPx)
  const translateY = height - (frame * scrollSpeed) / fps;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: colors.background,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <FontLoader fonts={usedFonts} />
      <div
        style={{
          position: 'absolute',
          width: '100%',
          transform: `translateY(${translateY}px)`,
          textAlign: 'center',
        }}
      >
        <div style={{ height: spacing.topPadding }} />
        {departments.map((dept) => {
          const deptOverride = getOverride(overrideMap, 'department', dept._id || dept.id);

          return (
            <div key={dept.id} style={{ marginBottom: spacing.departmentGap }}>
              {dept.roles.map((role) => {
                const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);

                return (
                  <div key={role.id} style={{ marginBottom: spacing.roleGap }}>
                    {role.title && (
                      <div
                        style={{
                          color: resolveStyle(roleOverride, 'color', colors.roleTitle),
                          fontFamily: getFontFamily(resolveStyle(roleOverride, 'fontFamily', fonts.roleTitle.family)),
                          fontSize: resolveStyle(roleOverride, 'fontSize', fonts.roleTitle.size),
                          fontStyle: resolveStyle(roleOverride, 'fontStyle', fonts.roleTitle.style),
                          height: spacing.lineHeight,
                          lineHeight: `${spacing.lineHeight}px`,
                          marginBottom: spacing.entryGap,
                        }}
                      >
                        {role.title}
                      </div>
                    )}
                    {role.entries.map((entry) => {
                      const entryOverride = getOverride(overrideMap, 'entry', entry._id || entry.id);

                      return (
                        <CreditEntryComp
                          key={entry.id}
                          entry={entry}
                          color={resolveStyle(entryOverride, 'color', colors.entryName)}
                          lineHeight={spacing.lineHeight}
                          entryGap={spacing.entryGap}
                          fontFamily={resolveStyle(entryOverride, 'fontFamily', fonts.entryName.family)}
                          defaultFontSize={fonts.entryName.size}
                          overrideStyle={entryOverride}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          );
        })}
        <div style={{ height: spacing.bottomPadding }} />
      </div>
    </div>
  );
};
