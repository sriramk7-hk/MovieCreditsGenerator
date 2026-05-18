import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Department, isTextBlock } from '@shared/types/credit.types';
import { CreditEntry as CreditEntryComp } from '../components/CreditEntry';
import { TemplateObject } from '@shared/types/template.types';
import { FontLoader, getFontFamily } from '../components/FontLoader';
import { ElementOverride } from '@shared/types/project.types';
import { buildOverrideMap, getOverride, resolveStyle, fontWeightToNumber } from '@shared/utils/resolveOverride';
import { offsetTransform, fixedAnchorStyle } from '@shared/utils/positionUtils';
import { buildTextEffectStyle } from '@shared/utils/textEffects';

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

  const usedFonts = React.useMemo(() => {
    const set = new Set<string>();
    set.add(fonts.departmentHeader.fontFamily || "");
    set.add(fonts.roleTitle.fontFamily || "");
    set.add(fonts.entryName.fontFamily || "");
    if (fonts.characterName?.fontFamily) set.add(fonts.characterName.fontFamily || "");
    overrideMap.department.forEach((o) => { if (o.fontFamily) set.add(o.fontFamily); });
    overrideMap.role.forEach((o) => { if (o.fontFamily) set.add(o.fontFamily); });
    overrideMap.entry.forEach((o) => { if (o.fontFamily) set.add(o.fontFamily); });
    // Collect fonts from inline text blocks (stored on the data, not in overrideMap)
    departments.forEach(dept =>
      dept.roles.forEach(item => {
        if (isTextBlock(item) && item.styleOverride?.fontFamily) set.add(item.styleOverride.fontFamily!);
      })
    );
    return Array.from(set);
  }, [fonts, overrideMap, departments]);

  const translateY = height - (frame * scrollSpeed) / fps;
  const defaultColumns = columns || layout.columns || 1;

  const fixedElements: React.ReactNode[] = [];

  departments.forEach((dept) => {
    const deptOverride = getOverride(overrideMap, 'department', dept._id || dept.id);

    if (deptOverride?.isFixed) {
      fixedElements.push(
        <div key={`fixed-dept-${dept._id || dept.id}`} style={fixedAnchorStyle(deptOverride)}>
          <div style={{
            
            ...buildTextEffectStyle({ ...fonts.departmentHeader, ...deptOverride }, {
              projectTextColor: colors.departmentHeader
            })
          }}>
            {dept.name}
          </div>
        </div>
      );
    }

    dept.roles.forEach((item) => {
      if (isTextBlock(item)) return; // text blocks have no fixed-element overrides
      const role = item;
      const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);

      if (roleOverride?.isFixed) {
        fixedElements.push(
          <div key={`fixed-role-${role._id || role.id}`} style={fixedAnchorStyle(roleOverride)}>
            <div style={{

              ...buildTextEffectStyle({ ...fonts.roleTitle, ...roleOverride }, {
                projectTextColor: colors.roleTitle
              })
            }}>
              {role.title}
            </div>
          </div>
        );
      }

      role.entries.forEach((entry) => {
        if (isTextBlock(entry as any)) return;
        const entryOverride = getOverride(overrideMap, 'entry', entry._id || entry.id);

        if (!entryOverride?.isFixed) return;
        const roleCols    = roleOverride?.columns || defaultColumns;
        const roleCharPos = roleOverride?.characterPosition || layout.characterPosition;

        fixedElements.push(
          <div key={`fixed-entry-${entry._id || entry.id}`} style={fixedAnchorStyle(entryOverride)}>
            <CreditEntryComp
              entry={entry}
              color={colors}
              lineHeight={spacing.lineHeight}
              entryGap={spacing.entryGap}
              overrideStyle={entryOverride}
              templateFonts={fonts}
              characterPosition={roleCharPos}
              imageStyle={imageStyle}
              wrapperStyle={{ width: roleCols > 1 ? `calc(${100 / roleCols}% - ${spacing.entryGap}px)` : '100%' }}
            />
          </div>
        );
      });
    });
  });

  return (
    <div style={{ width: '100%', height: '100%', overflow: 'hidden', position: 'relative' }}>
      <FontLoader fonts={usedFonts} />

      {/* Scrolling layer */}
      <div style={{ position: 'absolute', width: '100%', transform: `translateY(${translateY}px)`, textAlign: 'center' }}>
        <div style={{ height: spacing.topPadding }} />
        {departments.map((dept) => {
          const deptOverride = getOverride(overrideMap, 'department', dept._id || dept.id);
          if (deptOverride?.isFixed) return null;

          return (
            <div key={dept._id || dept.id} style={{ position: 'relative', ...offsetTransform(deptOverride) }}>
              <div style={{ height: spacing.departmentGap }} />
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', width: '100%', gap: 0 }}>
                {dept.roles.map((item) => {
                  // ── Text Block ─────────────────────────────────────────────
                  if (isTextBlock(item)) {
                    return (
                      <div key={item._id || item.id} style={{
                        flex: '1 1 100%',
                        padding: '12px 0',
                        ...buildTextEffectStyle({ ...fonts.entryName, ...item.styleOverride ?? {} }, { projectTextColor: colors.entryName }),
                      }}>
                        {item.textContent}
                      </div>
                    );
                  }

                  // ── Regular Role ───────────────────────────────────────────
                  const role = item;
                  const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);
                  if (roleOverride?.isFixed) return null;
                  const isInline    = role.layoutType === 'inline';
                  const roleCols    = roleOverride?.columns || defaultColumns;
                  const roleCharPos = roleOverride?.characterPosition || layout.characterPosition;

                  const titlePos = roleOverride?.roleTitlePosition ?? layout.roleTitlePosition ?? 'top';
                  const titleColWidth = 50;
                  const colGap = spacing.titleEntryGap ?? spacing.entryGap;

                  // Shared: base title text styles (decoration/font — no layout-specific sizing)
                  const baseTitleStyle: React.CSSProperties = {
                    ...buildTextEffectStyle({ ...fonts.roleTitle, ...roleOverride }, {
                      projectTextColor: colors.roleTitle
                    }),
                  };

                  // Shared: render all entry rows for this role
                  const realEntries = role.entries.filter((e: any) => !isTextBlock(e));
                  const renderEntries = () => role.entries.map((entry, idx) => {
                    if (isTextBlock(entry as any)) {
                      const blk = entry as any;
                      return (
                        <div key={idx} style={{ flex: '1 1 100%', padding: '12px 0', ...buildTextEffectStyle({ ...fonts.entryName, ...blk.styleOverride ?? {} }, { projectTextColor: colors.entryName }) }}>
                          {blk.textContent}
                        </div>
                      );
                    }
                    const entryOverride = getOverride(overrideMap, 'entry', entry._id || entry.id);
                    if (entryOverride?.isFixed) return null;
                    const realIdx = realEntries.indexOf(entry as any);
                    const isLastInRow = (realIdx + 1) % roleCols === 0 || (realIdx + 1) === realEntries.length;
                    const isTitleLeft = titlePos === 'left'

                    if (entry.type === 'image' && entry.imageUrl) {
                      return (
                        <React.Fragment key={idx}>
                          <CreditEntryComp
                            entry={entry}
                            color={colors}
                            lineHeight={spacing.lineHeight}
                            entryGap={spacing.entryGap}
                            templateFonts={fonts}
                            overrideStyle={entryOverride}
                            characterPosition={roleCharPos}
                            imageStyle={imageStyle}
                            wrapperStyle={{ width: '100%', margin: '20px 0', marginBottom: 0, ...offsetTransform(entryOverride) }}
                          />
                          {isLastInRow && <div style={{ width: '100%', height: spacing.entryGap }} />}
                        </React.Fragment>
                      );
                    }

                    return (
                      <React.Fragment key={idx}>
                        <CreditEntryComp
                          entry={entry}
                          color={colors}
                          lineHeight={spacing.lineHeight}
                          entryGap={spacing.entryGap}
                          overrideStyle={entryOverride}
                          templateFonts={fonts}
                          characterPosition={roleCharPos}
                          imageStyle={imageStyle}
                          isTitleLeft={isTitleLeft}
                          wrapperStyle={{
                            width: roleCols > 1 ? `calc(${100 / roleCols}% - ${spacing.entryGap}px)` : '100%',
                            marginRight: roleCols > 1 && !isLastInRow ? spacing.entryGap : 0,
                            marginBottom: 0,
                            ...offsetTransform(entryOverride),
                          }}
                        />
                        {isLastInRow && <div style={{ width: '100%', height: spacing.entryGap }} />}
                      </React.Fragment>
                    );
                  });

                  const roleBlockStyle: React.CSSProperties = {
                    marginBottom: spacing.roleGap,
                    flex: isInline ? '1 1 0' : '1 1 100%',
                    padding: isInline ? '0 20px' : 0,
                    ...offsetTransform(roleOverride),
                  };

                  // ── LEFT LAYOUT ──────────────────────────────────────────────────────
                  if (titlePos === 'left') {
                    return (
                      <div key={role._id || role.id} style={roleBlockStyle}>
                        <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', width: '100%', textAlign: 'left' }}>
                          {role.title && (
                            <div style={{ width: `${titleColWidth}%`, flexShrink: 0, paddingRight: colGap, boxSizing: 'border-box' }}>
                              <div style={{ ...baseTitleStyle, textAlign: 'right' }}>{role.title}</div>
                            </div>
                          )}
                          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-start', alignContent: 'flex-start', textAlign: 'left' }}>
                            {renderEntries()}
                          </div>
                        </div>
                      </div>
                    );
                  }

                  // ── TOP LAYOUT ───────────────────────────────────────────────────────
                  return (
                    <div key={role._id || role.id} style={roleBlockStyle}>
                      {role.title && (
                        <div style={{ ...baseTitleStyle, height: spacing.lineHeight, lineHeight: `${spacing.lineHeight}px`, marginBottom: colGap }}>
                          {role.title}
                        </div>
                      )}
                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', maxWidth: roleCols > 1 ? '85%' : '100%', margin: '0 auto' }}>
                        {renderEntries()}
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

      {fixedElements.length > 0 && (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {fixedElements}
        </div>
      )}
    </div>
  );
};
