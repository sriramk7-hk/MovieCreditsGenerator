import type { LayoutPresetRecipe } from '../types';
import { newId, defaultLayerOrder } from '../helpers';

// Same gutter anatomy as single-gutter but with a bigger role gap and tighter
// entry gap so a single role with many entries (e.g. Rigging Electricians →
// six names) reads as one "hanging" block. Renderer stacks entries under the
// role natively when `columns:1`.
export const hangingRoleRecipe: LayoutPresetRecipe = ({ currentTemplate }) => {
  const sequences = [
    {
      id: newId(),
      type: 'scroll' as const,
      durationInSeconds: 150,
      label: 'Credits Roll',
    },
  ];
  return {
    sequences,
    layerOrder: defaultLayerOrder(sequences),
    templateModifications: {
      layout: {
        ...currentTemplate.layout,
        columns: 1,
        roleTitlePosition: 'left',
        roleTitleColumnWidth: 45,
      },
      spacing: {
        ...currentTemplate.spacing,
        roleGap: Math.max(currentTemplate.spacing?.roleGap ?? 60, 90),
        entryGap: Math.min(currentTemplate.spacing?.entryGap ?? 18, 12),
      },
    },
  };
};
