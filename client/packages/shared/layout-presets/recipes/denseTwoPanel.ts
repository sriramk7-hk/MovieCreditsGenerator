import type { LayoutPresetRecipe } from '../types';
import { newId, defaultLayerOrder } from '../helpers';

// Two independent gutter columns rendered as a vertical split-screen —
// left half and right half each running credits at reduced font size. The
// split-screen sequence type is native and already halves the canvas; we
// down-size the entry fonts via templateModifications so the density
// matches the "wall of names" reference.
export const denseTwoPanelRecipe: LayoutPresetRecipe = ({ currentTemplate }) => {
  const sequences = [
    {
      id: newId(),
      type: 'split-screen' as const,
      durationInSeconds: 90,
      label: 'Dense Two-Panel Wall',
      splitScreenConfig: {
        position: 'left' as const,
        brollRatio: 0.5,
      },
    },
  ];

  const currentFonts = currentTemplate.fonts;
  const shrink = (px: number | null | undefined, min: number): number | undefined =>
    typeof px === 'number' ? Math.max(min, Math.round(px * 0.7)) : undefined;

  return {
    sequences,
    layerOrder: defaultLayerOrder(sequences),
    templateModifications: {
      layout: {
        ...currentTemplate.layout,
        columns: 1,
        roleTitlePosition: 'left',
        roleTitleColumnWidth: 55,
      },
      fonts: {
        ...currentFonts,
        entryName: {
          ...(currentFonts.entryName ?? {}),
          fontSize: shrink(currentFonts.entryName?.fontSize, 18),
        },
        roleTitle: {
          ...(currentFonts.roleTitle ?? {}),
          fontSize: shrink(currentFonts.roleTitle?.fontSize, 16),
        },
      },
      spacing: {
        ...currentTemplate.spacing,
        entryGap: 6,
        roleGap: 24,
      },
    },
  };
};
