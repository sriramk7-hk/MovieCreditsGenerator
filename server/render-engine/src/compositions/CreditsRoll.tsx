import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { CreditEntry as CreditEntryComp } from '../components/CreditEntry';
import { TemplateObject } from '@shared/types/template.types';
import { FontLoader, getFontFamily } from '../components/FontLoader';
import { FreeElement, ElementOverride } from '@shared/types/project.types';
import { buildOverrideMap, getOverride, resolveStyle, fontWeightToNumber } from '@shared/utils/resolveOverride';
import { offsetTransform, fixedAnchorStyle } from '@shared/utils/positionUtils';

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
  freeElements?: FreeElement[];
}

// Frame-accurate animated asset for FreeElements
const RemotionFreeAnimation: React.FC<{ el: FreeElement; frame: number; fps: number }> = ({
  el, frame, fps,
}) => {
  const animationType = el.animationType ?? 'none';
  const s = el.speed || 1;
  const t = frame / fps;
  const iteration = el.iteration ?? 'infinite';

  let style: React.CSSProperties = { display: 'block', width: el.width, height: el.height };

  if (animationType === 'rotate') {
    const maxSec = iteration !== 'infinite' ? parseFloat(iteration) * (360 / s) : Infinity;
    const rotation = (Math.min(t, maxSec) * s * fps) / fps;
    style.transform = `rotate(${rotation}deg)`;
  } else if (animationType === 'pulse') {
    const maxCycles = iteration !== 'infinite' ? parseFloat(iteration) : Infinity;
    const completedCycles = t / s;
    if (completedCycles >= maxCycles) {
      style.transform = 'scale(1)';
    } else {
      const progress = (t % s) / s;
      style.transform = `scale(${1 + 0.15 * Math.sin(progress * Math.PI * 2)})`;
    }
  } else if (animationType === 'fade-in') {
    const maxReps = iteration !== 'infinite' ? parseFloat(iteration) : Infinity;
    const completedReps = Math.floor(t / s);
    style.opacity = completedReps >= maxReps ? 1 : Math.min(1, (t % s) / s);
  }

  return <img src={el.url} alt="" draggable={false} style={style} />;
};

