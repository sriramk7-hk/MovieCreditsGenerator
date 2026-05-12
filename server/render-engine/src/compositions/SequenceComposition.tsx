import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { TemplateObject } from '@shared/types/template.types';
import { CardTextElement, FreeElement, ElementOverride, VideoSequence } from '@shared/types/project.types';
import { CreditsRoll } from './CreditsRoll';
import { TitleCardLayout } from './TitleCardLayout';
import { GlobalFreeElementLayer } from './GlobalFreeElementLayer';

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
    return role.entries.map(e => e.name).join('\n');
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
  const fade = p < 0.1 ? p * 10 : p > 0.9 ? (1 - p) * 10 : 1;

  const ovr = (seg.sequenceOverrides ?? {}) as {
    backgroundColor?: string;
    animationType?: string;
    textElements?: CardTextElement[];
    freeElements?: FreeElement[];
  };

  const animType = ovr.animationType ?? template.layout.animationType ?? 'fade';
  let opacity = fade;
  let transform = 'none';

  if (animType === 'slide') {
    const offset = p < 0.1 ? (1 - p * 10) * 50 : p > 0.9 ? -(p - 0.9) * 10 * 50 : 0;
    transform = `translateY(${offset}px)`;
  } else if (animType === 'zoom') {
    const s = p < 0.1 ? 0.8 + p * 10 * 0.2 : p > 0.9 ? 1 + (p - 0.9) * 10 * 0.2 : 1;
    transform = `scale(${s})`;
  } else {
    transform = `scale(${1 + p * 0.05})`;
  }

  const bg = ovr.backgroundColor ?? template.colors.background;
  const textElements: CardTextElement[] = ovr.textElements ?? [];
  const cardFreeElements: FreeElement[] = ovr.freeElements ?? [];

  return (
    <AbsoluteFill style={{ background: bg }}>
      <div style={{ width: '100%', height: '100%', position: 'relative', opacity, transform, willChange: 'opacity, transform' }}>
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
                color: el.color ?? template.colors.entryName,
                fontFamily: el.fontFamily ?? template.fonts.entryName.family,
                fontSize: el.fontSize ?? template.fonts.entryName.size,
                fontWeight: (el.fontWeight ?? template.fonts.entryName.weight) as any,
                fontStyle: el.fontStyle ?? 'normal',
                letterSpacing: el.letterSpacing != null ? `${el.letterSpacing}px` : undefined,
                textTransform: el.textTransform,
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

// ── Legacy synthetic-dept helper (kept for backward-compat card types) ────────

function buildSyntheticDepts(title: string, subtitle: string): Department[] {
  return [
    {
      id: 'seq-dept',
      _id: 'seq-dept',
      name: '',
      order: 0,
      roles: [
        {
          id: 'seq-role',
          _id: 'seq-role',
          order: 0,
          title: subtitle,
          layoutType: 'block',
          entries: [{ id: 'seq-entry', _id: 'seq-entry', name: title, type: 'text' }],
        },
      ],
    },
  ];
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
      />
    );
  }

  // New free-canvas card type
  if (seg.type === 'card') {
    return <CardSegment seg={seg} segFrames={segFrames} template={template} departments={departments} />;
  }

  // Backward-compat: opening-card, name-card, end-card → TitleCardLayout
  const ovr = seg.sequenceOverrides ?? {} as any;
  let title = (ovr.title as string | undefined) ?? seg.label ?? '';
  let subtitle = (ovr.subtitle as string | undefined) ?? '';

  if (seg.type === 'name-card' && seg.targetEntryId) {
    outer: for (const dept of departments) {
      for (const role of dept.roles) {
        const entry = role.entries.find(e => (e._id || e.id) === seg.targetEntryId);
        if (entry) { title = entry.name; subtitle = role.title; break outer; }
      }
    }
  }

  const syntheticDepts = buildSyntheticDepts(title, subtitle);
  const cardTemplate: TemplateObject = {
    ...template,
    layout: {
      ...template.layout,
      secondsPerCard: seg.durationInSeconds,
      animationType: (ovr.animationType ?? template.layout.animationType) || 'fade',
    },
    colors: {
      ...template.colors,
      background: ovr.backgroundColor ?? template.colors.background,
      entryName: ovr.titleColor ?? template.colors.entryName,
      roleTitle: ovr.subtitleColor ?? template.colors.roleTitle,
    },
    fonts: {
      ...template.fonts,
      entryName: {
        ...template.fonts.entryName,
        family: ovr.titleFontFamily ?? template.fonts.entryName.family,
        size: ovr.titleFontSize ?? template.fonts.entryName.size,
        weight: (ovr.titleFontWeight ?? template.fonts.entryName.weight) as typeof template.fonts.entryName.weight,
        style: ovr.titleFontStyle ?? template.fonts.entryName.style,
      },
      roleTitle: {
        ...template.fonts.roleTitle,
        family: ovr.subtitleFontFamily ?? template.fonts.roleTitle.family,
        size: ovr.subtitleFontSize ?? template.fonts.roleTitle.size,
        weight: (ovr.subtitleFontWeight ?? template.fonts.roleTitle.weight) as typeof template.fonts.roleTitle.weight,
        style: ovr.subtitleFontStyle ?? template.fonts.roleTitle.style,
      },
    },
  };

  return <TitleCardLayout departments={syntheticDepts} template={cardTemplate} />;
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
