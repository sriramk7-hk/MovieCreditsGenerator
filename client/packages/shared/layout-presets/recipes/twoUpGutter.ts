import type { LayoutPresetRecipe } from '../types';
import type { ManifestItem } from '../../types/project.types';
import { newId, defaultLayerOrder, flattenRoles } from '../helpers';

// Two side-by-side gutter blocks (four visual columns: role|name|role|name).
// Pairs adjacent roles from the credit into a shared `rowGroup: 'pair-N'` so
// the manifest renderer lays them out side-by-side. Renderer inside each cell
// uses `roleTitlePosition:'left'` to draw the intra-cell gutter.
//
// Odd role counts: the last role renders solo in its own rowGroup — the
// manifest renderer downgrades single-item groups to full-width solos (see
// `manifestGrouping.ts:28`), so the tail sits centered on its own row.
export const twoUpGutterRecipe: LayoutPresetRecipe = ({ credit, currentTemplate }) => {
  const roles = flattenRoles(credit);
  const manifest: ManifestItem[] = [];
  let order = 0;
  for (let i = 0; i < roles.length; i += 2) {
    const rowGroup = `pair-${i / 2}`;
    const pair = roles.slice(i, i + 2);
    for (const { role } of pair) {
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
      durationInSeconds: 90,
      label: 'Cast — Two Up',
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
        roleTitleColumnWidth: 45,
      },
    },
  };
};
