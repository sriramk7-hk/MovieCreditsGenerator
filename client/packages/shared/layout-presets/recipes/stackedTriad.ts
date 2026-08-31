import type { LayoutPresetRecipe } from '../types';
import type { CardTextElement, VideoSequence } from '../../types/project.types';
import { newId, defaultLayerOrder, flattenRoles } from '../helpers';

// Three label-above-name pairs arranged in a single horizontal row per card.
// Card sequences render via CardSegment (server/render-engine/src/compositions/
// SequenceComposition.tsx:CardSegment), which reads `sequenceOverrides.textElements`
// with absolute positioning — NOT renderManifest. So this recipe emits positioned
// CardTextElement items that reference roles by `roleId` (the renderer resolves
// role.title / entry.names via resolveTextContent).
//
// Emits one 6-second card per triad of roles. Odd tails render at natural
// centered positions (1 or 2 items per final card).
export const stackedTriadRecipe: LayoutPresetRecipe = ({ credit, currentTemplate }) => {
  const roles = flattenRoles(credit);
  const sequences: VideoSequence[] = [];

  const canvasW = currentTemplate.layout?.resolution?.width ?? 1920;
  const canvasH = currentTemplate.layout?.resolution?.height ?? 1080;
  const centerY = canvasH / 2;

  const roleFontSize = currentTemplate.fonts?.roleTitle?.fontSize ?? 32;
  const nameFontSize = currentTemplate.fonts?.entryName?.fontSize ?? 42;

  if (roles.length === 0) {
    sequences.push({
      id: newId(),
      type: 'card',
      durationInSeconds: 6,
      label: 'Stacked Triad',
    });
  } else {
    let cardIdx = 0;
    for (let i = 0; i < roles.length; i += 3) {
      const trio = roles.slice(i, i + 3);
      // Position columns evenly across the canvas — each column is centered
      // within its 1/N slice. Column width is used for text wrapping so long
      // names break inside the column rather than overflowing the next one.
      const columnW = Math.floor(canvasW / trio.length);
      const columnGap = 40;
      const usableW = columnW - columnGap;

      const textElements: CardTextElement[] = [];
      trio.forEach(({ role }, colIdx) => {
        const columnCenterX = colIdx * columnW + columnW / 2;
        const columnLeftX = columnCenterX - usableW / 2;

        // Role label: sits above center, centered horizontally within its column.
        textElements.push({
          id: newId(),
          text: '',
          roleId: String(role._id ?? role.id),
          isRoleTitle: true,
          x: columnLeftX,
          y: centerY - roleFontSize - 12,
          width: usableW,
          textAlign: 'center',
          fontSize: roleFontSize,
          fontWeight: 400,
        });
        // Name(s): sits below center, centered horizontally within its column.
        textElements.push({
          id: newId(),
          text: '',
          roleId: String(role._id ?? role.id),
          x: columnLeftX,
          y: centerY + 16,
          width: usableW,
          textAlign: 'center',
          fontSize: nameFontSize,
          fontWeight: 700,
        });
      });

      sequences.push({
        id: newId(),
        type: 'card',
        durationInSeconds: 6,
        label: `Stacked Triad ${cardIdx + 1}`,
        sequenceOverrides: {
          animationType: 'fade',
          animationDurationSec: 0.6,
          textElements,
        },
      });
      cardIdx++;
    }
  }

  return {
    sequences,
    layerOrder: defaultLayerOrder(sequences),
    templateModifications: {},
  };
};
