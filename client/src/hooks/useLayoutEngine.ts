'use client';

import { useMemo } from 'react';
import type { CreditSchema } from '../types/credit.types';
import type { TemplateObject, LayoutResult } from '../types/template.types';
import type { ElementOverride } from '@shared/types/project.types';
import { calculateLayout } from '@shared/utils/calculateLayout';

/**
 * React hook — wraps the shared pure calculateLayout in useMemo.
 * Recomputes only when schema, template, audio duration, or overrides change.
 */
export function useLayoutEngine(
  schema: CreditSchema | null,
  template: TemplateObject | null,
  audioDurationSeconds?: number,
  overrides?: {
    department: ElementOverride[];
    role: ElementOverride[];
    entry: ElementOverride[];
  }
): LayoutResult | null {
  return useMemo(() => {
    if (!schema || !template) return null;
    return calculateLayout(schema, template, audioDurationSeconds, overrides);
  }, [schema, template, audioDurationSeconds, overrides]);
}
