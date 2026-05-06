import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { CreditEntry as CreditEntryComp } from '../components/CreditEntry';
import { TemplateObject } from '@shared/types/template.types';
import { FontLoader, getFontFamily } from '../components/FontLoader';
import { AnimationAsset, ElementOverride, FreeElement } from '@shared/types/project.types';
import { buildOverrideMap, getOverride, resolveStyle, fontWeightToNumber, buildAnimationMap, getAnimationAsset } from '@shared/utils/resolveOverride';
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

// Frame-accurate animated asset — eliminates CSS stutter at high resolution.
// rotation = (frame * speed) / fps  (as specified for 4K render fidelity)
const RemotionAnimatedAsset: React.FC<{ asset: AnimationAsset; frame: number; fps: number }> = ({
  asset, frame, fps,
}) => {
  const { assetUrl, animationType, speed, iteration } = asset;
  const s = speed || 1;
  const t = frame / fps; // elapsed seconds

  let style: React.CSSProperties = { display: 'block', flexShrink: 0, width: asset.width, height: asset.height };

  if (animationType === 'rotate') {
    const maxSec = iteration !== 'infinite' ? parseFloat(iteration) * (360 / s) : Infinity;
    const effectiveSec = Math.min(t, maxSec);
    const rotation = (effectiveSec * s * fps) / fps; // == effectiveSec * s
    style.transform = `rotate(${rotation}deg)`;
  } else if (animationType === 'pulse') {
    // speed = period of one cycle in seconds
    const period = s;
    const maxCycles = iteration !== 'infinite' ? parseFloat(iteration) : Infinity;
    const completedCycles = t / period;
    if (completedCycles >= maxCycles) {
      style.transform = 'scale(1)';
    } else {
      const progress = (t % period) / period;
      style.transform = `scale(${1 + 0.15 * Math.sin(progress * Math.PI * 2)})`;
    }
  } else if (animationType === 'fade-in') {
    // speed = fade-in duration in seconds
    const maxReps = iteration !== 'infinite' ? parseFloat(iteration) : Infinity;
    const completedReps = Math.floor(t / s);
    if (completedReps >= maxReps) {
      style.opacity = 1;
    } else {
      style.opacity = Math.min(1, (t % s) / s);
    }
  }

  return <img src={assetUrl} alt="" draggable={false} style={style} />;
};