export const CreditsRoll: React.FC<CreditsRollProps> = ({
  template,
  scrollSpeed,
  departments,
  columns,
  departmentOverrides,
  roleOverrides,
  entryOverrides,
  freeElements,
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

  const fixedElements: React.ReactNode[] = [];

  departments.forEach((dept) => {
    const deptOverride = getOverride(overrideMap, 'department', dept._id || dept.id);

    if (deptOverride?.isFixed) {
      fixedElements.push(
        <div key={`fixed-dept-${dept._id || dept.id}`} style={fixedAnchorStyle(deptOverride)}>
          <div style={{
            color: resolveStyle(deptOverride, 'color', colors.departmentHeader),
            fontFamily: getFontFamily(resolveStyle(deptOverride, 'fontFamily', fonts.departmentHeader.family)),
            fontSize: resolveStyle(deptOverride, 'fontSize', fonts.departmentHeader.size),
            fontWeight: fontWeightToNumber(resolveStyle(deptOverride, 'fontWeight', fonts.departmentHeader.weight)) ?? undefined,
            fontStyle: resolveStyle(deptOverride, 'fontStyle', fonts.departmentHeader.style ?? 'normal'),
            textDecoration: resolveStyle(deptOverride, 'textDecoration', fonts.departmentHeader.decoration ?? 'none'),
            textDecorationStyle: (deptOverride?.textDecorationStyle ?? fonts.departmentHeader.decorationStyle) as React.CSSProperties['textDecorationStyle'],
            textDecorationColor: deptOverride?.textDecorationColor ?? fonts.departmentHeader.decorationColor,
            textDecorationThickness: deptOverride?.textDecorationThickness ?? fonts.departmentHeader.decorationThickness,
            textUnderlineOffset: deptOverride?.underlineOffset ?? fonts.departmentHeader.decorationOffset,
          }}>
            {dept.name}
          </div>
        </div>
      );
    }

    dept.roles.forEach((role) => {
      const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);

      if (roleOverride?.isFixed) {
        fixedElements.push(
          <div key={`fixed-role-${role._id || role.id}`} style={fixedAnchorStyle(roleOverride)}>
            <div style={{
              color: resolveStyle(roleOverride, 'color', colors.roleTitle),
              fontFamily: getFontFamily(resolveStyle(roleOverride, 'fontFamily', fonts.roleTitle.family)),
              fontSize: resolveStyle(roleOverride, 'fontSize', fonts.roleTitle.size),
              fontWeight: fontWeightToNumber(resolveStyle(roleOverride, 'fontWeight', fonts.roleTitle.weight)) ?? undefined,
              fontStyle: resolveStyle(roleOverride, 'fontStyle', fonts.roleTitle.style ?? 'normal'),
              textDecoration: resolveStyle(roleOverride, 'textDecoration', fonts.roleTitle.decoration ?? 'none'),
              textDecorationStyle: (roleOverride?.textDecorationStyle ?? fonts.roleTitle.decorationStyle) as React.CSSProperties['textDecorationStyle'],
              textDecorationColor: roleOverride?.textDecorationColor ?? fonts.roleTitle.decorationColor,
              textDecorationThickness: roleOverride?.textDecorationThickness ?? fonts.roleTitle.decorationThickness,
              textUnderlineOffset: roleOverride?.underlineOffset ?? fonts.roleTitle.decorationOffset,
            }}>
              {role.title}
            </div>
          </div>
        );
      }

      role.entries.forEach((entry) => {
        const entryOverride = getOverride(overrideMap, 'entry', entry._id || entry.id);

        if (!entryOverride?.isFixed) return;
        const roleCols    = roleOverride?.columns || defaultColumns;
        const roleCharPos = roleOverride?.characterPosition || layout.characterPosition;

        fixedElements.push(
          <div key={`fixed-entry-${entry._id || entry.id}`} style={fixedAnchorStyle(entryOverride)}>
            <CreditEntryComp
              entry={entry}
              color={resolveStyle(entryOverride, 'color', colors.entryName)}
              lineHeight={spacing.lineHeight}
              entryGap={spacing.entryGap}
              fontFamily={resolveStyle(entryOverride, 'fontFamily', fonts.entryName.family)}
              fontWeight={fontWeightToNumber(resolveStyle(entryOverride, 'fontWeight', fonts.entryName.weight)) ?? undefined}
              defaultFontSize={fonts.entryName.size}
              defaultFontStyle={fonts.entryName.style}
              defaultTextDecoration={fonts.entryName.decoration ?? 'none'}
              defaultDecorationStyle={fonts.entryName.decorationStyle}
              defaultDecorationColor={fonts.entryName.decorationColor}
              defaultDecorationThickness={fonts.entryName.decorationThickness}
              defaultDecorationOffset={fonts.entryName.decorationOffset}
              overrideStyle={entryOverride}
              characterColor={resolveStyle(entryOverride, 'color', colors.characterName || '#cccccc')}
              characterFontFamily={resolveStyle(entryOverride, 'fontFamily', fonts.characterName?.family || 'Arial')}
              characterFontSize={fonts.characterName?.size}
              characterFontStyle={fonts.characterName?.style}
              characterFontWeight={fonts.characterName?.weight}
              characterTextDecoration={fonts.characterName?.decoration ?? 'none'}
              characterPosition={roleCharPos}
              imageStyle={imageStyle}
              wrapperStyle={{ width: roleCols > 1 ? `calc(${100 / roleCols}% - ${spacing.entryGap}px)` : '100%' }}
            />
          </div>
        );
      });
    });
  });

  // Fixed free elements — pinned to canvas frame, don't scroll
  freeElements?.filter(el => el.fixed).forEach((el) => {
    const elStyle: React.CSSProperties = { position: 'absolute', left: el.x, top: el.y, width: el.width, height: el.height };
    if (el.type === 'animation') {
      fixedElements.push(<div key={`fixed-free-${el.id}`} style={elStyle}><RemotionFreeAnimation el={el} frame={frame} fps={fps} /></div>);
    } else {
      fixedElements.push(<div key={`fixed-free-${el.id}`} style={elStyle}><img src={el.url} alt="" draggable={false} style={{ display: 'block', width: el.width, height: el.height, objectFit: 'contain' }} /></div>);
    }
  });

  return (
    <div style={{ width: '100%', height: '100%', backgroundColor: colors.background, overflow: 'hidden', position: 'relative' }}>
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
                {dept.roles.map((role) => {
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
                    color: resolveStyle(roleOverride, 'color', colors.roleTitle),
                    fontFamily: getFontFamily(resolveStyle(roleOverride, 'fontFamily', fonts.roleTitle.family)),
                    fontSize: resolveStyle(roleOverride, 'fontSize', fonts.roleTitle.size),
                    fontStyle: resolveStyle(roleOverride, 'fontStyle', fonts.roleTitle.style ?? 'normal'),
                    textDecoration: resolveStyle(roleOverride, 'textDecoration', fonts.roleTitle.decoration ?? 'none'),
                    textDecorationStyle: (roleOverride?.textDecorationStyle ?? fonts.roleTitle.decorationStyle) as React.CSSProperties['textDecorationStyle'],
                    textDecorationColor: roleOverride?.textDecorationColor ?? fonts.roleTitle.decorationColor,
                    textDecorationThickness: roleOverride?.textDecorationThickness ?? fonts.roleTitle.decorationThickness,
                    textUnderlineOffset: roleOverride?.underlineOffset ?? fonts.roleTitle.decorationOffset,
                    fontWeight: fontWeightToNumber(resolveStyle(roleOverride, 'fontWeight', fonts.roleTitle.weight)) ?? undefined,
                  };

                  // Shared: render all entry rows for this role
                  const renderEntries = () => role.entries.map((entry, idx) => {
                    const entryOverride = getOverride(overrideMap, 'entry', entry._id || entry.id);
                    if (entryOverride?.isFixed) return null;
                    const isLastInRow = (idx + 1) % roleCols === 0 || (idx + 1) === role.entries.length;
                    const isTitleLeft = titlePos === 'left'

                    if (entry.type === 'image' && entry.imageUrl) {
                      return (
                        <React.Fragment key={idx}>
                          <CreditEntryComp
                            entry={entry}
                            color={resolveStyle(entryOverride, 'color', colors.entryName)}
                            lineHeight={spacing.lineHeight}
                            entryGap={spacing.entryGap}
                            fontFamily={resolveStyle(entryOverride, 'fontFamily', fonts.entryName.family)}
                            fontWeight={fontWeightToNumber(resolveStyle(entryOverride, 'fontWeight', fonts.entryName.weight)) ?? undefined}
                            defaultFontSize={fonts.entryName.size}
                            defaultFontStyle={fonts.entryName.style}
                            defaultTextDecoration={fonts.entryName.decoration ?? 'none'}
                            defaultDecorationStyle={fonts.entryName.decorationStyle}
                            defaultDecorationColor={fonts.entryName.decorationColor}
                            defaultDecorationThickness={fonts.entryName.decorationThickness}
                            defaultDecorationOffset={fonts.entryName.decorationOffset}
                            overrideStyle={entryOverride}
                            characterFontSize={fonts.characterName?.size}
                            characterFontStyle={fonts.characterName?.style}
                            characterFontWeight={fonts.characterName?.weight}
                            characterTextDecoration={fonts.characterName?.decoration ?? 'none'}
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
                          color={resolveStyle(entryOverride, 'color', colors.entryName)}
                          lineHeight={spacing.lineHeight}
                          entryGap={spacing.entryGap}
                          fontFamily={resolveStyle(entryOverride, 'fontFamily', fonts.entryName.family)}
                          fontWeight={fontWeightToNumber(resolveStyle(entryOverride, 'fontWeight', fonts.entryName.weight)) ?? undefined}
                          defaultFontSize={fonts.entryName.size}
                          defaultFontStyle={fonts.entryName.style}
                          defaultTextDecoration={fonts.entryName.decoration ?? 'none'}
                          defaultDecorationStyle={fonts.entryName.decorationStyle}
                          defaultDecorationColor={fonts.entryName.decorationColor}
                          defaultDecorationThickness={fonts.entryName.decorationThickness}
                          defaultDecorationOffset={fonts.entryName.decorationOffset}
                          overrideStyle={entryOverride}
                          characterColor={resolveStyle(entryOverride, 'color', colors.characterName || '#cccccc')}
                          characterFontFamily={resolveStyle(entryOverride, 'fontFamily', fonts.characterName?.family || 'Arial')}
                          characterFontSize={fonts.characterName?.size}
                          characterFontStyle={fonts.characterName?.style}
                          characterFontWeight={fonts.characterName?.weight}
                          characterTextDecoration={fonts.characterName?.decoration ?? 'none'}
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

        {/* Relative free elements — scroll with credits */}
        {freeElements?.filter(el => !el.fixed).map((el) => {
          const elStyle: React.CSSProperties = { position: 'absolute', left: el.x, top: el.y, width: el.width, height: el.height };
          if (el.type === 'animation') {
            return <div key={el.id} style={elStyle}><RemotionFreeAnimation el={el} frame={frame} fps={fps} /></div>;
          }
          return <div key={el.id} style={elStyle}><img src={el.url} alt="" draggable={false} style={{ display: 'block', width: el.width, height: el.height, objectFit: 'contain' }} /></div>;
        })}
      </div>

      {fixedElements.length > 0 && (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {fixedElements}
        </div>
      )}
    </div>
  );
};
