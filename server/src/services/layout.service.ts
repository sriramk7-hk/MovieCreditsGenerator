import { CreditSchema } from '../types/credit.types';
import { TemplateObject, LayoutResult } from '../types/template.types';
import { ElementOverride } from '../types/project.types';
import { buildOverrideMap, getOverride } from '@shared/utils/resolveOverride';

const CHUNK_DURATION_SECONDS = Number(process.env.RENDER_CHUNK_DURATION_SECONDS ?? 60);
const MAX_PPS = 120; // pixels per second cap — below this text is unreadable
const MIN_PPS = 20;  // pixels per second floor — below this it's too slow for long lists

/**
 * Calculate the total height in pixels of the rendered credits scroll.
 */
export function calculateTotalHeight(
  schema: CreditSchema, 
  template: TemplateObject,
  overrides?: {
    department?: ElementOverride[],
    role?: ElementOverride[],
    entry?: ElementOverride[]
  }
): number {
  const { spacing, layout } = template;
  let totalHeight = spacing.topPadding + spacing.bottomPadding;

  const overrideMap = overrides ? buildOverrideMap(overrides.department, overrides.role, overrides.entry) : null;

  for (const dept of schema.departments) {
    totalHeight += spacing.departmentGap;
    totalHeight += spacing.lineHeight; // Header

    for (const role of dept.roles) {
      totalHeight += spacing.roleGap;
      if (role.title) {
        totalHeight += spacing.lineHeight; // Role title
        totalHeight += spacing.entryGap;   // Gap between title and entries
      }

      const entriesCount = role.entries.length;
      if (entriesCount > 0) {
        const roleOverride = overrideMap ? getOverride(overrideMap, 'role', role._id?.toString() || role.id?.toString()) : null;
        const columns = roleOverride?.columns || layout.columns;

        const rows = Math.ceil(entriesCount / columns);
        // Each row is one lineHeight. Gaps are between rows.
        totalHeight += (rows * spacing.lineHeight) + ((rows - 1) * spacing.entryGap);
        totalHeight += spacing.entryGap; // Gap after the role's entry block
      }
    }
  }

  return totalHeight;
}

/**
 * Core layout engine: given credits + template + optional target audio duration,
 * compute PPS, total frames, chunks, and whether multi-column switching occurred.
 */
export function calculateLayout(
  schema: CreditSchema,
  template: TemplateObject,
  targetAudioDurationSeconds?: number,
  overrides?: {
    department?: ElementOverride[],
    role?: ElementOverride[],
    entry?: ElementOverride[]
  }
): LayoutResult {
  const { layout } = template;
  let effectiveTemplate = template;
  let autoSwitchedToMultiColumn = false;

  const totalHeightPx = calculateTotalHeight(schema, effectiveTemplate, overrides);

  // If audio duration is specified, compute required PPS
  let effectivePps = layout.scrollSpeed;
  let columns = layout.columns;

  if (targetAudioDurationSeconds) {
    const requiredPps = totalHeightPx / targetAudioDurationSeconds;

    if (requiredPps > MAX_PPS && columns === 1) {
      // Auto-switch to 2-column layout
      columns = 2;
      autoSwitchedToMultiColumn = true;
      effectiveTemplate = {
        ...template,
        layout: { ...layout, columns: 2 },
      };
      const newHeight = calculateTotalHeight(schema, effectiveTemplate, overrides);
      effectivePps = Math.min(newHeight / targetAudioDurationSeconds, MAX_PPS);
    } else if (requiredPps > MAX_PPS && columns === 2) {
      // Escalate to 3-column
      columns = 3;
      autoSwitchedToMultiColumn = true;
      effectiveTemplate = {
        ...template,
        layout: { ...layout, columns: 3 },
      };
      const newHeight = calculateTotalHeight(schema, effectiveTemplate, overrides);
      effectivePps = Math.min(newHeight / targetAudioDurationSeconds, MAX_PPS);
    } else {
      effectivePps = Math.max(Math.min(requiredPps, MAX_PPS), MIN_PPS);
    }
  }

  const finalHeight = calculateTotalHeight(schema, effectiveTemplate, overrides);
  let totalDurationSeconds = finalHeight / effectivePps;

  // Adjust duration for non-scroll formats based on item counts
  const layoutType = effectiveTemplate.layout.layoutType || 'scroll';
  if (layoutType === 'title-cards') {
    const secondsPerCard = effectiveTemplate.layout.secondsPerCard || 3;
    let cardCount = 0;
    schema.departments.forEach((d) => {
      cardCount += 1; // Dept header
      cardCount += d.roles.length; // Role cards
    });
    totalDurationSeconds = cardCount * secondsPerCard;
  } else if (layoutType === 'kinetic') {
    const secondsPerItem = 2.5; // Matches KineticLayout logic
    let itemCount = 0;
    schema.departments.forEach((d) => {
      itemCount += 1;
      itemCount += d.roles.length;
    });
    totalDurationSeconds = itemCount * secondsPerItem;
  }

  const totalFrames = Math.ceil(totalDurationSeconds * layout.fps);
  const chunkCount = Math.max(1, Math.ceil(totalDurationSeconds / CHUNK_DURATION_SECONDS));

  return {
    totalHeightPx: finalHeight,
    totalDurationSeconds,
    totalFrames,
    effectivePps,
    columns,
    autoSwitchedToMultiColumn,
    chunkCount,
    chunkDurationSeconds: CHUNK_DURATION_SECONDS,
  };
}

/**
 * Scale font sizes automatically by role hierarchy.
 * Department headers are largest, entry names are smallest.
 */
export function getHierarchyFontSizes(
  baseFontSize: number
): { departmentHeader: number; roleTitle: number; entryName: number } {
  return {
    departmentHeader: Math.round(baseFontSize * 1.5),
    roleTitle: Math.round(baseFontSize * 1.15),
    entryName: baseFontSize,
  };
}