// Wraps children in a flex container placing the asset on the correct side.
// asset.x/y are translate offsets from the inline position (same model as image offsetX/offsetY).
function wrapWithAsset(
  children: React.ReactNode,
  asset: AnimationAsset | undefined,
  frame: number,
  fps: number,
): React.ReactNode {
  if (!asset) return children;
  const vertical = asset.position === 'top' || asset.position === 'bottom';
  const before   = asset.position === 'left' || asset.position === 'top';
  const offsetStyle: React.CSSProperties = (asset.x || asset.y)
    ? { transform: `translate(${asset.x ?? 0}px, ${asset.y ?? 0}px)` }
    : {};
  const assetEl = (
    <div style={offsetStyle}>
      <RemotionAnimatedAsset asset={asset} frame={frame} fps={fps} />
    </div>
  );
  return (
    <div style={{ display: 'flex', flexDirection: vertical ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
      {before  && assetEl}
      {children}
      {!before && assetEl}
    </div>
  );
}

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

  const animationMap = React.useMemo(
    () => buildAnimationMap(departmentOverrides, roleOverrides, entryOverrides),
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
    const deptOverride  = getOverride(overrideMap, 'department', dept._id || dept.id);
    const deptAnimation = getAnimationAsset(animationMap, 'department', dept._id || dept.id);

    if (deptOverride?.isFixed) {
      fixedElements.push(
        <div key={`fixed-dept-${dept._id || dept.id}`} style={fixedAnchorStyle(deptOverride)}>
          {wrapWithAsset(
            <div style={{
              color: resolveStyle(deptOverride, 'color', colors.departmentHeader),
              fontFamily: getFontFamily(resolveStyle(deptOverride, 'fontFamily', fonts.departmentHeader.family)),
              fontSize: resolveStyle(deptOverride, 'fontSize', fonts.departmentHeader.size),
            }}>
              {dept.name}
            </div>,
            deptAnimation, frame, fps,
          )}
        </div>
      );
    }

    dept.roles.forEach((role) => {
      const roleOverride  = getOverride(overrideMap, 'role', role._id || role.id);
      const roleAnimation = getAnimationAsset(animationMap, 'role', role._id || role.id);

      if (roleOverride?.isFixed) {
        fixedElements.push(
          <div key={`fixed-role-${role._id || role.id}`} style={fixedAnchorStyle(roleOverride)}>
            {wrapWithAsset(
              <div style={{
                color: resolveStyle(roleOverride, 'color', colors.roleTitle),
                fontFamily: getFontFamily(resolveStyle(roleOverride, 'fontFamily', fonts.roleTitle.family)),
                fontSize: resolveStyle(roleOverride, 'fontSize', fonts.roleTitle.size),
              }}>
                {role.title}
              </div>,
              roleAnimation, frame, fps,
            )}
          </div>
        );
      }

      role.entries.forEach((entry) => {
        const entryOverride  = getOverride(overrideMap, 'entry', entry._id || entry.id);
        const entryAnimation = getAnimationAsset(animationMap, 'entry', entry._id || entry.id);

        if (!entryOverride?.isFixed) return;
        const roleCols    = roleOverride?.columns || defaultColumns;
        const roleCharPos = roleOverride?.characterPosition || layout.characterPosition;

        fixedElements.push(
          <div key={`fixed-entry-${entry._id || entry.id}`} style={fixedAnchorStyle(entryOverride)}>
            {wrapWithAsset(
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
              />,
              entryAnimation, frame, fps,
            )}
          </div>
        );
      });
    });
  });

  // Fixed free elements — pinned to canvas frame, don't scroll
  freeElements?.filter(el => el.fixed).forEach((el) => {
    const elStyle: React.CSSProperties = { position: 'absolute', left: el.x, top: el.y, width: el.width, height: el.height };
    if (el.type === 'animation') {
      const asset: AnimationAsset = { assetUrl: el.url, animationType: el.animationType ?? 'rotate', speed: el.speed ?? 45, iteration: el.iteration ?? 'infinite', position: 'left', x: 0, y: 0 };
      fixedElements.push(<div key={`fixed-free-${el.id}`} style={elStyle}><RemotionAnimatedAsset asset={asset} frame={frame} fps={fps} /></div>);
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
          const deptOverride  = getOverride(overrideMap, 'department', dept._id || dept.id);
          const deptAnimation = getAnimationAsset(animationMap, 'department', dept._id || dept.id);
          if (deptOverride?.isFixed) return null;

          return (
            <div key={dept._id || dept.id} style={offsetTransform(deptOverride)}>
              <div style={{ height: spacing.departmentGap }} />
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', width: '100%', gap: 0 }}>
                {dept.roles.map((role) => {
                  const roleOverride  = getOverride(overrideMap, 'role', role._id || role.id);
                  const roleAnimation = getAnimationAsset(animationMap, 'role', role._id || role.id);
                  if (roleOverride?.isFixed) return null;
                  const isInline    = role.layoutType === 'inline';
                  const roleCols    = roleOverride?.columns || defaultColumns;
                  const roleCharPos = roleOverride?.characterPosition || layout.characterPosition;

                  return (
                    <div key={role._id || role.id} style={{
                      marginBottom: spacing.roleGap,
                      flex: isInline ? '1 1 0' : '1 1 100%',
                      padding: isInline ? '0 20px' : 0,
                      ...offsetTransform(roleOverride),
                    }}>
                      {role.title && wrapWithAsset(
                        <div style={{
                          color: resolveStyle(roleOverride, 'color', colors.roleTitle),
                          fontFamily: getFontFamily(resolveStyle(roleOverride, 'fontFamily', fonts.roleTitle.family)),
                          fontSize: resolveStyle(roleOverride, 'fontSize', fonts.roleTitle.size),
                          fontStyle: resolveStyle(roleOverride, 'fontStyle', fonts.roleTitle.style ?? 'normal'),
                          textDecoration: resolveStyle(roleOverride, 'textDecoration', fonts.roleTitle.decoration ?? 'none'),
                          fontWeight: fontWeightToNumber(resolveStyle(roleOverride, 'fontWeight', fonts.roleTitle.weight)) ?? undefined,
                          height: spacing.lineHeight,
                          lineHeight: `${spacing.lineHeight}px`,
                          marginBottom: spacing.entryGap,
                        }}>
                          {role.title}
                        </div>,
                        roleAnimation, frame, fps,
                      )}

                      <div style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'center',
                        maxWidth: roleCols > 1 ? '85%' : '100%',
                        margin: '0 auto',
                      }}>
                        {role.entries.map((entry, idx) => {
                          const entryOverride  = getOverride(overrideMap, 'entry', entry._id || entry.id);
                          const entryAnimation = getAnimationAsset(animationMap, 'entry', entry._id || entry.id);
                          if (entryOverride?.isFixed) return null;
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
                                  fontWeight={fontWeightToNumber(resolveStyle(entryOverride, 'fontWeight', fonts.entryName.weight)) ?? undefined}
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
                                  wrapperStyle={{
                                    width: '100%',
                                    margin: '20px 0',
                                    marginBottom: 0,
                                    ...offsetTransform(entryOverride),
                                  }}
                                />
                                {isLastInRow && <div style={{ width: '100%', height: spacing.entryGap }} />}
                              </React.Fragment>
                            );
                          }

                          return (
                            <React.Fragment key={idx}>
                              {wrapWithAsset(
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
                                    marginBottom: 0,
                                    ...offsetTransform(entryOverride),
                                  }}
                                />,
                                entryAnimation, frame, fps,
                              )}
                              {isLastInRow && <div style={{ width: '100%', height: spacing.entryGap }} />}
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              {deptAnimation && !deptOverride?.isFixed && (
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
                  <RemotionAnimatedAsset asset={deptAnimation} frame={frame} fps={fps} />
                </div>
              )}
            </div>
          );
        })}
        <div style={{ height: spacing.bottomPadding }} />

        {/* Relative free elements — scroll with credits */}
        {freeElements?.filter(el => !el.fixed).map((el) => {
          const elStyle: React.CSSProperties = { position: 'absolute', left: el.x, top: el.y, width: el.width, height: el.height };
          if (el.type === 'animation') {
            const asset: AnimationAsset = { assetUrl: el.url, animationType: el.animationType ?? 'rotate', speed: el.speed ?? 45, iteration: el.iteration ?? 'infinite', position: 'left', x: 0, y: 0 };
            return <div key={el.id} style={elStyle}><RemotionAnimatedAsset asset={asset} frame={frame} fps={fps} /></div>;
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
