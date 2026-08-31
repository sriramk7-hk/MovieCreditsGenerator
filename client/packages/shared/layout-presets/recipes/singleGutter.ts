import type { LayoutPresetRecipe } from '../types';
import { newId, defaultLayerOrder } from '../helpers';

// Single vertical gutter with roles right-aligned in the left column and names
// left-aligned in the right column. Uses the native `roleTitlePosition:'left'`
// rendering path — no renderManifest scaffolding needed; the full dept loop
// walks the credit schema at render time.
export const singleGutterRecipe: LayoutPresetRecipe = ({ currentTemplate }) => {
  const sequences = [
    {
      id: newId(),
      type: 'scroll' as const,
      durationInSeconds: 120,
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
        roleTitleColumnWidth: 40,
      },
    },
  };
};
