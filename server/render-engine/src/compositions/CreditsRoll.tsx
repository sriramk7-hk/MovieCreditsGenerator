import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { CreditEntry as CreditEntryComp } from '../components/CreditEntry';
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
  columns?: number;       // global default column count (per-role overrides take precedence)
  departmentOverrides?: ElementOverride[];
  roleOverrides?: ElementOverride[];
  entryOverrides?: ElementOverride[];
}

export const CreditsRoll: React.FC<CreditsRollProps> = ({
  template,
  scrollSpeed,
  departments,
  columns,
  departmentOverrides,
  roleOverrides,
  entryOverrides,
}) => {
  const frame = useCurrentFrame();
  const { height, fps } = useVideoConfig();

  const { colors, fonts, spacing, layout, imageStyle } = template;

  const overrideMap = React.useMemo(
    () => buildOverrideMap(departmentOverrides, roleOverrides, entryOverrides),
    [departmentOverrides, roleOverrides, entryOverrides]
  );

  console.log(overrideMap.role)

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
  const defaultColumns = columns || layout.columns || 1;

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
          return (
            <div key={dept._id || dept.id}>
              <div style={{ height: spacing.departmentGap }} />
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', width: '100%', gap: 0 }}>
                {dept.roles.map((role) => {
                  const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);
                  console.log(role._id, roleOverride)
                  const isInline = role.layoutType === 'inline';
                  const roleCols = roleOverride?.columns || defaultColumns;
                  const roleCharPos = roleOverride?.characterPosition || layout.characterPosition;

                  return (
                    <div key={role._id || role.id} style={{
                      marginBottom: spacing.roleGap,
                      flex: isInline ? '1 1 0' : '1 1 100%',
                      padding: isInline ? '0 20px' : 0
                    }}>
                      {role.title && (
                        <div
                          style={{
                            color: resolveStyle(roleOverride, 'color', colors.roleTitle),
                            fontFamily: getFontFamily(resolveStyle(roleOverride, 'fontFamily', fonts.roleTitle.family)),
                            fontSize: resolveStyle(roleOverride, 'fontSize', fonts.roleTitle.size),
                            fontStyle: resolveStyle(roleOverride, 'fontStyle', fonts.roleTitle.style ?? 'normal'),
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
                      {/* Entries Grid — per-role column count, matching front-end ScrollPreview */}
                      <div style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'center',
                        maxWidth: roleCols > 1 ? '85%' : '100%',
                        margin: '0 auto'
                      }}>
                        {role.entries.map((entry, idx) => {
                          const entryOverride = getOverride(overrideMap, 'entry', entry._id || entry.id);
                          const isLastInRow = (idx + 1) % roleCols === 0 || (idx + 1) === role.entries.length;

                          if (entry.type === 'image' && entry.imageUrl) {
                            return (
                              <React.Fragment key={idx}>
                                <CreditEntryComp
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
                                  characterFontSize={fonts.characterName?.size}
                                  characterFontStyle={fonts.characterName?.style}
                                  characterFontWeight={fonts.characterName?.weight}
                                  characterTextDecoration={fonts.characterName?.decoration ?? 'none'}
                                  characterPosition={roleCharPos}
                                  imageStyle={imageStyle}
                                  wrapperStyle={{ width: '100%', margin: '20px 0', marginBottom: 0 }}
                                />
                                {isLastInRow && <div style={{ width: '100%', height: spacing.entryGap }} />}
                              </React.Fragment>
                            );
                          }

                          return (
                            <React.Fragment key={idx}>
                              <CreditEntryComp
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
                                characterPosition={roleCharPos}
                                imageStyle={imageStyle}
                                wrapperStyle={{
                                  width: roleCols > 1 ? `calc(${100 / roleCols}% - ${spacing.entryGap}px)` : '100%',
                                  marginRight: roleCols > 1 && !isLastInRow ? spacing.entryGap : 0,
                                  marginBottom: 0
                                }}
                              />
                              {isLastInRow && <div style={{ width: '100%', height: spacing.entryGap }} />}
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        <div style={{ height: spacing.bottomPadding }} />
      </div>
    </div>
  );
};
