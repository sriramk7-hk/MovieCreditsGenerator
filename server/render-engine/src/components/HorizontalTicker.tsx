import React from 'react';
import { useCurrentFrame, useVideoConfig, interpolate } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { TemplateObject } from '@shared/types/template.types';
import { getFontFamily, FontLoader } from './FontLoader';
import { ElementOverride } from '@shared/types/project.types';
import { buildOverrideMap, getOverride, resolveStyle } from '@shared/utils/resolveOverride';

export interface HorizontalTickerProps {
  departments: Department[];
  template: TemplateObject;
  scrollSpeed: number; // Pixels per second
  departmentOverrides?: ElementOverride[];
  roleOverrides?: ElementOverride[];
  entryOverrides?: ElementOverride[];
}

export const HorizontalTicker: React.FC<HorizontalTickerProps> = ({ 
  departments, 
  template, 
  scrollSpeed,
  departmentOverrides,
  roleOverrides,
  entryOverrides
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();

  // Pixels per frame
  const ppf = scrollSpeed / fps;
  const currentX = frame * ppf;

  const fontSet = new Set<string>();

  const overrideMap = React.useMemo(
    () => buildOverrideMap(departmentOverrides, roleOverrides, entryOverrides),
    [departmentOverrides, roleOverrides, entryOverrides]
  );

  // Flatten elements for continuous horizontal layout
  const tickerElements: React.ReactNode[] = [];

  departments.forEach((dept, deptIdx) => {
    const deptOverride = getOverride(overrideMap, 'department', dept._id || dept.id);
    fontSet.add(resolveStyle(deptOverride, 'fontFamily', template.fonts.departmentHeader.family));

    // Department Name
    // tickerElements.push(...)

    dept.roles.forEach((role, roleIdx) => {
      const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);
      fontSet.add(resolveStyle(roleOverride, 'fontFamily', template.fonts.roleTitle.family));

      const entryNames = role.entries.filter((e: any) => e.itemType !== 'text-block').map((entry) => {
        const entryOverride = getOverride(overrideMap, 'entry', entry._id || entry.id);
        fontSet.add(resolveStyle(entryOverride, 'fontFamily', template.fonts.entryName.family));
        return (
          <span key={entry.id} style={{
            color: resolveStyle(entryOverride, 'color', template.colors.entryName),
            fontFamily: getFontFamily(resolveStyle(entryOverride, 'fontFamily', template.fonts.entryName.family)),
            fontWeight: 400,
          }}>
            {entry.name}
          </span>
        )
      });

      // We join entry names with commas and put the role title before them
      tickerElements.push(
        <span key={`role-${role.id}`} style={{ marginRight: 40, display: 'inline-block' }}>
          <span style={{
            color: resolveStyle(roleOverride, 'color', template.colors.roleTitle),
            fontFamily: getFontFamily(resolveStyle(roleOverride, 'fontFamily', template.fonts.roleTitle.family)),
            fontWeight: 400,
            fontStyle: 'italic',
            marginRight: 16
          }}>
            {role.title}
          </span>
          {entryNames.map((el, i) => (
            <React.Fragment key={i}>
              {el}
              {i < entryNames.length - 1 && <span style={{ color: template.colors.entryName, margin: '0 8px' }}>,</span>}
            </React.Fragment>
          ))}
        </span>
      );
    });

    // Separator between departments (except last)
    if (deptIdx < departments.length - 1) {
      tickerElements.push(
        <span key={`sep-${deptIdx}`} style={{
          color: template.colors.accent || template.colors.departmentHeader,
          marginRight: 40,
          display: 'inline-block'
        }}>
          •
        </span>
      )
    }
  });

  return (
    <div style={{
      width: '100%',
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      overflow: 'hidden',
      position: 'relative'
    }}>
      <FontLoader fonts={Array.from(fontSet)} />

      {/* 
        The ticker starts from off-screen right (translateX = width)
        and moves left continuously (currentX).
      */}
      <div style={{
        whiteSpace: 'nowrap',
        display: 'flex',
        alignItems: 'center',
        position: 'absolute',
        transform: `translateX(${width - currentX}px)`,
        fontSize: 32, // Base size for ticker
        willChange: 'transform'
      }}>
        {tickerElements}
      </div>
    </div>
  );
};
