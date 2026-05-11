// ============================================================
//  Shared Layout Engine
//  Pure function — no React, no Node APIs. Works in browser,
//  server, and Remotion render-engine contexts.
// ============================================================

import type { CreditSchema } from '../types/credit.types';
import type { TemplateObject, LayoutResult } from '../types/template.types';
import type { ElementOverride, VideoSequence } from '../types/project.types';
import { buildOverrideMap, getOverride } from './resolveOverride';

export const LAYOUT_MAX_PPS = 120;

/**
 * Compute centered y positions for a stack of items so the group is vertically
 * centered at canvasCenterY (default 540 for a 1080px canvas).
 * Returns the y top-edge coordinate for each item.
 */
export function calculateCenteredYPositions(
  items: { fontSize: number; lineHeight?: number }[],
  gap = 24,
  canvasCenterY = 540,
): number[] {
  const heights = items.map(i => i.lineHeight ?? i.fontSize * 1.2);
  const totalHeight = heights.reduce((s, h) => s + h, 0) + gap * (items.length - 1);
  let y = canvasCenterY - totalHeight / 2;
  return heights.map(h => { const top = y; y += h + gap; return Math.round(top); });
}

/**
 * Compute total frames and duration for a sequence-based video deliverable.
 * Start times are derived (not stored) — just sum durations in order.
 */
export function calculateFramesForSequences(
  sequences: VideoSequence[],
  fps: number,
): { totalDurationSeconds: number; totalFrames: number } {
  const totalDurationSeconds = sequences.reduce((s, seq) => s + seq.durationInSeconds, 0);
  return { totalDurationSeconds, totalFrames: Math.ceil(totalDurationSeconds * fps) };
}
export const LAYOUT_MIN_PPS = 20;
export const LAYOUT_CHUNK_DURATION_SECONDS = 60;

// Matches the top-margin applied to image entries in CreditsRoll wrapperStyle
const IMAGE_ENTRY_TOP_MARGIN_PX = 20;

function imageEntryHeight(template: TemplateObject): number {
  return (template.imageStyle?.maxHeight ?? 200) + IMAGE_ENTRY_TOP_MARGIN_PX;
}

/**
 * Calculate the total scroll height in pixels for a credits roll.
 * Image entries are treated as full-width rows with their own height;
 * text entries are grouped into column-based rows.
 */
export function calculateTotalHeight(
  schema: CreditSchema,
  template: TemplateObject,
  overrides?: {
    department?: ElementOverride[];
    role?: ElementOverride[];
    entry?: ElementOverride[];
  }
): number {
  const { spacing, layout } = template;
  let total = spacing.topPadding + spacing.bottomPadding;

  const overrideMap = buildOverrideMap(
    overrides?.department,
    overrides?.role,
    overrides?.entry,
  );

  console.log("OVERRIDE MAP", overrideMap.role)

  // console.log(`[Layout] START — topPadding=${spacing.topPadding} + bottomPadding=${spacing.bottomPadding} = ${total}px`);
  // console.log(`[Layout] spacing: lineHeight=${spacing.lineHeight} entryGap=${spacing.entryGap} roleGap=${spacing.roleGap} deptGap=${spacing.departmentGap}`);
  // console.log(`[Layout] layout: columns=${layout.columns} scrollSpeed=${layout.scrollSpeed} fps=${layout.fps}`);

  for (const dept of schema.departments) {
    const beforeDept = total;
    total += spacing.departmentGap;
    // console.log(`[Layout] DEPT "${dept.name}" — +deptGap(${spacing.departmentGap}) → ${total}px  (roles: ${dept.roles.length})`);

    for (const role of dept.roles) {
      const beforeRole = total;
      total += spacing.roleGap;

      if (role.title) {
        total += spacing.lineHeight; // role title row
        total += spacing.entryGap;
      }

      const { entries } = role;
      const roleOverride = getOverride(
        overrideMap,
        'role',
        (role as any)._id?.toString() || role.id?.toString(),
      );
      const columns = roleOverride?.columns || layout.columns;

      const textEntries = entries.filter(e => e.type !== 'image');
      const imageEntries = entries.filter(e => e.type === 'image');

      let textH = 0;
      if (textEntries.length > 0) {
        const rows = Math.ceil(textEntries.length / columns);
        textH = rows * spacing.lineHeight + (rows - 1) * spacing.entryGap + spacing.entryGap;
        total += textH;
      }

      let imageH = 0;
      for (let i = 0; i < imageEntries.length; i++) {
        const h = imageEntryHeight(template) + spacing.entryGap;
        imageH += h;
        total += h;
      }

      const roleTotal = total - beforeRole;
      // console.log(
      //   `[Layout]   ROLE "${role.title || '(no title)'}" cols=${columns}` +
      //   ` | +roleGap=${spacing.roleGap}` +
      //   (role.title ? ` +titleRow=${spacing.lineHeight}+${spacing.entryGap}` : '') +
      //   ` | text(${textEntries.length} entries, ${textEntries.length > 0 ? Math.ceil(textEntries.length / columns) : 0} rows)=+${textH}` +
      //   ` | images(${imageEntries.length})=+${imageH}` +
      //   ` | roleTotal=+${roleTotal} → running=${total}px`
      // );
    }

    // console.log(`[Layout] DEPT "${dept.name}" subtotal: ${total - beforeDept}px  running=${total}px`);
  }

  // console.log(`[Layout] FINAL TOTAL HEIGHT = ${total}px  (depts=${schema.departments.length} totalEntries=${schema.departments.reduce((s, d) => s + d.roles.reduce((rs, r) => rs + r.entries.length, 0), 0)})`)

  return total;
}

