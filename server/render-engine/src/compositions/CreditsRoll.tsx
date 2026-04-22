import React from 'react';
import { useCurrentFrame, useVideoConfig, interpolate, Easing } from 'remotion';
import { Department } from '../../../../shared/types/credit.types';
import { CreditEntry as CreditEntryComp } from '../components/CreditEntry';
import { DepartmentHeader } from '../components/DepartmentHeader';

import { TemplateObject } from '../../../../shared/types/template.types';
import { FontLoader, getFontFamily } from '../components/FontLoader';

export interface CreditsRollProps {
  creditId: string;
  templateId: string;
  template: TemplateObject;
  totalHeightPx: number;
  scrollSpeed: number;    // pixels per second
  fps: number;
  departments: Department[];
}

export const CreditsRoll: React.FC<CreditsRollProps> = ({
  template,
  totalHeightPx,
  scrollSpeed,
  departments,
}) => {
  const frame = useCurrentFrame();
  const { height, fps } = useVideoConfig();

  const { colors, fonts, spacing } = template;

  // Collect all unique fonts to load
  const usedFonts = React.useMemo(() => {
    const set = new Set<string>();
    // Template defaults
    set.add(fonts.departmentHeader.family);
    set.add(fonts.roleTitle.family);
    set.add(fonts.entryName.family);
    
    // Overrides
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

  // Smooth scroll from bottom (height) to top (-totalHeightPx)
  const translateY = height - (frame * scrollSpeed) / fps;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: colors.background,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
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
                {role.entries.map((entry) => (
                  <CreditEntryComp 
                    key={entry.id} 
                    entry={entry} 
                    color={entry.styleOverride?.color ?? colors.entryName} 
                    lineHeight={spacing.lineHeight} 
                    entryGap={spacing.entryGap}
                    fontFamily={entry.styleOverride?.fontFamily ?? fonts.entryName.family} 
                  />
                ))}
              </div>
            ))}
          </div>
        ))}
        <div style={{ height: spacing.bottomPadding }} />
      </div>
    </div>
  );
};
