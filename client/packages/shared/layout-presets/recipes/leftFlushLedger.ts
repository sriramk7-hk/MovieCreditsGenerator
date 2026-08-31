import type { LayoutPresetRecipe } from '../types';
import type { ManifestItem } from '../../types/project.types';
import type { StyleOverride } from '../../types/project.types';
import { isTextBlock } from '../../types/credit.types';
import { newId, defaultLayerOrder } from '../helpers';

// Left-flush ledger — each department begins with a big left-aligned header,
// then indented role/name gutter pairs underneath. Encoded as a single
// selective scroll whose manifest interleaves text-block (dept header) items
// with role items. Dept headers get a `styleOverride` that forces left-align
// so they escape the standard centered title styling.
export const leftFlushLedgerRecipe: LayoutPresetRecipe = ({ credit, currentTemplate }) => {
  const manifest: ManifestItem[] = [];
  let order = 0;

  if (credit?.departments) {
    const depts = [...credit.departments].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    for (const dept of depts) {
      // Department header as a manifest text-block, styled left-flush + uppercase.
      const deptStyle: StyleOverride = {
        textAlign: 'left',
        textTransform: 'uppercase',
        letterSpacing: 4,
        fontWeight: 700,
      };
      manifest.push({
        targetId: newId(),
        itemType: 'text-block',
        order: order++,
        textContent: dept.name,
        styleOverride: deptStyle,
      });

      const roles = [...(dept.roles ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      for (const item of roles) {
        if (isTextBlock(item)) {
          manifest.push({
            targetId: String(item._id ?? item.id),
            itemType: 'text-block',
            order: order++,
            textContent: item.textContent,
          });
        } else {
          manifest.push({
            targetId: String(item._id ?? item.id),
            itemType: 'role',
            order: order++,
            rowVariant: 'dense',
          });
        }
      }
    }
  }

  const sequences = [
    {
      id: newId(),
      type: 'scroll' as const,
      durationInSeconds: 150,
      label: 'Ledger',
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
        roleTitleColumnWidth: 33,
      },
      spacing: {
        ...currentTemplate.spacing,
        departmentGap: Math.max(currentTemplate.spacing?.departmentGap ?? 0, 60),
      },
    },
  };
};
