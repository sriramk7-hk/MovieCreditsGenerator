import { useMemo } from 'react';
import type { TemplateObject } from '../types/template.types';
import { useProjectStore } from '../store/projectStore';

/**
 * Derives a complete template configuration by deeply merging the base template
 * with the active VideoDeliverable's templateModifications from the ProjectStore.
 */
export function useMergedTemplate(baseTemplate: TemplateObject | null): TemplateObject | null {
  const { project, activeVideoId } = useProjectStore();
  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);
  const mods = activeVideo?.templateModifications || {};

  return useMemo(() => {
    if (!baseTemplate) return null;
    return {
      ...baseTemplate,
      colors: { ...baseTemplate.colors, ...mods.colors },
      fonts: {
        departmentHeader: { ...baseTemplate.fonts.departmentHeader, ...mods.fonts?.departmentHeader },
        roleTitle: { ...baseTemplate.fonts.roleTitle, ...mods.fonts?.roleTitle },
        entryName: { ...baseTemplate.fonts.entryName, ...mods.fonts?.entryName },
        characterName: { ...(baseTemplate.fonts.characterName || {}), ...(mods.fonts?.characterName || {}) },
      },
      layout: { ...baseTemplate.layout, ...mods.layout },
      spacing: { ...baseTemplate.spacing, ...mods.spacing },
    };
  }, [mods, baseTemplate]);
}
