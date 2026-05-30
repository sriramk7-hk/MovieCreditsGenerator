import React from 'react';
import { Img } from 'remotion';
import { CreditEntry as CreditEntryType } from '@shared/types/credit.types';
import { StyleOverride } from '@shared/types/project.types';
import { ImageStyleConfig } from '@shared/types/template.types';
import { getFontFamily } from './FontLoader';
import { fontWeightToNumber } from '@shared/utils/resolveOverride';
import { buildTextEffectStyle } from '@shared/utils/textEffects';

interface Props {
  entry: CreditEntryType;
  color: any,
  lineHeight: number;
  entryGap: number;
  templateFonts: any;

  overrideStyle?: StyleOverride;
  wrapperStyle?: React.CSSProperties;


  characterPosition?: 'left' | 'right';
  imageStyle?: ImageStyleConfig;
  isTitleLeft?: boolean;
}

const alignToJustify = (align: string | undefined): React.CSSProperties['justifyContent'] => {
  if (align === 'left') return 'flex-start';
  if (align === 'right') return 'flex-end';
  return 'center';
};

export const CreditEntry: React.FC<Props> = ({
  entry, color = {}, lineHeight, entryGap,
  overrideStyle, wrapperStyle, templateFonts = {},
  characterPosition = 'right', imageStyle, isTitleLeft = false
}) => {
  const override = overrideStyle ?? {};

  const entryJustify = isTitleLeft ? 'flex-start' : alignToJustify(override.textAlign);

  const baseEntryStyle = {
    lineHeight: `${lineHeight}px`,
    height: entry.type === 'image' ? 'auto' : `${lineHeight}px`,
    marginBottom: `${entryGap}px`,
    display: 'flex',
    justifyContent: entryJustify,
    alignItems: 'baseline',
    ...wrapperStyle,
  }

  const charStyle = {
    ...buildTextEffectStyle({ ...(templateFonts.characterName || templateFonts.entryName), ...override }, {
      projectTextColor: color?.characterName
    }),
  };

  const entryStyle = {
    ...baseEntryStyle,
    ...buildTextEffectStyle({ ...templateFonts.entryName, ...override }, {
      projectTextColor: color?.entryName
    }),
  }

  if (entry.type === 'image' && entry.imageUrl) {
    return (
      <div style={baseEntryStyle}>
        <Img
          src={entry.imageUrl}
          style={{
            maxWidth: override.imageMaxWidth ?? imageStyle?.maxWidth ?? 200,
            maxHeight: override.imageMaxHeight ?? imageStyle?.maxHeight ?? 200,
            borderRadius: override.imageBorderRadius ?? imageStyle?.borderRadius ?? 0,
            opacity: override.imageOpacity ?? imageStyle?.opacity ?? 1,
            objectFit: (override.imageObjectFit ?? imageStyle?.objectFit ?? 'contain') as React.CSSProperties['objectFit'],
            display: 'block',
            margin: `${imageStyle?.marginTop ?? 0}px auto ${imageStyle?.marginBottom ?? 0}px`,
          }}
        />
      </div>
    );
  }

  return (
    <div style={entryStyle}>
        <>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: entryJustify, gap: 12 }}>
            {characterPosition === 'left' && entry.characterName && (() => {
              return <span style={charStyle}>{entry.characterName}</span>;
            })()}

            <span>{entry.name}</span>

            {characterPosition === 'right' && entry.characterName && (() => {
              return <span style={charStyle}>{entry.characterName}</span>;
            })()}
          </div>
          {entry.note && (
            <span style={{ fontSize: 16, opacity: 0.6, marginLeft: 8 }}>({entry.note})</span>
          )}
        </>
    </div>
  );
};
