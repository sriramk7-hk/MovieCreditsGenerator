import React from 'react';
import { CreditEntry as CreditEntryType } from '@shared/types/credit.types';
import { StyleOverride } from '@shared/types/project.types';
import { getFontFamily } from './FontLoader';
import { fontWeightToNumber } from '@shared/utils/resolveOverride';

interface Props {
  entry: CreditEntryType;
  color: string;
  lineHeight: number;
  entryGap: number;
  fontFamily: string;
  defaultFontSize: number;
  overrideStyle?: StyleOverride;
}

export const CreditEntry: React.FC<Props> = ({ entry, color, lineHeight, entryGap, fontFamily, defaultFontSize, overrideStyle }) => {
  const override = overrideStyle ?? {};

  return (
    <div
      style={{
        color: color,
        fontSize: override.fontSize ?? defaultFontSize,
        fontWeight: fontWeightToNumber(override.fontWeight),
        fontFamily: getFontFamily(override.fontFamily ?? fontFamily),
        letterSpacing: override.letterSpacing ?? 1,
        textTransform: override.textTransform ?? 'none',
        lineHeight: `${lineHeight}px`,
        height: `${lineHeight}px`,
        marginBottom: `${entryGap}px`,
        ...(override.isHighlighted && { textShadow: `0 0 8px ${color}` }),
      }}
    >
      {entry.name}
      {entry.note && (
        <span style={{ fontSize: 16, opacity: 0.6, marginLeft: 8 }}>({entry.note})</span>
      )}
    </div>
  );
};
