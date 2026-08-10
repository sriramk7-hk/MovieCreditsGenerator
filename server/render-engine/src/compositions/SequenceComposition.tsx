import React from 'react';
import { AbsoluteFill, Img, Sequence, useCurrentFrame, useVideoConfig } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { TemplateObject } from '@shared/types/template.types';
import { CardTextElement, FreeElement, ElementOverride, VideoSequence, CARD_TYPES } from '@shared/types/project.types';
import { CreditsRoll } from './CreditsRoll';
import { SplitScreenLayout } from './SplitScreenLayout';
import { AIHtmlSequence } from './AIHtmlSequence';
import { LayeredBackdrop } from './LayeredBackdrop';
import { FontLoader } from '../components/FontLoader';
import { buildTextEffectStyle } from '@shared/utils/textEffects';
import { buildCardAnimationStyle, animationFraction } from '@shared/utils/cardAnimation';

const CARD_TYPES_ = new Set(CARD_TYPES);

export interface SequenceCompositionProps {
  creditId: string;
  templateId: string;
  template: TemplateObject;
  departments: Department[];
  sequences: VideoSequence[];
  totalHeightPx: number;
  scrollSpeed: number;
  fps: number;
  departmentOverrides?: ElementOverride[];
  roleOverrides?: ElementOverride[];
  entryOverrides?: ElementOverride[];
  freeElements?: FreeElement[];
  // Nested rows (string[][]) — each inner array is one layer row of item IDs sharing the same z.
  // Legacy `string[]` and the 'sequences' marker are accepted and expanded here.
  layerOrder?: string[][] | string[];
}

// ── CardSegment ───────────────────────────────────────────────────────────────

function resolveTextContent(el: CardTextElement, departments: Department[]): string {
  if (!el.roleId) return el.text;
  for (const dept of departments) {
    const role = dept.roles.find(r => (r._id || r.id) === el.roleId);
    if (!role) continue;
    if (el.isRoleTitle) return role.title;
    return role.entries
      .filter((e: any) => e.itemType !== 'text-block')
      .map((e: any) => (e.characterName ? `${e.name}  ${e.characterName}` : e.name))
      .join('\n');
  }
  return el.text;
}

function CardSegment({
  seg,
  segFrames,
  template,
  departments,
}: {
  seg: VideoSequence;
  segFrames: number;
  template: TemplateObject;
  departments: Department[];
}) {
  const frame = useCurrentFrame();
  const p = segFrames > 0 ? Math.min(frame / segFrames, 1) : 0;

  const ovr = (seg.sequenceOverrides ?? {}) as {
    backgroundColor?: string;
    animationType?: string;
    animationDurationSec?: number;
    textElements?: CardTextElement[];
    freeElements?: FreeElement[];
  };

  const animDurSec = ovr.animationDurationSec ?? template.layout.animationDurationSec;
  const animFrac = animationFraction(animDurSec, seg.durationInSeconds);
  const { opacity, transform, filter } = buildCardAnimationStyle(p, ovr.animationType, {
    enterFraction: animFrac,
    exitFraction: animFrac,
  });

  // Background is now painted by the wrapping LayeredBackdrop (see renderSequenceContent).
  // CardSegment only owns the animated inner content layer.
  const textElements: CardTextElement[] = ovr.textElements ?? [];
  const cardFreeElements: FreeElement[] = ovr.freeElements ?? [];

  return (
    <AbsoluteFill style={{ background: 'transparent' }}>
      <div style={{ width: '100%', height: '100%', position: 'relative', opacity, transform, filter, willChange: 'opacity, transform, filter' }}>
        {textElements.map(el => {
          const content = resolveTextContent(el, departments);
          return (
            <div
              key={el.id}
              style={{
                position: 'absolute',
                left: el.x,
                top: el.y,
                width: el.width,
                whiteSpace: el.width ? 'pre-wrap' : 'pre',
                ...buildTextEffectStyle({ ...template.fonts.entryName, ...el }, {
                  projectTextColor: template.colors.entryName
                }),
                textAlign: el.textAlign ?? 'left',
              }}
            >
              {content}
            </div>
          );
        })}
        {cardFreeElements.map(fe => (
          <img
            key={fe.id}
            src={fe.url}
            style={{ position: 'absolute', left: fe.x, top: fe.y, width: fe.width, height: fe.height, objectFit: 'contain' }}
          />
        ))}
      </div>
    </AbsoluteFill>
  );
}

