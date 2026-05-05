import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { CreditsRollProps } from './CreditsRoll';
import { DepartmentHeader } from '../components/DepartmentHeader';
import { CreditEntry } from '../components/CreditEntry';
import { FontLoader, getFontFamily } from '../components/FontLoader';
import { buildOverrideMap, getOverride, resolveStyle, fontWeightToNumber } from '@shared/utils/resolveOverride';

export interface MultiColumnProps extends CreditsRollProps {
  columns: 2 | 3;
}

export const MultiColumn: React.FC<MultiColumnProps> = ({
  template,
  totalHeightPx,
  scrollSpeed,
  departments,
  columns = 2,
  departmentOverrides,
  roleOverrides,
  entryOverrides,
}) => {
  const frame = useCurrentFrame();
  const { height, width, fps } = useVideoConfig();

  const { colors, fonts, spacing } = template;

  const overrideMap = React.useMemo(
    () => buildOverrideMap(departmentOverrides, roleOverrides, entryOverrides),
    [departmentOverrides, roleOverrides, entryOverrides]
  );

  // Collect all unique fonts to load
  const usedFonts = React.useMemo(() => {
    const set = new Set<string>();
    set.add(fonts.departmentHeader.family);
    set.add(fonts.roleTitle.family);
    set.add(fonts.entryName.family);
    if (fonts.characterName?.family) set.add(fonts.characterName.family);

    overrideMap.department.forEach((o) => { if (o.fontFamily) set.add(o.fontFamily); });
    overrideMap.role.forEach((o) => { if (o.fontFamily) set.add(o.fontFamily); });
    overrideMap.entry.forEach((o) => { if (o.fontFamily) set.add(o.fontFamily); });

    return Array.from(set);
  }, [fonts, overrideMap]);

  const translateY = height - (frame * scrollSpeed) / fps;
  const colWidth = `${Math.floor(100 / columns)}%`;

  return (
    <div style={{ width: '100%', height: '100%', backgroundColor: colors.background, overflow: 'hidden', position: 'relative' }}>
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
        {departments.map((dept) => (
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
                        fontStyle: resolveStyle(roleOverride, 'fontStyle', fonts.roleTitle.style ?? 'italic'),
                        textDecoration: resolveStyle(roleOverride, 'textDecoration', fonts.roleTitle.decoration ?? 'none'),
                        fontWeight: fontWeightToNumber(resolveStyle(roleOverride, 'fontWeight', fonts.roleTitle.weight)),
                        height: spacing.lineHeight,
                        lineHeight: `${spacing.lineHeight}px`,
                        marginBottom: spacing.entryGap,
                      }}
                    >
                      {role.title}
                    </div>
                  )}
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center' }}>
                    {role.entries.map((entry) => {
                      const entryOverride = getOverride(overrideMap, 'entry', entry._id || entry.id);

                      return (
                        <div key={entry.id} style={{ width: colWidth, boxSizing: 'border-box', padding: '0 8px' }}>
                          <CreditEntry
                            entry={entry}
                            color={resolveStyle(entryOverride, 'color', colors.entryName)}
                            lineHeight={spacing.lineHeight}
                            entryGap={spacing.entryGap}
                            fontFamily={resolveStyle(entryOverride, 'fontFamily', fonts.entryName.family)}
                            fontWeight={fontWeightToNumber(resolveStyle(entryOverride, 'fontWeight', fonts.entryName.weight))}
                            defaultFontSize={fonts.entryName.size}
                            defaultFontStyle={fonts.entryName.style}
                            defaultTextDecoration={fonts.entryName.decoration ?? 'none'}
                            overrideStyle={entryOverride}
                            characterColor={resolveStyle(entryOverride, 'color', colors.characterName || '#cccccc')}
                            characterFontFamily={resolveStyle(entryOverride, 'fontFamily', fonts.characterName?.family || 'Arial')}
                            characterFontSize={fonts.characterName?.size}
                            characterFontStyle={fonts.characterName?.style}
                            characterFontWeight={fonts.characterName?.weight}
                            characterTextDecoration={fonts.characterName?.decoration ?? 'none'}
                            characterPosition={template.layout.characterPosition}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
        <div style={{ height: spacing.bottomPadding }} />
      </div>
    </div>
  );
};
