import { useMemo } from 'react';
import type { CreditSchema } from '../types/credit.types';
import type { TemplateObject } from '../types/template.types';

/**
 * Derives a complete template configuration by deeply merging the base template
 * with project-level template modifications found in the current schema.
 */
export function useMergedTemplate(schema: CreditSchema | null, baseTemplate: TemplateObject | null): TemplateObject | null {
  return useMemo(() => {
    if (!baseTemplate) return null;
    const mods = schema?.templateModifications || {};
    return {
      ...baseTemplate,
      colors: { ...baseTemplate.colors, ...mods.colors },
      fonts: {
        departmentHeader: { ...baseTemplate.fonts.departmentHeader, ...mods.fonts?.departmentHeader },
        roleTitle: { ...baseTemplate.fonts.roleTitle, ...mods.fonts?.roleTitle },
        entryName: { ...baseTemplate.fonts.entryName, ...mods.fonts?.entryName },
      },
      layout: { ...baseTemplate.layout, ...mods.layout },
      spacing: { ...baseTemplate.spacing, ...mods.spacing },
    };
  }, [schema?.templateModifications, baseTemplate]);
}
