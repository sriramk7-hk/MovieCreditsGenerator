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
  template,
  totalHeightPx,
  scrollSpeed,
  departments,
  columns = 2,
}) => {
  const frame = useCurrentFrame();
  const { height, width, fps } = useVideoConfig();

  const { colors, fonts, spacing } = template;

  const translateY = height - (frame * scrollSpeed) / fps;
  const colWidth = `${Math.floor(100 / columns)}%`;

  return (
    <div style={{ width: '100%', height: '100%', backgroundColor: colors.background, overflow: 'hidden', position: 'relative' }}>
      <div
        style={{
          position: 'absolute',
          width: '100%',
          transform: `translateY(${translateY}px)`,
          textAlign: 'center',
        }}
      >
        <div style={{ height: spacing.topPadding }} />
        {departments.map((dept) => (
          <div key={dept.id} style={{ marginBottom: spacing.departmentGap }}>
            <DepartmentHeader 
              name={dept.name} 
              color={dept.styleOverride?.color ?? colors.departmentHeader} 
              fontFamily={dept.styleOverride?.fontFamily ?? fonts.departmentHeader.family} 
              lineHeight={spacing.lineHeight}
            />
            {dept.roles.map((role) => (
              <div key={role.id} style={{ marginBottom: spacing.roleGap }}>
                {role.title && (
                  <div
                    style={{
                      color: role.styleOverride?.color ?? colors.roleTitle,
                      fontFamily: role.styleOverride?.fontFamily ?? fonts.roleTitle.family,
                      fontSize: role.styleOverride?.fontSize ?? 28,
                      fontStyle: 'italic',
                      height: spacing.lineHeight,
                      lineHeight: `${spacing.lineHeight}px`,
                      marginBottom: spacing.entryGap,
                    }}
                  >
                    {role.title}
                  </div>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {role.entries.map((entry) => (
                    <div key={entry.id} style={{ width: colWidth, boxSizing: 'border-box', padding: '0 8px' }}>
                      <CreditEntry 
                        entry={entry} 
                        color={entry.styleOverride?.color ?? colors.entryName} 
                        lineHeight={spacing.lineHeight} 
                        entryGap={spacing.entryGap}
                        fontFamily={entry.styleOverride?.fontFamily ?? fonts.entryName.family} 
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}
        <div style={{ height: spacing.bottomPadding }} />
      </div>
    </div>
  );
};