// ── Sequence renderer (by type) ───────────────────────────────────────────────

function renderRawSequenceContent(
  seg: VideoSequence,
  segFrames: number,
  departments: Department[],
  template: TemplateObject,
  overrides: {
    totalHeightPx: number;
    scrollSpeed: number;
    fps: number;
    creditId: string;
    templateId: string;
    departmentOverrides?: ElementOverride[];
    roleOverrides?: ElementOverride[];
    entryOverrides?: ElementOverride[];
  },
): React.ReactNode {
  if (seg.type === 'scroll') {
    return (
      <CreditsRoll
        creditId={overrides.creditId}
        templateId={overrides.templateId}
        template={template}
        totalHeightPx={overrides.totalHeightPx}
        scrollSpeed={overrides.scrollSpeed || template.layout.scrollSpeed}
        fps={overrides.fps}
        departments={departments}
        departmentOverrides={overrides.departmentOverrides}
        roleOverrides={overrides.roleOverrides}
        entryOverrides={overrides.entryOverrides}
        isSelectiveScroll={seg.isSelectiveScroll}
        renderManifest={seg.renderManifest}
      />
    );
  }

  if (seg.type === 'split-screen') {
    return (
      <SplitScreenLayout
        creditId={overrides.creditId}
        templateId={overrides.templateId}
        template={template}
        totalHeightPx={overrides.totalHeightPx}
        scrollSpeed={overrides.scrollSpeed || template.layout.scrollSpeed}
        fps={overrides.fps}
        departments={departments}
        departmentOverrides={overrides.departmentOverrides}
        roleOverrides={overrides.roleOverrides}
        entryOverrides={overrides.entryOverrides}
        isSelectiveScroll={seg.isSelectiveScroll}
        renderManifest={seg.renderManifest}
        splitScreenConfig={seg.splitScreenConfig}
      />
    );
  }

  if (seg.type === 'ai-html') {
    return (
      <AIHtmlSequence
        htmlConfig={seg.htmlConfig}
        renderManifest={seg.renderManifest}
        departments={departments}
      />
    );
  }

  if (CARD_TYPES_.has(seg.type)) {
    return <CardSegment seg={seg} segFrames={segFrames} template={template} departments={departments} />;
  }

  return null;
}

function renderSequenceContent(
  seg: VideoSequence,
  segFrames: number,
  departments: Department[],
  template: TemplateObject,
  overrides: {
    totalHeightPx: number;
    scrollSpeed: number;
    fps: number;
    creditId: string;
    templateId: string;
    departmentOverrides?: ElementOverride[];
    roleOverrides?: ElementOverride[];
    entryOverrides?: ElementOverride[];
  },
): React.ReactNode {
  const raw = renderRawSequenceContent(seg, segFrames, departments, template, overrides);
  if (raw === null) return null;

  const ovr = (seg.sequenceOverrides ?? {}) as any;
  const hasLayerOverride = Boolean(ovr.backdrop || ovr.borderOverlay || ovr.ornaments);
  const solidOverride: string | undefined = CARD_TYPES_.has(seg.type)
    ? ovr.backgroundColor
    : undefined;

  // Per-sequence LayeredBackdrop only when the sequence overrides the base
  // template's layered visuals or paints its own card bg. Otherwise the
  // top-level backdrop (rendered once in SequenceComposition) handles it.
  if (!hasLayerOverride && !solidOverride) return raw;

  return (
    <LayeredBackdrop
      template={template}
      override={{
        backdrop: ovr.backdrop,
        borderOverlay: ovr.borderOverlay,
        ornaments: ovr.ornaments,
      }}
      solidBackgroundOverride={solidOverride}
    >
      {raw}
    </LayeredBackdrop>
  );
}

