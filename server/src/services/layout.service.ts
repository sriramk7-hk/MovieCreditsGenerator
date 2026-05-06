import { CreditSchema } from '../types/credit.types';
import { TemplateObject, LayoutResult } from '../types/template.types';
import { ElementOverride } from '../types/project.types';
import {
  calculateTotalHeight as sharedCalcHeight,
  calculateLayout as sharedCalcLayout,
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
