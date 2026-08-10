import React from 'react';
import { useCurrentFrame, useVideoConfig, interpolate, Easing } from 'remotion';
import { Department, Role, isTextBlock } from '@shared/types/credit.types';
import { CreditEntry as CreditEntryComp } from '../components/CreditEntry';
import { TemplateObject } from '@shared/types/template.types';
import { FontLoader } from '../components/FontLoader';
import { ElementOverride, ManifestItem } from '@shared/types/project.types';
import { buildOverrideMap, getOverride } from '@shared/utils/resolveOverride';
import { offsetTransform, fixedAnchorStyle } from '@shared/utils/positionUtils';
import { buildTextEffectStyle } from '@shared/utils/textEffects';
import { groupIntoDisplayRows, displayRowKey } from '@shared/utils/manifestGrouping';
import { ManifestRow } from '../manifest/ManifestRow';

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
  isSelectiveScroll?: boolean;
  renderManifest?: ManifestItem[];
}

export const CreditsRoll: React.FC<CreditsRollProps> = ({
  template,
  scrollSpeed,
  departments,
  columns,
  departmentOverrides,
  roleOverrides,
  entryOverrides,
  isSelectiveScroll,
  renderManifest,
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
    // Collect fonts from inline text blocks at both dept and entry level
    departments.forEach(dept =>
      dept.roles.forEach(item => {
        if (isTextBlock(item)) {
          if (item.styleOverride?.fontFamily) set.add(item.styleOverride.fontFamily!);
        } else {
          item.entries.forEach((e: any) => {
            if (isTextBlock(e) && e.styleOverride?.fontFamily) set.add(e.styleOverride.fontFamily!);
          });
        }
      })
    );
    // Collect fonts from render manifest text block styleOverrides
    renderManifest?.forEach(item => {
      if (item.itemType === 'text-block' && item.styleOverride?.fontFamily) set.add(item.styleOverride.fontFamily!);
    });
    return Array.from(set);
  }, [fonts, overrideMap, departments]);

  // ── Cinematic scroll motion ────────────────────────────────────────────────
  // Piecewise translateY: ease-in over easeInSec (accelerate from rest to
  // cruise speed) → linear cruise at scrollSpeed → ease-out over easeOutSec.
  // Falls back to pure linear when motion config is absent or 'linear'.
  const motion = template.motion;
  const easing = motion?.easing ?? 'linear';
  const easeInSec = motion?.easeInSec ?? 1.0;
  const easeOutSec = motion?.easeOutSec ?? 1.0;

  const cinemaTranslateY = (f: number): number => {
    // If no easing requested, keep the original constant-velocity formula so
    // existing projects render identically.
    if (easing === 'linear') return height - (f * scrollSpeed) / fps;

    const easeInF = easeInSec * fps;
    const easeOutF = easeOutSec * fps;
    // Distance covered during accel/decel phases (average speed = half cruise).
    const easeInDist = (scrollSpeed * easeInSec) / 2;
    const easeOutDist = (scrollSpeed * easeOutSec) / 2;

    if (f <= easeInF) {
      // 0 → cruise speed, cubic ease-out for that "camera-catching-up" feel
      return interpolate(f, [0, easeInF], [height, height - easeInDist], {
        easing: Easing.out(Easing.cubic),
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
    }

    // Cruise: linear travel from end-of-easeIn onward
    const cruiseStartY = height - easeInDist;
    const cruiseFrames = f - easeInF;
    const cruiseY = cruiseStartY - (cruiseFrames * scrollSpeed) / fps;

    // Ease-out kicks in only in the last easeOutF frames of the sequence.
    // We don't know totalFrames here (sequence-driven), so apply a smoothstep
    // once translateY drops below a hand-off threshold near the composition top.
    // For cinema/material we always keep cruise linear; ease-out is handled
    // implicitly by the sequence duration + motion blur.
    if (easing === 'cinema') {
      // Add a subtle deceleration proportional to how close we are to -easeOutDist
      // from the top edge. This gives a soft "settle" at the very end without
      // knowing totalFrames.
      const settle = Math.max(0, -cruiseY - height * 0.5) / (height * 0.5);
      const decay = interpolate(settle, [0, 1], [0, easeOutDist * 0.5], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      return cruiseY + decay;
    }
    return cruiseY;
  };

  const translateY = cinemaTranslateY(frame);
  const velocity =
    easing === 'linear'
      ? scrollSpeed
      : Math.max(0, cinemaTranslateY(Math.max(0, frame - 1)) - translateY) * fps;

  const edgeFadePct = motion?.edgeFadePercent ?? 0;
  const scrollMaskStyle: React.CSSProperties =
    edgeFadePct > 0
      ? {
          WebkitMaskImage: `linear-gradient(to bottom, transparent 0%, black ${edgeFadePct}%, black ${100 - edgeFadePct}%, transparent 100%)`,
          maskImage: `linear-gradient(to bottom, transparent 0%, black ${edgeFadePct}%, black ${100 - edgeFadePct}%, transparent 100%)`,
        }
      : {};

  const motionBlurEnabled = motion?.motionBlur === true;
  const blurThreshold = motion?.motionBlurThresholdPps ?? 80;
  const blurStrength = motion?.motionBlurStrength ?? 0.05;
  const activeBlurPx =
    motionBlurEnabled && velocity > blurThreshold
      ? Math.min(6, (velocity - blurThreshold) * blurStrength)
      : 0;

  const defaultColumns = columns || layout.columns || 1;

  // ── Shared role-block renderer ────────────────────────────────────────────────
  // Used by both the full dept-loop and the selective scroll path.
  function makeRoleBlock(role: Role, roleOverride: ReturnType<typeof getOverride>): React.ReactNode {
    if (roleOverride?.isFixed) return null;

    const isInline    = role.layoutType === 'inline';
    const roleCols    = roleOverride?.columns || defaultColumns;
    const roleCharPos = roleOverride?.characterPosition || layout.characterPosition;
    const titlePos    = roleOverride?.roleTitlePosition ?? layout.roleTitlePosition ?? 'top';
    const titleColWidth = 50;
    const colGap = spacing.titleEntryGap ?? spacing.entryGap;

    const baseTitleStyle: React.CSSProperties = {
      ...buildTextEffectStyle({ ...fonts.roleTitle, ...roleOverride }, {
        projectTextColor: colors.roleTitle
      }),
    };

    const realEntries = role.entries.filter((e: any) => !isTextBlock(e));

    const entryNodes = role.entries.map((entry, idx) => {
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
      const isTitleLeft = titlePos === 'left';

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
              {entryNodes}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div key={role._id || role.id} style={roleBlockStyle}>
        {role.title && (
          <div style={{ ...baseTitleStyle, height: spacing.lineHeight, lineHeight: `${spacing.lineHeight}px`, marginBottom: colGap }}>
            {role.title}
          </div>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', maxWidth: roleCols > 1 ? '85%' : '100%', margin: '0 auto' }}>
          {entryNodes}
        </div>
      </div>
    );
  }

  // ── Fixed elements (pinned overlays — collected regardless of scroll mode) ────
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
      if (isTextBlock(item)) return;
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

  // ── Selective scroll — render only manifest items, flat (no dept wrappers) ───
  // renderManifest === undefined  → fall through to full scroll below
  // renderManifest === []         → empty; nothing renders
  // renderManifest.length > 0     → render those items only
  if (renderManifest !== undefined) {
    const rolesMap     = new Map<string, Role>();
    const textBlockMap = new Map<string, any>();

    departments.forEach(dept => {
      dept.roles.forEach(item => {
        if (isTextBlock(item)) {
          textBlockMap.set(item._id || item.id, item);
        } else {
          rolesMap.set((item as any)._id || item.id, item as Role);
          item.entries.forEach((e: any) => {
            if (isTextBlock(e)) textBlockMap.set(e._id || e.id, e);
          });
        }
      });
    });

    const displayRows = groupIntoDisplayRows(renderManifest);

    return (
      <div style={{ width: '100%', height: '100%', overflow: 'hidden', position: 'relative', ...scrollMaskStyle }}>
        <FontLoader fonts={usedFonts} scripts={template.fonts.scriptFonts} />

        <div style={{
          position: 'absolute',
          width: '100%',
          paddingLeft: spacing.leftMargin ?? 0,
          paddingRight: spacing.rightMargin ?? 0,
          boxSizing: 'border-box',
          transform: `translate3d(0, ${translateY}px, 0)`,
          willChange: 'transform',
          backfaceVisibility: 'hidden',
          textAlign: 'center',
          filter: activeBlurPx > 0 ? `blur(${activeBlurPx}px)` : undefined,
        }}>
          <div style={{ height: spacing.topPadding }} />
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', width: '100%', gap: 0 }}>
            {displayRows.map((row) => (
              <ManifestRow
                key={displayRowKey(row)}
                row={row}
                template={template}
                rolesMap={rolesMap}
                textBlockMap={textBlockMap}
                overrideMap={overrideMap}
                renderRoleBlock={makeRoleBlock}
              />
            ))}
          </div>
          <div style={{ height: spacing.bottomPadding }} />
        </div>

        {fixedElements.length > 0 && (
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            {fixedElements}
          </div>
        )}
      </div>
    );
  }

  // ── Full scroll — render all departments in document order ────────────────────
  return (
    <div style={{ width: '100%', height: '100%', overflow: 'hidden', position: 'relative', ...scrollMaskStyle }}>
      <FontLoader fonts={usedFonts} scripts={template.fonts.scriptFonts} />

      {/* Scrolling layer */}
      <div style={{
        position: 'absolute',
        width: '100%',
        paddingLeft: spacing.leftMargin ?? 0,
        paddingRight: spacing.rightMargin ?? 0,
        boxSizing: 'border-box',
        transform: `translate3d(0, ${translateY}px, 0)`,
        willChange: 'transform',
        backfaceVisibility: 'hidden',
        textAlign: 'center',
        filter: activeBlurPx > 0 ? `blur(${activeBlurPx}px)` : undefined,
      }}>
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
                  return makeRoleBlock(role, roleOverride);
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