/**
 * Core layout engine: compute PPS, total frames, chunk count, and
 * whether auto-multi-column switching occurred.
 *
 * @param schema         The credit data
 * @param template       The (already-merged) template configuration
 * @param targetAudioDurationSeconds  If provided, PPS is fitted to the audio length
 * @param overrides      Per-element style overrides (used for per-role column counts)
 * @param chunkDurationSeconds  Render chunk size in seconds (default 60)
 */
export function calculateLayout(
  schema: CreditSchema,
  template: TemplateObject,
  targetAudioDurationSeconds?: number,
  overrides?: {
    department?: ElementOverride[];
    role?: ElementOverride[];
    entry?: ElementOverride[];
  },
  chunkDurationSeconds = LAYOUT_CHUNK_DURATION_SECONDS,
): LayoutResult {
  const { layout } = template;
  let effectiveTemplate = template;
  let autoSwitchedToMultiColumn = false;
  let columns = layout.columns;
  let effectivePps = layout.scrollSpeed;

  const baseHeight = calculateTotalHeight(schema, effectiveTemplate, overrides);

  // console.log(`[Layout] calculateLayout — baseHeight=${baseHeight}px columns=${columns} scrollSpeed=${effectivePps} audioTarget=${targetAudioDurationSeconds ?? 'none'}s`);

  if (targetAudioDurationSeconds) {
    const requiredPps = baseHeight / targetAudioDurationSeconds;

    if (requiredPps > LAYOUT_MAX_PPS && columns === 1) {
      // Escalate 1 → 2 columns
      columns = 2;
      autoSwitchedToMultiColumn = true;
      effectiveTemplate = { ...template, layout: { ...layout, columns: 2 } };
      const newHeight = calculateTotalHeight(schema, effectiveTemplate, overrides);
      effectivePps = Math.min(newHeight / targetAudioDurationSeconds, LAYOUT_MAX_PPS);
    } else if (requiredPps > LAYOUT_MAX_PPS && columns === 2) {
      // Escalate 2 → 3 columns
      columns = 3;
      autoSwitchedToMultiColumn = true;
      effectiveTemplate = { ...template, layout: { ...layout, columns: 3 } };
      const newHeight = calculateTotalHeight(schema, effectiveTemplate, overrides);
      effectivePps = Math.min(newHeight / targetAudioDurationSeconds, LAYOUT_MAX_PPS);
    } else {
      effectivePps = Math.max(Math.min(requiredPps, LAYOUT_MAX_PPS), LAYOUT_MIN_PPS);
    }
  }

  const finalHeight = calculateTotalHeight(schema, effectiveTemplate, overrides);
  let totalDurationSeconds = finalHeight / effectivePps;

  // Non-scroll formats use item counts, not height
  const layoutType = effectiveTemplate.layout.layoutType ?? 'scroll';
  if (layoutType === 'title-cards') {
    const secondsPerCard = effectiveTemplate.layout.secondsPerCard ?? 3;
    let cardCount = 0;
    schema.departments.forEach((d) => {
      cardCount += 1;            // department header card
      cardCount += d.roles.length; // one card per role
    });
    totalDurationSeconds = cardCount * secondsPerCard;
  } else if (layoutType === 'kinetic') {
    const secondsPerItem = 2.5; // must match KineticPreview
    let itemCount = 0;
    schema.departments.forEach((d) => {
      itemCount += 1;
      itemCount += d.roles.length;
    });
    totalDurationSeconds = itemCount * secondsPerItem;
  }

  const totalFrames = Math.ceil(totalDurationSeconds * layout.fps);
  const chunkCount = Math.max(1, Math.ceil(totalDurationSeconds / chunkDurationSeconds));

  return {
    totalHeightPx: finalHeight,
    totalDurationSeconds,
    totalFrames,
    effectivePps,
    columns,
    autoSwitchedToMultiColumn,
    chunkCount,
    chunkDurationSeconds,
  };
}