// ── FreeElement renderer (image / animation / text / ai-html) ─────────────────

const FreeElementAnimation: React.FC<{ el: FreeElement; frame: number; fps: number }> = ({ el, frame, fps }) => {
  const animType = el.animationType ?? 'none';
  const s = el.speed || 1;
  const t = frame / fps;
  const iteration = el.iteration ?? 'infinite';
  let style: React.CSSProperties = { display: 'block', width: el.width, height: el.height };

  if (animType === 'rotate') {
    const maxSec = iteration !== 'infinite' ? parseFloat(iteration) * (360 / s) : Infinity;
    style.transform = `rotate(${(Math.min(t, maxSec) * s * fps) / fps}deg)`;
  } else if (animType === 'pulse') {
    const maxCycles = iteration !== 'infinite' ? parseFloat(iteration) : Infinity;
    if (t / s >= maxCycles) {
      style.transform = 'scale(1)';
    } else {
      style.transform = `scale(${1 + 0.15 * Math.sin(((t % s) / s) * Math.PI * 2)})`;
    }
  } else if (animType === 'fade-in') {
    const maxReps = iteration !== 'infinite' ? parseFloat(iteration) : Infinity;
    style.opacity = Math.floor(t / s) >= maxReps ? 1 : Math.min(1, (t % s) / s);
  }

  return <Img src={el.url ?? ''} style={style} />;
};

