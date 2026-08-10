import { CreditSchema } from '../types/credit.types';
import { TemplateObject, LayoutResult } from '../types/template.types';
import { ElementOverride, VideoSequence, FreeElement } from '../types/project.types';
import {
  calculateTotalHeight as sharedCalcHeight,
  calculateLayout as sharedCalcLayout,
  calculateFramesForSequences,
  LAYOUT_CHUNK_DURATION_SECONDS,
} from '@shared/utils/calculateLayout';

// Allow the chunk duration to be tuned per-environment
const CHUNK_DURATION_SECONDS = Number(
  process.env.RENDER_CHUNK_DURATION_SECONDS ?? LAYOUT_CHUNK_DURATION_SECONDS,
);

export function calculateTotalHeight(
  schema: CreditSchema,
  template: TemplateObject,
  overrides?: {
    department?: ElementOverride[];
    role?: ElementOverride[];
    entry?: ElementOverride[];
  }
): number {
  return sharedCalcHeight(schema, template, overrides);
}

/**
 * Layout result for a sequence-based video — duration is max(startTime+duration)
 * across sequences AND overlays (freeElements). totalHeightPx and effectivePps
 * are not meaningful in this mode.
 */
export function calculateSequenceLayout(
  sequences: VideoSequence[],
  fps: number,
  freeElements?: FreeElement[],
): LayoutResult {
  const { totalDurationSeconds, totalFrames } = calculateFramesForSequences(sequences, fps, freeElements);
  return {
    totalHeightPx: 0,
    totalDurationSeconds,
    totalFrames,
    effectivePps: 0,
    columns: 1,
    autoSwitchedToMultiColumn: false,
    chunkCount: Math.max(1, Math.ceil(totalDurationSeconds / CHUNK_DURATION_SECONDS)),
    chunkDurationSeconds: CHUNK_DURATION_SECONDS,
  };
}

export function calculateLayout(
  schema: CreditSchema,
  template: TemplateObject,
  targetAudioDurationSeconds?: number,
  overrides?: {
    department?: ElementOverride[];
    role?: ElementOverride[];
    entry?: ElementOverride[];
  }
): LayoutResult {
  return sharedCalcLayout(schema, template, targetAudioDurationSeconds, overrides, CHUNK_DURATION_SECONDS);
}

/**
 * Scale font sizes automatically by role hierarchy.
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
