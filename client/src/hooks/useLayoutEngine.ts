'use client';

import { useMemo } from 'react';
import type { CreditSchema } from '../types/credit.types';
import type { TemplateObject, LayoutResult } from '../types/template.types';
import type { ElementOverride, VideoSequence, FreeElement } from '@shared/types/project.types';
import { calculateLayout, calculateFramesForSequences, LAYOUT_CHUNK_DURATION_SECONDS } from '@shared/utils/calculateLayout';

/**
 * React hook — wraps the shared pure calculateLayout in useMemo.
 * When sequences are provided and non-empty, derives layout from their total duration instead.
 */
export function useLayoutEngine(
  schema: CreditSchema | null,
  template: TemplateObject | null,
  audioDurationSeconds?: number,
  overrides?: {
    department: ElementOverride[];
    role: ElementOverride[];
    entry: ElementOverride[];
  },
  sequences?: VideoSequence[],
  freeElements?: FreeElement[],
): LayoutResult | null {
  return useMemo(() => {
    if (!template) return null;

    if (sequences && sequences.length > 0) {
      const { totalDurationSeconds, totalFrames } = calculateFramesForSequences(sequences, template.layout.fps, freeElements);
      return {
        totalHeightPx: 0,
        totalDurationSeconds,
        totalFrames,
        effectivePps: 0,
        columns: 1,
        autoSwitchedToMultiColumn: false,
        chunkCount: Math.max(1, Math.ceil(totalDurationSeconds / LAYOUT_CHUNK_DURATION_SECONDS)),
        chunkDurationSeconds: LAYOUT_CHUNK_DURATION_SECONDS,
      };
    }

    if (!schema) return null;
    return calculateLayout(schema, template, audioDurationSeconds, overrides);
  }, [schema, template, audioDurationSeconds, overrides, sequences, freeElements]);
}
