import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Department } from '../../../../shared/types/credit.types';
import { CreditsRollProps } from './CreditsRoll';
import { DepartmentHeader } from '../components/DepartmentHeader';
import { CreditEntry } from '../components/CreditEntry';
import { FontLoader, getFontFamily } from '../components/FontLoader';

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

  // Collect all unique fonts to load
  const usedFonts = React.useMemo(() => {
    const set = new Set<string>();
    set.add(fonts.departmentHeader.family);
    set.add(fonts.roleTitle.family);
    set.add(fonts.entryName.family);
    
    departments.forEach(d => {
      if (d.styleOverride?.fontFamily) set.add(d.styleOverride.fontFamily);
      d.roles.forEach(r => {
        if (r.styleOverride?.fontFamily) set.add(r.styleOverride.fontFamily);
        r.entries.forEach(e => {
          if (e.styleOverride?.fontFamily) set.add(e.styleOverride.fontFamily);
        });
      });
    });
    return Array.from(set);
  }, [fonts, departments]);

  const translateY = height - (frame * scrollSpeed) / fps;
  const colWidth = `${Math.floor(100 / columns)}%`;

  return (
    <div style={{ width: '100%', height: '100%', backgroundColor: colors.background, overflow: 'hidden', position: 'relative' }}>
      <FontLoader fonts={usedFonts} />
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
                      fontFamily: getFontFamily(role.styleOverride?.fontFamily ?? fonts.roleTitle.family),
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
