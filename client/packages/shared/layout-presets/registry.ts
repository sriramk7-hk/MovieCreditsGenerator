import type { LayoutPresetId, LayoutPresetSpec } from './types';

import { singleGutterRecipe } from './recipes/singleGutter';
import { hangingRoleRecipe } from './recipes/hangingRole';
import { twoUpGutterRecipe } from './recipes/twoUpGutter';
import { threeUpGutterRecipe } from './recipes/threeUpGutter';
import { leftFlushLedgerRecipe } from './recipes/leftFlushLedger';
import { denseTwoPanelRecipe } from './recipes/denseTwoPanel';
import { pairsOverFootageRecipe } from './recipes/pairsOverFootage';
import { stackedTriadRecipe } from './recipes/stackedTriad';
import { stackedPairColumnRecipe } from './recipes/stackedPairColumn';

// Public registry consumed by the picker UI and the store action. Adding a
// new preset requires: entry here + recipe file + `LayoutPresetId` union
// update in `./types.ts` + thumbnail under `/public/layout-presets/`.
export const LAYOUT_PRESETS: Record<LayoutPresetId, LayoutPresetSpec> = {
  'single-gutter': {
    id: 'single-gutter',
    name: 'Single Gutter',
    description: 'One centered role|name column. The classic cinematic scroll.',
    thumbnail: '/layout-presets/single-gutter.png',
    aspect: 'any',
    category: 'scroll',
    recipe: singleGutterRecipe,
  },
  'hanging-role': {
    id: 'hanging-role',
    name: 'Hanging Role',
    description: 'Role label with a long list of names stacked beneath it.',
    thumbnail: '/layout-presets/hanging-role.png',
    aspect: 'any',
    category: 'scroll',
    recipe: hangingRoleRecipe,
  },
  'two-up-gutter': {
    id: 'two-up-gutter',
    name: 'Two-Up Gutter (Cast)',
    description: 'Two gutter blocks side-by-side. Great for cast pairs.',
    thumbnail: '/layout-presets/two-up-gutter.png',
    aspect: 'landscape',
    category: 'scroll',
    recipe: twoUpGutterRecipe,
  },
  'three-up-gutter': {
    id: 'three-up-gutter',
    name: 'Three-Up Gutter',
    description: 'Three gutter blocks side-by-side. Dense reading, wide canvas.',
    thumbnail: '/layout-presets/three-up-gutter.png',
    aspect: 'landscape',
    category: 'scroll',
    recipe: threeUpGutterRecipe,
  },
  'left-flush-ledger': {
    id: 'left-flush-ledger',
    name: 'Left-Flush Ledger',
    description: 'Big left-aligned department headers with indented role|name pairs.',
    thumbnail: '/layout-presets/left-flush-ledger.png',
    aspect: 'any',
    category: 'scroll',
    recipe: leftFlushLedgerRecipe,
  },
  'dense-two-panel': {
    id: 'dense-two-panel',
    name: 'Dense Two-Panel Wall',
    description: 'Split-screen wall of small type — end-of-film crew density.',
    thumbnail: '/layout-presets/dense-two-panel.png',
    aspect: 'landscape',
    category: 'scroll',
    recipe: denseTwoPanelRecipe,
  },
  'pairs-over-footage': {
    id: 'pairs-over-footage',
    name: 'Pairs Over Footage',
    description: 'Compressed role pairs anchored to the bottom; top area reserved for footage.',
    thumbnail: '/layout-presets/pairs-over-footage.png',
    aspect: 'landscape',
    category: 'scroll',
    recipe: pairsOverFootageRecipe,
  },
  'stacked-triad': {
    id: 'stacked-triad',
    name: 'Stacked Triad',
    description: 'Three centered label|name pairs per card, arranged horizontally.',
    thumbnail: '/layout-presets/stacked-triad.png',
    aspect: 'any',
    category: 'card',
    recipe: stackedTriadRecipe,
  },
  'stacked-pair-column': {
    id: 'stacked-pair-column',
    name: 'Stacked Pair — Column',
    description: 'One label|name per card, revealed in sequence. Cinematic reveal.',
    thumbnail: '/layout-presets/stacked-pair-column.png',
    aspect: 'any',
    category: 'card',
    recipe: stackedPairColumnRecipe,
  },
};

// Ordered array for UI iteration (Object.values order isn't guaranteed by spec).
export const LAYOUT_PRESET_ORDER: LayoutPresetId[] = [
  'single-gutter',
  'hanging-role',
  'two-up-gutter',
  'three-up-gutter',
  'left-flush-ledger',
  'dense-two-panel',
  'pairs-over-footage',
  'stacked-triad',
  'stacked-pair-column',
];

export function getLayoutPreset(id: LayoutPresetId): LayoutPresetSpec {
  return LAYOUT_PRESETS[id];
}
