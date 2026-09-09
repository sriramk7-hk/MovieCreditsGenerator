import type { TemplateObject } from '../types/template.types';

// Shallow-merge helper for nested subobjects: mods wins per-key when defined,
// otherwise the base value is kept. Returns a fresh object.
//
// Skips undefined values on the mods side because `video.templateModifications`
// on the server is a Mongoose subdocument whose schema-defined paths are
// enumerable getters that return `undefined` for unset fields. A naïve
// `{ ...base, ...mods }` would overwrite the base's real values with those
// undefineds and blank out every color/font the user didn't explicitly change.
function mergeObj<T extends Record<string, any> | undefined>(base: T, mods: T): T {
  const out: Record<string, any> = { ...(base ?? {}) };
  if (mods) {
    for (const [k, v] of Object.entries(mods)) {
      if (v !== undefined) out[k] = v;
    }
  }
  return out as T;
}

/**
 * Canonical deep-merge of `templateModifications` onto a base `TemplateObject`.
 *
 * Precedence: modifications win per-key when defined; base fills gaps.
 * - Nested objects (colors, spacing, layout, imageStyle, backdrop, borderOverlay, motion)
 *   merge shallowly per-key so a partial modification doesn't erase sibling keys.
 * - `fonts` merges per-slot (departmentHeader, roleTitle, entryName, characterName),
 *   with each slot merged shallowly.
 * - `ornaments` is an ordered array — modifications replace the whole array wholesale
 *   (arrays don't merge cleanly by index in this domain).
 *
 * Pure — no React, no Node APIs. Runs in browser, server, and Remotion render-engine.
 *
 * This is the single source of truth for "base + modifications = effective template".
 * Server-side snapshot ("save as built-in") and render-engine both call this so
 * their outputs can't diverge.
 */
export function mergeTemplate(
  base: TemplateObject,
  modifications: Partial<TemplateObject> = {},
): TemplateObject {
  const mods = modifications as Partial<TemplateObject>;
  return {
    ...base,
    colors: mergeObj(base.colors, mods.colors as any),
    fonts: {
      departmentHeader: { ...base.fonts.departmentHeader, ...(mods.fonts?.departmentHeader ?? {}) },
      roleTitle:        { ...base.fonts.roleTitle,        ...(mods.fonts?.roleTitle        ?? {}) },
      entryName:        { ...base.fonts.entryName,        ...(mods.fonts?.entryName        ?? {}) },
      characterName:    { ...(base.fonts.characterName ?? {}), ...(mods.fonts?.characterName ?? {}) },
      scriptFonts: mods.fonts?.scriptFonts !== undefined
        ? mods.fonts.scriptFonts
        : base.fonts.scriptFonts,
    },
    layout:     mergeObj(base.layout,     mods.layout as any),
    spacing:    mergeObj(base.spacing,    mods.spacing as any),
    imageStyle: mergeObj(base.imageStyle, mods.imageStyle),
    // Layered cinematic overlays — mods wins wholesale when defined, else base.
    ...(mods.backdrop !== undefined
      ? { backdrop: mergeObj(base.backdrop, mods.backdrop) }
      : base.backdrop !== undefined
        ? { backdrop: base.backdrop }
        : {}),
    ...(mods.borderOverlay !== undefined
      ? { borderOverlay: mergeObj(base.borderOverlay, mods.borderOverlay) as any }
      : base.borderOverlay !== undefined
        ? { borderOverlay: base.borderOverlay }
        : {}),
    // Ornaments is an ordered array — replace wholesale rather than merge by index.
    ...(mods.ornaments !== undefined
      ? { ornaments: mods.ornaments }
      : base.ornaments !== undefined
        ? { ornaments: base.ornaments }
        : {}),
    ...(mods.motion !== undefined
      ? { motion: mergeObj(base.motion, mods.motion) }
      : base.motion !== undefined
        ? { motion: base.motion }
        : {}),
  };
}
