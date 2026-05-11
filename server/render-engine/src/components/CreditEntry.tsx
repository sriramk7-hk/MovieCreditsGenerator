import React from 'react';
import { CreditEntry as CreditEntryType } from '@shared/types/credit.types';
import { StyleOverride } from '@shared/types/project.types';
import { ImageStyleConfig } from '@shared/types/template.types';
import { getFontFamily } from './FontLoader';
import { fontWeightToNumber } from '@shared/utils/resolveOverride';

interface Props {
  entry: CreditEntryType;
  color: string;
  lineHeight: number;
  entryGap: number;
  fontFamily: string;
  defaultFontSize: number;
  defaultFontStyle?: 'normal' | 'italic';
  defaultTextDecoration?: 'none' | 'underline' | 'line-through';
  defaultDecorationStyle?: 'solid' | 'dashed' | 'dotted' | 'wavy' | 'double';
  defaultDecorationColor?: string;
  defaultDecorationThickness?: number;
  defaultDecorationOffset?: number;
  overrideStyle?: StyleOverride;
  wrapperStyle?: React.CSSProperties;
  characterColor?: string;
  characterFontFamily?: string;
  characterFontSize?: number;
  characterFontStyle?: string;
  characterFontWeight?: number;
  characterTextDecoration?: 'none' | 'underline' | 'line-through';
  fontWeight?: number;
  characterPosition?: 'left' | 'right';
  imageStyle?: ImageStyleConfig;
  isTitleLeft?: boolean;
}

export const CreditEntry: React.FC<Props> = ({
  entry, color, lineHeight, entryGap, fontFamily, defaultFontSize,
  defaultFontStyle = 'normal', defaultTextDecoration = 'none',
  defaultDecorationStyle, defaultDecorationColor, defaultDecorationThickness, defaultDecorationOffset,
  overrideStyle, wrapperStyle, characterColor, characterFontFamily, fontWeight,
  characterFontSize, characterFontStyle, characterFontWeight, characterTextDecoration = 'none',
  characterPosition = 'right', imageStyle, isTitleLeft = false
}) => {
  const override = overrideStyle ?? {};

  return (
    <div
      style={{
        color: color,
        fontSize: override.fontSize ?? defaultFontSize,
        fontWeight: fontWeightToNumber(override.fontWeight) || fontWeight,
        fontFamily: getFontFamily(override.fontFamily ?? fontFamily),
        fontStyle: override.fontStyle ?? defaultFontStyle,
        textDecoration: override.textDecoration ?? defaultTextDecoration,
        textDecorationStyle: (override.textDecorationStyle ?? defaultDecorationStyle) as React.CSSProperties['textDecorationStyle'],
        textDecorationColor: override.textDecorationColor ?? defaultDecorationColor,
        textDecorationThickness: override.textDecorationThickness ?? defaultDecorationThickness,
        textUnderlineOffset: override.underlineOffset ?? defaultDecorationOffset,
        letterSpacing: override.letterSpacing ?? 1,
        textTransform: override.textTransform ?? 'none',
        lineHeight: `${lineHeight}px`,
        height: entry.type === 'image' ? 'auto' : `${lineHeight}px`,
        marginBottom: `${entryGap}px`,
        display: 'flex',
        justifyContent: isTitleLeft ? "flex-start" : 'center',
        alignItems: 'baseline',
        ...(override.isHighlighted && { textShadow: `0 0 8px ${color}` }),
        ...wrapperStyle,
      }}
    >
      {entry.type === 'image' && entry.imageUrl ? (
        <img
          src={entry.imageUrl}
          alt={entry.name || ''}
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
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 12 }}>
            {characterPosition === 'left' && entry.characterName && (
              <span style={{
                color: characterColor || color,
                fontFamily: getFontFamily(characterFontFamily || fontFamily),
                fontSize: characterFontSize || defaultFontSize,
                fontStyle: characterFontStyle || 'italic',
                fontWeight: characterFontWeight || fontWeightToNumber(override.fontWeight) || fontWeight,
                textDecoration: characterTextDecoration,
              }}>
                {entry.characterName}
              </span>
            )}

            <span style={{
              fontStyle: override.fontStyle ?? defaultFontStyle,
              textDecoration: override.textDecoration ?? defaultTextDecoration,
            }}>{entry.name}</span>

            {characterPosition === 'right' && entry.characterName && (
              <span style={{
                color: characterColor || color,
                fontFamily: getFontFamily(characterFontFamily || fontFamily),
                fontSize: characterFontSize || defaultFontSize,
                fontStyle: characterFontStyle || 'italic',
                fontWeight: characterFontWeight || fontWeightToNumber(override.fontWeight) || fontWeight,
                textDecoration: characterTextDecoration,
              }}>
                {entry.characterName}
              </span>
            )}
          </div>
          {entry.note && (
            <span style={{ fontSize: 16, opacity: 0.6, marginLeft: 8 }}>({entry.note})</span>
          )}
        </>
      )}
    </div>
  );
};
