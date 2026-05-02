'use client';

import { useMemo } from 'react';
import type { CreditSchema } from '../types/credit.types';
import type { TemplateObject, LayoutResult } from '../types/template.types';

const MIN_PPS = 20;
const MAX_PPS = 120;
const CHUNK_DURATION_S = 60;

function calcTotalHeight(
  schema: CreditSchema, 
  template: TemplateObject,
  overrides?: {
    department: any[],
    role: any[],
    entry: any[]
  }
): number {
  const { spacing, layout } = template;
  let h = spacing.topPadding + spacing.bottomPadding;

  for (const dept of schema.departments) {
    h += spacing.departmentGap;
    h += spacing.lineHeight; // Header

    for (const role of dept.roles) {
      h += spacing.roleGap;
      if (role.title) {
        h += spacing.lineHeight; // Role title
        h += spacing.entryGap;   // Gap between title and entries
      }

      const entriesCount = role.entries.length;
      if (entriesCount > 0) {
        // Find role override
        const roleOverride = overrides?.role?.find(o => o.targetId === (role._id || role.id))?.overrides;
        const columns = roleOverride?.columns || layout.columns;

        const rows = Math.ceil(entriesCount / columns);
        // Each row is one lineHeight. Gaps are between rows.
        h += (rows * spacing.lineHeight) + ((rows - 1) * spacing.entryGap);
        h += spacing.entryGap; // Gap after the role's entry block
      }
    }
  }
  return h;
}

/**
 * React hook version of the layout engine — mirrors the server-side calculation.
 * Recomputes only when schema or template change (useMemo).
 */
export function useLayoutEngine(
  schema: CreditSchema | null,
  template: TemplateObject | null,
  audioDurationSeconds?: number,
  overrides?: {
    department: any[],
    role: any[],
    entry: any[]
  }
): LayoutResult | null {
  return useMemo(() => {
    if (!schema || !template) return null;

    let effectiveTemplate = template;
    let autoSwitchedToMultiColumn = false;
    let columns = template.layout.columns;
    let effectivePps = template.layout.scrollSpeed;

    const baseHeight = calcTotalHeight(schema, effectiveTemplate, overrides);

    if (audioDurationSeconds) {
      const requiredPps = baseHeight / audioDurationSeconds;
      if (requiredPps > MAX_PPS && columns < 3) {
        columns = columns === 1 ? 2 : 3;
        autoSwitchedToMultiColumn = true;
        effectiveTemplate = { ...template, layout: { ...template.layout, columns } };
        const newHeight = calcTotalHeight(schema, effectiveTemplate, overrides);
        effectivePps = Math.min(newHeight / audioDurationSeconds, MAX_PPS);
      } else {
        effectivePps = Math.max(Math.min(requiredPps, MAX_PPS), MIN_PPS);
      }
    }

    const finalHeight = calcTotalHeight(schema, effectiveTemplate, overrides);
    let totalDurationSeconds = finalHeight / effectivePps;

    // Adjust duration for non-scroll formats based on item counts (Sync with backend layout.service.ts)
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

    const totalFrames = Math.ceil(totalDurationSeconds * template.layout.fps);
    const chunkCount = Math.max(1, Math.ceil(totalDurationSeconds / CHUNK_DURATION_S));

    return {
      totalHeightPx: finalHeight,
      totalDurationSeconds,
      totalFrames,
      effectivePps,
      columns,
      autoSwitchedToMultiColumn,
      chunkCount,
      chunkDurationSeconds: CHUNK_DURATION_S,
    };
  }, [schema, template, audioDurationSeconds, overrides]);
}
