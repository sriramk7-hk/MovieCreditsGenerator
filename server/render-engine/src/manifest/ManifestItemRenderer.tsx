import React from 'react';
import { Img } from 'remotion';
import { Role } from '@shared/types/credit.types';
import { ManifestItem } from '@shared/types/project.types';
import { TemplateObject } from '@shared/types/template.types';
import { buildOverrideMap, getOverride } from '@shared/utils/resolveOverride';
import { buildTextEffectStyle } from '@shared/utils/textEffects';

// Renders one ManifestItem (role / text-block / image) inside a manifest scroll.
// flexBasis is '1 1 100%' for solo rows and '1 1 0' inside grouped rows.
export interface ManifestItemRendererProps {
  item: ManifestItem;
  flexBasis: string;
  template: TemplateObject;
  rolesMap: Map<string, Role>;
  textBlockMap: Map<string, any>;
  overrideMap: ReturnType<typeof buildOverrideMap>;
  // Role block rendering is delegated back to CreditsRoll's makeRoleBlock closure
  // because it captures defaults (defaultColumns, layout) and shares with the full-scroll path.
  renderRoleBlock: (role: Role, roleOverride: ReturnType<typeof getOverride>) => React.ReactNode;
}

export const ManifestItemRenderer: React.FC<ManifestItemRendererProps> = ({
  item, flexBasis, template, rolesMap, textBlockMap, overrideMap, renderRoleBlock,
}) => {
  const { colors, fonts } = template;
  const idStr = item.targetId.toString();

  if (item.itemType === 'image') {
    if (!item.imageUrl) return null;
    return (
      <div style={{ flex: flexBasis, padding: '20px 0', display: 'flex', justifyContent: 'center' }}>
        <Img
          src={item.imageUrl}
          style={{
            maxWidth: item.imageWidth ?? 600,
            maxHeight: item.imageHeight ?? 400,
            objectFit: (item.imageObjectFit ?? 'contain') as React.CSSProperties['objectFit'],
            borderRadius: item.imageBorderRadius ?? 0,
            opacity: item.imageOpacity ?? 1,
          }}
        />
      </div>
    );
  }

  if (item.itemType === 'text-block') {
    const blk = textBlockMap.get(idStr);
    const textContent = blk?.textContent ?? item.textContent;
    if (textContent === undefined) return null;
    return (
      <div
        style={{
          ...(item.width
            ? { flex: '0 0 auto', width: item.width, marginLeft: 'auto', marginRight: 'auto' }
            : { flex: flexBasis }),
          padding: '12px 0',
          ...buildTextEffectStyle(
            { ...fonts.entryName, ...(blk?.styleOverride ?? {}), ...(item.styleOverride ?? {}) },
            { projectTextColor: colors.entryName },
          ),
        }}
      >
        {textContent}
      </div>
    );
  }

  // role item
  const role = rolesMap.get(idStr);
  if (!role) return null;
  const roleOverride = getOverride(overrideMap, 'role', idStr);
  const block = renderRoleBlock(role, roleOverride);
  if (!block) return null;

  // Constrained-width wrapper (kept identical to existing behavior)
  if (item.width != null) {
    return (
      <div style={{ flex: '0 0 auto', width: item.width, marginLeft: 'auto', marginRight: 'auto' }}>
        {block}
      </div>
    );
  }

  // Inside a grouped row the role block must shrink, so wrap it with the correct flex basis.
  // Outside a group (flexBasis '1 1 100%') the existing makeRoleBlock already sets full width.
  if (flexBasis !== '1 1 100%') {
    return <div style={{ flex: flexBasis, minWidth: 0 }}>{block}</div>;
  }

  return <>{block}</>;
};
