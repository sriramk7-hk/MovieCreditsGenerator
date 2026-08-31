import type { LayoutPresetRecipe } from '../types';
import type { ManifestItem } from '../../types/project.types';
import { newId, defaultLayerOrder, flattenRoles } from '../helpers';

// Three side-by-side gutter blocks. Same construction as twoUpGutter but with
// triples. Odd-count tails (1 or 2 items in the final group) render at their
// natural share of the row via the manifest renderer's flex:1 items.
export const threeUpGutterRecipe: LayoutPresetRecipe = ({ credit, currentTemplate }) => {
  const roles = flattenRoles(credit);
  const manifest: ManifestItem[] = [];
  let order = 0;
  for (let i = 0; i < roles.length; i += 3) {
    const rowGroup = `trio-${i / 3}`;
    const trio = roles.slice(i, i + 3);
    for (const { role } of trio) {
      manifest.push({
        targetId: String(role._id ?? role.id),
        itemType: 'role',
        order: order++,
        rowGroup,
        rowVariant: 'dense',
      });
    }
  }

  const sequences = [
    {
      id: newId(),
      type: 'scroll' as const,
      durationInSeconds: 75,
      label: 'Credits — Three Up',
      isSelectiveScroll: true,
      renderManifest: manifest,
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
        roleTitleColumnWidth: 50,
      },
    },
  };
};
