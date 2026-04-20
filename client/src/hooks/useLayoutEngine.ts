'use client';

import { useMemo } from 'react';
import type { CreditSchema } from '../types/credit.types';
import type { TemplateObject, LayoutResult } from '../types/template.types';

const MIN_PPS = 20;
const MAX_PPS = 120;
const CHUNK_DURATION_S = 60;

function calcTotalHeight(schema: CreditSchema, template: TemplateObject): number {
  const { spacing, layout } = template;
  let h = spacing.topPadding + spacing.bottomPadding;

  for (const dept of schema.departments) {
    h += spacing.departmentGap + spacing.lineHeight;
    for (const role of dept.roles) {
      h += spacing.roleGap + spacing.lineHeight;
      const rowCount = Math.ceil(role.entries.length / layout.columns);
      h += rowCount * (spacing.lineHeight + spacing.entryGap);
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
  audioDurationSeconds?: number
): LayoutResult | null {
  return useMemo(() => {
    if (!schema || !template) return null;

    let effectiveTemplate = template;
    let autoSwitchedToMultiColumn = false;
    let columns = template.layout.columns;
    let effectivePps = template.layout.scrollSpeed;

    const baseHeight = calcTotalHeight(schema, effectiveTemplate);

    if (audioDurationSeconds) {
      const requiredPps = baseHeight / audioDurationSeconds;
      if (requiredPps > MAX_PPS && columns < 3) {
        columns = columns === 1 ? 2 : 3;
        autoSwitchedToMultiColumn = true;
        effectiveTemplate = { ...template, layout: { ...template.layout, columns } };
        const newHeight = calcTotalHeight(schema, effectiveTemplate);
        effectivePps = Math.min(newHeight / audioDurationSeconds, MAX_PPS);
      } else {
        effectivePps = Math.max(Math.min(requiredPps, MAX_PPS), MIN_PPS);
      }
    }

    const finalHeight = calcTotalHeight(schema, effectiveTemplate);
    const totalDurationSeconds = finalHeight / effectivePps;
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
  }, [schema, template, audioDurationSeconds]);
}