function FreeElementItem({
  el,
  sequences,
  scrollSpeed,
  layerZ,
  departments,
}: {
  el: FreeElement;
  sequences: VideoSequence[];
  scrollSpeed: number;
  layerZ: number;
  departments: Department[];
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const elapsed = frame / fps;

  if (el.type === 'ai-html') {
    return (
      <AbsoluteFill style={{ zIndex: layerZ, left: el.x || 0, top: el.y || 0, width: el.width, height: el.height }}>
        <AIHtmlSequence htmlConfig={el.htmlConfig} departments={departments} />
      </AbsoluteFill>
    );
  }

  // Backdrop layer — fullscreen background image, ignores x/y/w/h. Always fixed.
  if (el.type === 'backdrop') {
    if (!el.url) return null;
    return (
      <AbsoluteFill style={{ zIndex: layerZ, pointerEvents: 'none' }}>
        <Img
          src={el.url}
          style={{
            width: '100%',
            height: '100%',
            objectFit: (el.objectFit ?? 'cover') as React.CSSProperties['objectFit'],
            opacity: el.opacity ?? 1,
            mixBlendMode: (el.blendMode as React.CSSProperties['mixBlendMode']) ?? 'normal',
          }}
        />
      </AbsoluteFill>
    );
  }

  // Border layer — fullscreen decorative frame; `inset` shrinks it inward from
  // the canvas edges. Always fixed, always decoration (pointerEvents off).
  if (el.type === 'border') {
    if (!el.url) return null;
    const inset = el.inset ?? 0;
    return (
      <AbsoluteFill style={{ zIndex: layerZ, padding: inset, pointerEvents: 'none' }}>
        <Img
          src={el.url}
          style={{
            width: '100%',
            height: '100%',
            objectFit: (el.objectFit ?? 'fill') as React.CSSProperties['objectFit'],
            opacity: el.opacity ?? 1,
            mixBlendMode: (el.blendMode as React.CSSProperties['mixBlendMode']) ?? 'normal',
          }}
        />
      </AbsoluteFill>
    );
  }

  // Determine if we're currently inside a scroll segment (needed for non-fixed elements)
  let scrollY = 0;
  let inScrollSegment = false;
  let cursor = 0;
  for (const seq of sequences) {
    const start = typeof seq.startTime === 'number' ? seq.startTime : cursor;
    const end = start + seq.durationInSeconds;
    if (elapsed >= start && elapsed < end && seq.type === 'scroll') {
      scrollY = (elapsed - start) * scrollSpeed;
      inScrollSegment = true;
      break;
    }
    cursor = Math.max(cursor, end);
  }

  const width = el.width ?? 200;
  const height = el.height ?? 200;

  if (!el.fixed && !inScrollSegment) return null;

  const top = el.fixed ? el.y : el.y - scrollY;
  const left = el.x;

  if (!el.fixed && (top < -height || top > 1080)) return null;

  return (
    <div style={{ position: 'absolute', left, top, width, height, zIndex: layerZ }}>
      {el.type === 'text' ? (
        <div style={{
          width,
          minHeight: height,
          padding: '4px 8px',
          wordBreak: 'break-word',
          whiteSpace: 'pre-wrap',
          boxSizing: 'border-box',
          ...buildTextEffectStyle((el.fontConfig ?? {}) as any),
        }}>
          {el.text ?? 'Text'}
        </div>
      ) : el.type === 'animation' ? (
        <FreeElementAnimation el={el} frame={frame} fps={fps} />
      ) : (
        <Img
          src={el.url ?? ''}
          style={{
            display: 'block',
            width,
            height,
            objectFit: (el.objectFit ?? 'contain') as React.CSSProperties['objectFit'],
            borderRadius: el.borderRadius ?? 0,
            opacity: el.opacity ?? 1,
          }}
        />
      )}
    </div>
  );
}

// ── SequenceComposition ───────────────────────────────────────────────────────

export const SequenceComposition: React.FC<SequenceCompositionProps> = ({
  sequences,
  departments,
  template,
  freeElements,
  layerOrder,
  ...rest
}) => {
  const { fps } = useVideoConfig();

  // Build lookup maps.
  const seqById = React.useMemo(() => {
    const m = new Map<string, VideoSequence>();
    for (const s of sequences) m.set(s.id, s);
    return m;
  }, [sequences]);

  const freeById = React.useMemo(() => {
    const m = new Map<string, FreeElement>();
    for (const e of freeElements ?? []) m.set(e.id, e);
    return m;
  }, [freeElements]);

  // Effective layerOrder as nested rows (string[][]). Expands legacy 'sequences' marker
  // in flat arrays and appends missing IDs as new single-item rows at the bottom.
  const effectiveRows = React.useMemo<string[][]>(() => {
    const seqIds = sequences.map(s => s.id);
    const freeIds = (freeElements ?? []).map(e => e.id);
    const raw: any = layerOrder;
    const rows: string[][] = [];
    const seen = new Set<string>();

    const pushRow = (items: string[]) => {
      const cleaned: string[] = [];
      for (const id of items) {
        if (id === 'sequences') {
          for (const sid of seqIds) if (!seen.has(sid)) { rows.push([sid]); seen.add(sid); }
          continue;
        }
        if (!seen.has(id)) { cleaned.push(id); seen.add(id); }
      }
      if (cleaned.length) rows.push(cleaned);
    };

    if (Array.isArray(raw) && raw.length) {
      for (const entry of raw) {
        if (Array.isArray(entry)) pushRow(entry as string[]);
        else if (typeof entry === 'string') pushRow([entry]);
      }
    }
    for (const id of seqIds) if (!seen.has(id)) { rows.push([id]); seen.add(id); }
    for (const id of freeIds) if (!seen.has(id)) { rows.push([id]); seen.add(id); }
    return rows;
  }, [sequences, freeElements, layerOrder]);

  // Collect fonts used anywhere so FontLoader can preload them.
  const usedFonts = React.useMemo(() => {
    const set = new Set<string>();
    for (const el of freeElements ?? []) {
      if (el.type === 'text' && el.fontConfig?.fontFamily) set.add(el.fontConfig.fontFamily);
    }
    for (const seq of sequences) {
      for (const t of seq.sequenceOverrides?.textElements ?? []) {
        if (t.fontFamily) set.add(t.fontFamily);
      }
    }
    return Array.from(set);
  }, [freeElements, sequences]);

  // Collect script codes referenced by any manifest scriptLabels + template opt-in.
  const usedScripts = React.useMemo(() => {
    const set = new Set<string>();
    for (const s of template.fonts.scriptFonts ?? []) set.add(s);
    for (const seq of sequences) {
      for (const item of seq.renderManifest ?? []) {
        for (const sl of item.scriptLabels ?? []) if (sl.language) set.add(sl.language);
      }
    }
    return Array.from(set) as any;
  }, [template, sequences]);

  const effectiveScrollSpeed = rest.scrollSpeed || template.layout.scrollSpeed;

  // Compute sequential fallback start times for any sequence missing an explicit startTime.
  const seqStartMap = React.useMemo(() => {
    const m = new Map<string, number>();
    let cursor = 0;
    for (const s of sequences) {
      const start = typeof s.startTime === 'number' ? s.startTime : cursor;
      m.set(s.id, start);
      cursor = Math.max(cursor, start + s.durationInSeconds);
    }
    return m;
  }, [sequences]);

  return (
    <AbsoluteFill style={{ background: template.colors.background }}>
      <FontLoader fonts={usedFonts} scripts={usedScripts} />

      <LayeredBackdrop template={template}>
      {/*
        Iterate rows bottom-of-stack first so top-of-stack renders LAST in DOM order.
        Remotion's <Sequence> wrappers don't create explicit stacking contexts, so
        among siblings with equal (auto) z-index the later DOM node paints on top.
        Combined with an explicit zIndex on each item's inner AbsoluteFill, both
        DOM-order and z-index-based stacking agree.

        All items sharing a row get the SAME layerZ (they're one layer group).
      */}
      {[...effectiveRows].reverse().map((row, revRowIdx) => {
        const rowIdx = effectiveRows.length - 1 - revRowIdx;
        const layerZ = effectiveRows.length - rowIdx;

        return (
          <React.Fragment key={`row-${rowIdx}`}>
            {row.map((entryId) => {
              const seq = seqById.get(entryId);
              if (seq) {
                const start = seqStartMap.get(seq.id) ?? 0;
                const startFrame = Math.round(start * fps);
                const durFrames = Math.ceil(seq.durationInSeconds * fps);
                const segFrames = durFrames;
                return (
                  <Sequence key={seq.id} from={startFrame} durationInFrames={durFrames}>
                    <AbsoluteFill style={{ zIndex: layerZ }}>
                      {renderSequenceContent(seq, segFrames, departments, template, rest)}
                    </AbsoluteFill>
                  </Sequence>
                );
              }

              const el = freeById.get(entryId);
              if (el) {
                const fromFrame = typeof el.startTime === 'number' ? Math.floor(el.startTime * fps) : null;
                const durFrames = typeof el.durationInSeconds === 'number' ? Math.ceil(el.durationInSeconds * fps) : null;
                const inner = (
                  <FreeElementItem
                    el={el}
                    sequences={sequences}
                    scrollSpeed={effectiveScrollSpeed}
                    layerZ={layerZ}
                    departments={departments}
                  />
                );
                if (fromFrame !== null && durFrames !== null) {
                  return (
                    <Sequence key={el.id} from={fromFrame} durationInFrames={durFrames}>
                      {inner}
                    </Sequence>
                  );
                }
                return <React.Fragment key={el.id}>{inner}</React.Fragment>;
              }

              return null;
            })}
          </React.Fragment>
        );
      })}
      </LayeredBackdrop>
    </AbsoluteFill>
  );
};
