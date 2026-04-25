import React from 'react';
import { useCurrentFrame, useVideoConfig, interpolate } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { TemplateObject } from '@shared/types/template.types';
import { getFontFamily, FontLoader } from './FontLoader';

export interface HorizontalTickerProps {
  departments: Department[];
  template: TemplateObject;
  scrollSpeed: number; // Pixels per second
}

export const HorizontalTicker: React.FC<HorizontalTickerProps> = ({ departments, template, scrollSpeed }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();

  // Pixels per frame
  const ppf = scrollSpeed / fps;
  const currentX = frame * ppf;

  const fontSet = new Set<string>();
  
  // Flatten elements for continuous horizontal layout
  const tickerElements: React.ReactNode[] = [];
  
  departments.forEach((dept, deptIdx) => {
    fontSet.add(dept.styleOverride?.fontFamily ?? template.fonts.departmentHeader.family);
    
    // Department Name
    tickerElements.push(
      <span key={`dept-${dept.id}`} style={{
        color: dept.styleOverride?.color ?? template.colors.departmentHeader,
        fontFamily: getFontFamily(dept.styleOverride?.fontFamily ?? template.fonts.departmentHeader.family),
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: 4,
        marginRight: 40,
        display: 'inline-block'
      }}>
        {dept.name}
      </span>
    );

    dept.roles.forEach((role, roleIdx) => {
      fontSet.add(role.styleOverride?.fontFamily ?? template.fonts.roleTitle.family);
      
      const entryNames = role.entries.map((entry) => {
         fontSet.add(entry.styleOverride?.fontFamily ?? template.fonts.entryName.family);
         return (
            <span key={entry.id} style={{
                color: entry.styleOverride?.color ?? template.colors.entryName,
                fontFamily: getFontFamily(entry.styleOverride?.fontFamily ?? template.fonts.entryName.family),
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
            color: role.styleOverride?.color ?? template.colors.roleTitle,
            fontFamily: getFontFamily(role.styleOverride?.fontFamily ?? template.fonts.roleTitle.family),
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
