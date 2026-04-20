import React from 'react';

interface Props {
  name: string;
  color: string;
  fontFamily: string;
}

export const DepartmentHeader: React.FC<Props> = ({ name, color, fontFamily }) => (
  <div
    style={{
      color,
      fontSize: 36,
      fontWeight: 700,
      fontFamily,
      letterSpacing: 4,
      textTransform: 'uppercase',
      marginBottom: 24,
      paddingBottom: 8,
      borderBottom: `1px solid ${color}44`,
    }}
  >
    {name}
  </div>
);
