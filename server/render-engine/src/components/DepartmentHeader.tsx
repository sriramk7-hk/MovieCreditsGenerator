import React from 'react';

interface Props {
  name: string;
  color: string;
  fontFamily: string;
  lineHeight: number;
}

import { getFontFamily } from './FontLoader';

export const DepartmentHeader: React.FC<Props> = ({ name, color, fontFamily, lineHeight }) => (
  <div
    style={{
      color,
      fontSize: 36,
      fontWeight: 700,
      fontFamily: getFontFamily(fontFamily),
      letterSpacing: 4,
      textTransform: 'uppercase',
      height: lineHeight,
      lineHeight: `${lineHeight}px`,
      // borderBottom: `1px solid ${color}44`,
    }}
  >
    {name}
  </div>
);
