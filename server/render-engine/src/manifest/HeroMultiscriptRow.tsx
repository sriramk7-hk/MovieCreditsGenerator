import React from 'react';
import { Img } from 'remotion';
import { ManifestItem } from '@shared/types/project.types';
import { TemplateObject } from '@shared/types/template.types';
import { Role } from '@shared/types/credit.types';
import { buildTextEffectStyle } from '@shared/utils/textEffects';

interface HeroMultiscriptRowProps {
  item: ManifestItem;
  template: TemplateObject;
  rolesMap: Map<string, Role>;
}

// Google Noto family per script code — matches loaders wired in FontLoader.tsx
const SCRIPT_FONT_FAMILY: Record<string, string> = {
  ta: 'Noto Sans Tamil',
  te: 'Noto Sans Telugu',
  hi: 'Noto Sans Devanagari',
  jp: 'Noto Sans JP',
  kr: 'Noto Sans KR',
  zh: 'Noto Sans SC',
  ar: 'Noto Sans Arabic',
};

/**
 * Hero row plus additional script-language labels between the English label and
 * the name — mirrors the reference music-video pattern:
 *   "DOP"         ← English label (roleTitle style)
 *   "ஒளிப்பதிவாளர்"  ← Tamil script (Noto Sans Tamil)
 *   "Niketh Bommi" ← name (big display type)
 */
export const HeroMultiscriptRow: React.FC<HeroMultiscriptRowProps> = ({ item, template, rolesMap }) => {
  const { colors, fonts } = template;
  const role = rolesMap.get(item.targetId.toString());

  const englishLabel = role?.title ?? item.textContent ?? '';
  const nameLine = role
    ? role.entries
        .filter((e: any) => e.itemType !== 'text-block')
        .map((e: any) => (e.characterName ? `${e.name}  ${e.characterName}` : e.name))
        .join(' • ')
    : (item.textContent ?? '');

  const roleTitleBase = buildTextEffectStyle(
    { ...fonts.roleTitle },
    { projectTextColor: colors.roleTitle },
  );
  const entrySize = fonts.entryName.fontSize ?? 38;
  const heroEntryStyle = buildTextEffectStyle(
    { ...fonts.entryName, fontSize: Math.round(entrySize * 2.4), fontWeight: 800 },
    { projectTextColor: colors.entryName },
  );

  const scriptLabels = item.scriptLabels ?? [];

  return (
    <div
      style={{
        flex: '1 1 100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '72px 0 88px',
        textAlign: 'center',
      }}
    >
      {item.ornament?.top ? (
        <Img
          src={item.ornament.top}
          style={{ height: 36, width: 'auto', marginBottom: 12, opacity: 0.9 }}
        />
      ) : null}

      <div
        style={{
          ...roleTitleBase,
          fontSize: (fonts.roleTitle.fontSize ?? 42) * 0.65,
          letterSpacing: 2,
          opacity: 0.9,
          display: 'flex',
          gap: 12,
          alignItems: 'center',
          justifyContent: 'center',
          flexWrap: 'wrap',
        }}
      >
        <span>{englishLabel}</span>
        {scriptLabels.map((sl, idx) => (
          <React.Fragment key={`${sl.language}-${idx}`}>
            {item.ornament?.divider ? (
              <Img src={item.ornament.divider} style={{ height: 16, width: 'auto', opacity: 0.85 }} />
            ) : (
              <span style={{ opacity: 0.5 }}>·</span>
            )}
            <span
              style={{
                fontFamily: SCRIPT_FONT_FAMILY[sl.language] ?? `"${sl.language}", ${fonts.roleTitle.fontFamily ?? 'inherit'}`,
              }}
            >
              {sl.label}
            </span>
          </React.Fragment>
        ))}
      </div>

      <div style={{ ...heroEntryStyle, marginTop: 16 }}>{nameLine}</div>

      {item.ornament?.bottom ? (
        <Img
          src={item.ornament.bottom}
          style={{ height: 28, width: 'auto', marginTop: 20, opacity: 0.85 }}
        />
      ) : null}
    </div>
  );
};
