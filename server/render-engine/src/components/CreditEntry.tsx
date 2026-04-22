import React from 'react';
import { CreditEntry as CreditEntryType } from '../../../../shared/types/credit.types';

interface Props {
  entry: CreditEntryType;
  color: string;
  lineHeight: number;
  entryGap: number;
  fontFamily: string;
}

import { getFontFamily } from './FontLoader';

export const CreditEntry: React.FC<Props> = ({ entry, color, lineHeight, entryGap, fontFamily }) => {
  const override = entry.styleOverride ?? {};

  return (
    <div
      style={{
        color: override.color ?? color,
        fontSize: override.fontSize ?? 24,
        fontWeight: override.fontWeight === 'bold' ? 700 : override.fontWeight === 'light' ? 300 : 400,
        fontFamily: getFontFamily(override.fontFamily ?? fontFamily),
        letterSpacing: override.letterSpacing ?? 1,
        textTransform: override.textTransform ?? 'none',
        lineHeight: `${lineHeight}px`,
        height: `${lineHeight}px`,
        marginBottom: `${entryGap}px`,
        ...(override.isHighlighted && { textShadow: `0 0 8px ${override.color ?? color}` }),
      }}
    >
      {entry.name}
      {entry.note && (
        <span style={{ fontSize: 16, opacity: 0.6, marginLeft: 8 }}>({entry.note})</span>
      )}
    </div>
  );
};
