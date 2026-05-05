import React from 'react';
import { StyleOverride } from '@shared/types/project.types';
import { getFontFamily } from './FontLoader';
import { resolveStyle } from '@shared/utils/resolveOverride';

interface Props {
  name: string;
  color: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  fontStyle: 'normal' | 'italic';
  textDecoration: 'none' | 'underline' | 'line-through';
  lineHeight: number;
  overrideStyle?: StyleOverride;
}

export const DepartmentHeader: React.FC<Props> = ({
  name, color, fontFamily, fontSize, fontWeight, fontStyle, textDecoration, lineHeight, overrideStyle,
}) => (
  <div
    style={{
      color: resolveStyle(overrideStyle, 'color', color),
      fontSize: resolveStyle(overrideStyle, 'fontSize', fontSize),
      fontWeight: resolveStyle(overrideStyle, 'fontWeight', fontWeight) as number,
      fontFamily: getFontFamily(resolveStyle(overrideStyle, 'fontFamily', fontFamily)),
      fontStyle: resolveStyle(overrideStyle, 'fontStyle', fontStyle),
      textDecoration: resolveStyle(overrideStyle, 'textDecoration', textDecoration),
      letterSpacing: resolveStyle(overrideStyle, 'letterSpacing', 4),
      textTransform: 'uppercase',
      height: lineHeight,
      lineHeight: `${lineHeight}px`,
    }}
  >
    {name}
  </div>
);
