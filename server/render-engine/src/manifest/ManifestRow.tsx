import React from 'react';
import { Role } from '@shared/types/credit.types';
import { TemplateObject } from '@shared/types/template.types';
import { DisplayRow } from '@shared/utils/manifestGrouping';
import { buildOverrideMap, getOverride } from '@shared/utils/resolveOverride';
import { ManifestItemRenderer } from './ManifestItemRenderer';
import { HeroRow } from './HeroRow';
import { HeroMultiscriptRow } from './HeroMultiscriptRow';

// Renders a single DisplayRow.
// Solo  → renders one ManifestItemRenderer with full-width flex basis.
// Group → renders multiple ManifestItemRenderers in a flex row that share width equally.
export interface ManifestRowProps {
  row: DisplayRow;
  template: TemplateObject;
  rolesMap: Map<string, Role>;
  textBlockMap: Map<string, any>;
  overrideMap: ReturnType<typeof buildOverrideMap>;
  renderRoleBlock: (role: Role, roleOverride: ReturnType<typeof getOverride>) => React.ReactNode;
}

export const ManifestRow: React.FC<ManifestRowProps> = ({
  row, template, rolesMap, textBlockMap, overrideMap, renderRoleBlock,
}) => {
  const { spacing } = template;

  if (row.type === 'solo') {
    // Hero variants only make sense as solo rows (they span full width).
    const variant = row.item.rowVariant ?? 'dense';
    if (variant === 'hero') {
      return <HeroRow item={row.item} template={template} rolesMap={rolesMap} />;
    }
    if (variant === 'hero-multiscript') {
      return <HeroMultiscriptRow item={row.item} template={template} rolesMap={rolesMap} />;
    }
    return (
      <ManifestItemRenderer
        item={row.item}
        flexBasis="1 1 100%"
        template={template}
        rolesMap={rolesMap}
        textBlockMap={textBlockMap}
        overrideMap={overrideMap}
        renderRoleBlock={renderRoleBlock}
      />
    );
  }

  // Grouped row — flex container, each child shrinks to 1/n.
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'flex-start',
        width: '100%',
        gap: spacing.entryGap,
        marginBottom: spacing.roleGap,
      }}
    >
      {row.items.map((item) => (
        <ManifestItemRenderer
          key={item.targetId}
          item={item}
          flexBasis="1 1 0"
          template={template}
          rolesMap={rolesMap}
          textBlockMap={textBlockMap}
          overrideMap={overrideMap}
          renderRoleBlock={renderRoleBlock}
        />
      ))}
    </div>
  );
};
