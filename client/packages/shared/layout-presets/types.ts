import type {
  VideoDeliverable,
  VideoSequence,
} from '../types/project.types';
import type { TemplateObject } from '../types/template.types';
import type { CreditSchema } from '../types/credit.types';

// All Phase-1 preset ids. Adding a new id here must be paired with a recipe
// registration in `./registry.ts`. The three Phase-2 ids intentionally omitted:
//   'dept-name-grid'   → needs columns:4 in the renderer
//   'portrait-reflow'  → needs per-sequence layout override
//   'stagger-reveal'   → needs a new sequence type with per-item entrance timing
export type LayoutPresetId =
  | 'single-gutter'
  | 'hanging-role'
  | 'two-up-gutter'
  | 'three-up-gutter'
  | 'left-flush-ledger'
  | 'dense-two-panel'
  | 'pairs-over-footage'
  | 'stacked-triad'
  | 'stacked-pair-column';

// Inputs a recipe receives. `currentTemplate` is already merged (base + mods),
// so recipes can read the effective values (columns/fps/resolution/etc.) without
// re-invoking `mergeTemplate` themselves.
export interface LayoutRecipeInput {
  credit: CreditSchema | null;
  currentVideo: Pick<
    VideoDeliverable,
    'sequences' | 'freeElements' | 'layerOrder' | 'templateModifications' | 'baseTemplateId'
  >;
  currentTemplate: TemplateObject;
}

// Wholesale composition payload — the caller (store action `applyLayoutPresetToActiveVideo`)
// writes these three fields onto the active video and normalizes the timeline.
// Overrides (department/role/entry) are always cleared on preset apply since a
// preset re-authors the composition from the credit schema; keeping stale
// overrides would target roles the new sequences no longer reference.
export interface LayoutRecipeOutput {
  sequences: VideoSequence[];
  layerOrder: string[][];
  templateModifications: Partial<TemplateObject>;
}

export type LayoutPresetRecipe = (input: LayoutRecipeInput) => LayoutRecipeOutput;

export interface LayoutPresetSpec {
  id: LayoutPresetId;
  name: string;
  description: string;
  // Path under /public served by Next static — e.g. '/layout-presets/single-gutter.png'.
  thumbnail: string;
  // Reserved — retained for future filtering; no current UI consumer.
  aspect: 'landscape' | 'portrait' | 'any';
  // Picker grouping. 'scroll' = credits roll continuously (incl. split-screen);
  // 'card' = discrete cards cut in sequence.
  category: 'scroll' | 'card';
  recipe: LayoutPresetRecipe;
}
