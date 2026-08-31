import type { LayoutPresetRecipe } from '../types';
import type { CardTextElement, VideoSequence } from '../../types/project.types';
import { newId, defaultLayerOrder, flattenRoles } from '../helpers';

// One centered label-above-name pair per card — cinematic reveal cadence,
// one role at a time. Emits `sequenceOverrides.textElements` (see notes in
// stackedTriad recipe on why cards can't use renderManifest).
//
// Per-pair *stagger* reveal (label appears first, then name) is deferred to
// Phase 2 (needs a new sequence type with per-item entrance timing). This
// preset gives "one role per card" with a fade-in on the whole card as a step.
export const stackedPairColumnRecipe: LayoutPresetRecipe = ({ credit, currentTemplate }) => {
  const roles = flattenRoles(credit);
  const sequences: VideoSequence[] = [];

  const canvasW = currentTemplate.layout?.resolution?.width ?? 1920;
  const canvasH = currentTemplate.layout?.resolution?.height ?? 1080;
  const centerX = canvasW / 2;
  const centerY = canvasH / 2;

  // Scaled up a touch since a single pair has the whole canvas to itself.
  const roleFontSize = Math.round((currentTemplate.fonts?.roleTitle?.fontSize ?? 32) * 1.1);
  const nameFontSize = Math.round((currentTemplate.fonts?.entryName?.fontSize ?? 42) * 1.4);
  const textBlockWidth = Math.min(canvasW - 200, 1200);
  const textBlockLeft = centerX - textBlockWidth / 2;

  if (roles.length === 0) {
    sequences.push({
      id: newId(),
      type: 'card',
      durationInSeconds: 3,
      label: 'Stacked Pair',
    });
  } else {
    for (const { role } of roles) {
      const roleId = String(role._id ?? role.id);
      const textElements: CardTextElement[] = [
        {
          id: newId(),
          text: '',
          roleId,
          isRoleTitle: true,
          x: textBlockLeft,
          y: centerY - roleFontSize - 20,
          width: textBlockWidth,
          textAlign: 'center',
          fontSize: roleFontSize,
          fontWeight: 400,
          textTransform: 'uppercase',
          letterSpacing: 4,
        },
        {
          id: newId(),
          text: '',
          roleId,
          x: textBlockLeft,
          y: centerY + 16,
          width: textBlockWidth,
          textAlign: 'center',
          fontSize: nameFontSize,
          fontWeight: 700,
        },
      ];
      sequences.push({
        id: newId(),
        type: 'card',
        durationInSeconds: 3,
        label: role.title,
        sequenceOverrides: {
          animationType: 'fade',
          animationDurationSec: 0.5,
          textElements,
        },
      });
    }
  }

  return {
    sequences,
    layerOrder: defaultLayerOrder(sequences),
    templateModifications: {},
  };
};
