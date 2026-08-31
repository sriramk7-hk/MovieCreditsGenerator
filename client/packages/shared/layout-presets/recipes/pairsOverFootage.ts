import type { LayoutPresetRecipe } from '../types';
import type { ManifestItem } from '../../types/project.types';
import { newId, defaultLayerOrder, flattenRoles } from '../helpers';

// Split-screen with `position:'bottom'` — top ~65% is footage area (kept empty
// so the user can drop b-roll later), bottom ~35% runs a compressed selective
// scroll of the first 3-6 roles as two-up gutter pairs.
//
// We intentionally don't seed a background freeElement here — a placeholder
// image URL would be a lie, and an empty backdrop still validates. The user
// drags footage into the top panel from the assets picker.
export const pairsOverFootageRecipe: LayoutPresetRecipe = ({ credit, currentTemplate }) => {
  const roles = flattenRoles(credit).slice(0, 6);
  const manifest: ManifestItem[] = [];
  let order = 0;
  for (let i = 0; i < roles.length; i += 2) {
    const rowGroup = `row-${i / 2}`;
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
      type: 'split-screen' as const,
      durationInSeconds: 30,
      label: 'Pairs Over Footage',
      isSelectiveScroll: true,
      renderManifest: manifest,
      splitScreenConfig: {
        position: 'bottom' as const,
        brollRatio: 0.65,
      },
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
