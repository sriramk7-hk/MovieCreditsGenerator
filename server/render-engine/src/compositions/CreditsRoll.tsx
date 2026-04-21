import React from 'react';
import { useCurrentFrame, useVideoConfig, interpolate, Easing } from 'remotion';
import { Department } from '../../../../shared/types/credit.types';
import { CreditEntry as CreditEntryComp } from '../components/CreditEntry';
import { DepartmentHeader } from '../components/DepartmentHeader';

export interface CreditsRollProps {
  creditId: string;
  templateId: string;
  totalHeightPx: number;
  scrollSpeed: number;    // pixels per second
  fps: number;
  backgroundColor: string;
  departments: Department[];
  fontFamily?: string;
  entryColor?: string;
  roleTitleColor?: string;
  departmentHeaderColor?: string;
  lineHeight?: number;
  departmentGap?: number;
  roleGap?: number;
}

export const CreditsRoll: React.FC<CreditsRollProps> = ({
  totalHeightPx,
  scrollSpeed,
  backgroundColor,
  departments,
  fontFamily = 'Times New Roman, serif',
  entryColor = '#FFFFFF',
  roleTitleColor = '#CCCCCC',
  departmentHeaderColor = '#FFD700',
  lineHeight = 48,
  departmentGap = 80,
  roleGap = 40,
}) => {
  const frame = useCurrentFrame();
  const { height, fps } = useVideoConfig();

  // Smooth scroll from bottom (height) to top (-totalHeightPx)
  const translateY = height - (frame * scrollSpeed) / fps;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        backgroundColor,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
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
                    lineHeight: `${lineHeight}px`,
                  }}
                >
                  {role.title}
                </div>
                {role.entries.map((entry) => (
                  <CreditEntryComp key={entry.id} entry={entry} color={entryColor} lineHeight={lineHeight} fontFamily={fontFamily} />
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
