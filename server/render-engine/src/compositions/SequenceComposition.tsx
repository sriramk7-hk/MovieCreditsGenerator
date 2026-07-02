import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { TemplateObject } from '@shared/types/template.types';
import { CardTextElement, FreeElement, ElementOverride, VideoSequence, CARD_TYPES } from '@shared/types/project.types';
import { CreditsRoll } from './CreditsRoll';
import { SplitScreenLayout } from './SplitScreenLayout';
import { GlobalFreeElementLayer } from './GlobalFreeElementLayer';
import { AIHtmlSequence } from './AIHtmlSequence';
import { buildTextEffectStyle } from '@shared/utils/textEffects';
import { buildCardAnimationStyle, animationFraction } from '@shared/utils/cardAnimation';

const CARD_TYPES_ = new Set(CARD_TYPES)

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
  layerOrder?: string[];
}

// ── CardSegment ───────────────────────────────────────────────────────────────
// Uses useCurrentFrame() inside a component (required by Remotion hooks rules).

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

  const bg = ovr.backgroundColor ?? template.colors.background;
  const textElements: CardTextElement[] = ovr.textElements ?? [];
  const cardFreeElements: FreeElement[] = ovr.freeElements ?? [];

  return (
    <AbsoluteFill style={{ background: bg }}>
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

// ── renderSegment ─────────────────────────────────────────────────────────────

function renderSegment(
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
    return <AIHtmlSequence seg={seg} departments={departments} />;
  }

  // New free-canvas card type
  if (CARD_TYPES_.has(seg.type)) {
    return <CardSegment seg={seg} segFrames={segFrames} template={template} departments={departments} />;
  }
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

  // Compute above/below element groups from layerOrder
  const effectiveOrder = React.useMemo(() => {
    const ids = (freeElements ?? []).map(e => e.id);
    if (!layerOrder || layerOrder.length === 0) return ['sequences', ...ids];
    const missing = ids.filter(id => !layerOrder.includes(id));
    return [...layerOrder, ...missing];
  }, [freeElements, layerOrder]);

  const seqIdx = effectiveOrder.indexOf('sequences');
  const aboveElements = (freeElements ?? [])
    .filter(e => effectiveOrder.indexOf(e.id) < seqIdx)
    .sort((a, b) => effectiveOrder.indexOf(a.id) - effectiveOrder.indexOf(b.id));
  const belowElements = (freeElements ?? [])
    .filter(e => effectiveOrder.indexOf(e.id) > seqIdx)
    .sort((a, b) => effectiveOrder.indexOf(a.id) - effectiveOrder.indexOf(b.id));

  let fromFrame = 0;

  return (
    <AbsoluteFill style={{ background: template.colors.background }}>
      {/* Behind sequence content */}
      <AbsoluteFill style={{ zIndex: 1 }}>
        <GlobalFreeElementLayer
          elements={belowElements}
          sequences={sequences}
          scrollSpeed={rest.scrollSpeed || template.layout.scrollSpeed}
          baseZIndex={1}
        />
      </AbsoluteFill>

      {/* Sequence content */}
      <AbsoluteFill style={{ zIndex: 50 }}>
        {sequences.map((seg) => {
          const segFrames = Math.ceil(seg.durationInSeconds * fps);
          const segFrom = fromFrame;
          fromFrame += segFrames;
          return (
            <Sequence key={seg.id} from={segFrom} durationInFrames={segFrames}>
              {renderSegment(seg, segFrames, departments, template, rest)}
            </Sequence>
          );
        })}
      </AbsoluteFill>

      {/* In front of sequence content */}
      <AbsoluteFill style={{ zIndex: 100 }}>
        <GlobalFreeElementLayer
          elements={aboveElements}
          sequences={sequences}
          scrollSpeed={rest.scrollSpeed || template.layout.scrollSpeed}
          baseZIndex={51}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
