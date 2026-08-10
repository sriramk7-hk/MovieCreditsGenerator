import React from 'react';
import { Img } from 'remotion';
import { ManifestItem } from '@shared/types/project.types';
import { TemplateObject } from '@shared/types/template.types';
import { Role } from '@shared/types/credit.types';
import { buildTextEffectStyle } from '@shared/utils/textEffects';

interface HeroRowProps {
  item: ManifestItem;
  template: TemplateObject;
  rolesMap: Map<string, Role>;
}

/**
 * Single centered role rendered as a large hero title (e.g. "Editing & VFX, Design / Viky Pup").
 * Tiny uppercase label above, big display name below, ornamental divider between,
 * generous vertical padding to match cinema-poster style credits.
 */
export const HeroRow: React.FC<HeroRowProps> = ({ item, template, rolesMap }) => {
  const { colors, fonts } = template;
  const role = rolesMap.get(item.targetId.toString());

  const label = role?.title ?? item.textContent ?? '';
  const nameLine = role
    ? role.entries
        .filter((e: any) => e.itemType !== 'text-block')
        .map((e: any) => (e.characterName ? `${e.name}  ${e.characterName}` : e.name))
        .join(' • ')
    : (item.textContent ?? '');

  const roleTitleStyle = buildTextEffectStyle(
    { ...fonts.roleTitle, textTransform: 'none' },
    { projectTextColor: colors.roleTitle },
  );
  const entrySize = fonts.entryName.fontSize ?? 38;
  const heroEntryStyle = buildTextEffectStyle(
    { ...fonts.entryName, fontSize: Math.round(entrySize * 2.4), fontWeight: 800 },
    { projectTextColor: colors.entryName },
  );

  return (
    <div
      style={{
        flex: '1 1 100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '80px 0 96px',
        textAlign: 'center',
      }}
    >
      {item.ornament?.top ? (
        <Img
          src={item.ornament.top}
          style={{ height: 40, width: 'auto', marginBottom: 16, opacity: 0.9 }}
        />
      ) : null}

      <div style={{ ...roleTitleStyle, letterSpacing: 2, fontSize: (fonts.roleTitle.fontSize ?? 42) * 0.7, opacity: 0.9 }}>
        {label}
      </div>

      {item.ornament?.divider ? (
        <Img
          src={item.ornament.divider}
          style={{ height: 20, width: 'auto', marginTop: 12, marginBottom: 20, opacity: 0.9 }}
        />
      ) : (
        <div
          style={{
            height: 2,
            width: 80,
            background: colors.roleTitle,
            opacity: 0.4,
            margin: '14px 0 20px',
          }}
        />
      )}

      <div style={heroEntryStyle}>{nameLine}</div>

      {item.ornament?.bottom ? (
        <Img
          src={item.ornament.bottom}
          style={{ height: 32, width: 'auto', marginTop: 24, opacity: 0.85 }}
        />
      ) : null}
    </div>
  );
};
