import type { TemplateObject } from '../types/template.types';

/**
 * Pure deep-merge of templateModifications onto a base template.
 * Fonts are merged per-key so a partial modification (e.g. only roleTitle.size)
 * does not erase sibling keys on that font object.
 * No React, no Node APIs — usable in browser, server, and Remotion render-engine.
 */
export function mergeTemplate(
  base: TemplateObject,
  modifications: Partial<TemplateObject> = {},
): TemplateObject {
  const mods = modifications as any;
  return {
    ...base,
    colors: { ...base.colors, ...(mods.colors || {}) },
    fonts: {
      departmentHeader: { ...base.fonts.departmentHeader, ...(mods.fonts?.departmentHeader || {}) },
      roleTitle:        { ...base.fonts.roleTitle,        ...(mods.fonts?.roleTitle        || {}) },
      entryName:        { ...base.fonts.entryName,        ...(mods.fonts?.entryName        || {}) },
      characterName:    { ...(base.fonts.characterName || {}), ...(mods.fonts?.characterName || {}) },
    },
    layout:     { ...base.layout,            ...(mods.layout     || {}) },
    spacing:    { ...base.spacing,           ...(mods.spacing    || {}) },
    imageStyle: { ...(base.imageStyle || {}), ...(mods.imageStyle || {}) },
  };
}
