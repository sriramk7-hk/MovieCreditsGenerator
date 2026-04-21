import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Department } from '../../../../shared/types/credit.types';
import { CreditsRollProps } from './CreditsRoll';
import { DepartmentHeader } from '../components/DepartmentHeader';
import { CreditEntry } from '../components/CreditEntry';

export interface MultiColumnProps extends CreditsRollProps {
  columns: 2 | 3;
}

export const MultiColumn: React.FC<MultiColumnProps> = ({
  totalHeightPx,
  scrollSpeed,
  backgroundColor,
  departments,
  columns = 2,
  fontFamily = 'Times New Roman, serif',
  entryColor = '#FFFFFF',
  roleTitleColor = '#CCCCCC',
  departmentHeaderColor = '#FFD700',
  lineHeight = 48,
  departmentGap = 80,
  roleGap = 40,
}) => {
  const frame = useCurrentFrame();
  const { height, width, fps } = useVideoConfig();

  const translateY = height - (frame * scrollSpeed) / fps;
  const colWidth = `${Math.floor(100 / columns)}%`;

  return (
    <div style={{ width: '100%', height: '100%', backgroundColor, overflow: 'hidden', position: 'relative' }}>
      <div
        style={{
          position: 'absolute',
          width: '100%',
          transform: `translateY(${translateY}px)`,
          fontFamily,
          textAlign: 'center',
          paddingTop: height,
          paddingBottom: height,
        }}
      >
        {departments.map((dept) => (
          <div key={dept.id} style={{ marginBottom: departmentGap }}>
            <DepartmentHeader name={dept.name} color={departmentHeaderColor} fontFamily={fontFamily} />
            {dept.roles.map((role) => (
              <div key={role.id} style={{ marginBottom: roleGap }}>
                <div
                  style={{
                    color: roleTitleColor,
                    fontSize: 28,
                    fontStyle: 'italic',
                    marginBottom: 12,
                  }}
                >
                  {role.title}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {role.entries.map((entry) => (
                    <div key={entry.id} style={{ width: colWidth, boxSizing: 'border-box', padding: '0 8px' }}>
                      <CreditEntry entry={entry} color={entryColor} lineHeight={lineHeight} fontFamily={fontFamily} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
