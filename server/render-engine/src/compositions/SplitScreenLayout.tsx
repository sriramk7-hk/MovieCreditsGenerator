import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { TemplateObject } from '@shared/types/template.types';
import { CreditsRoll } from './CreditsRoll';
import { HorizontalTicker } from '../components/HorizontalTicker';
import { ElementOverride, ManifestItem, SplitScreenConfig } from '@shared/types/project.types';

export interface SplitScreenProps {
  creditId: string;
  templateId: string;
  departments: Department[];
  template: TemplateObject;
  totalHeightPx: number;
  scrollSpeed: number;
  fps: number;
  departmentOverrides?: ElementOverride[];
  roleOverrides?: ElementOverride[];
  entryOverrides?: ElementOverride[];
  isSelectiveScroll?: boolean;
  renderManifest?: ManifestItem[];
  splitScreenConfig?: SplitScreenConfig;
}

export const SplitScreenLayout: React.FC<SplitScreenProps> = (props) => {
  const { template, scrollSpeed, departments } = props;

  const position = props.splitScreenConfig?.position ?? (template.layout as any).splitPosition ?? 'right';
  const ratio = props.splitScreenConfig?.brollRatio ?? (template.layout as any).splitRatio ?? 0.5;

  const isHorizontal = position === 'top' || position === 'bottom';
  const visualFlex = ratio;
  const creditsFlex = 1 - ratio;

  // Determine flex direction based on position
  let flexDirection: 'row' | 'row-reverse' | 'column' | 'column-reverse' = 'row';
  if (position === 'left') flexDirection = 'row-reverse'; // Visual on right, Credits on left
  if (position === 'right') flexDirection = 'row';        // Visual on left, Credits on right
  if (position === 'top') flexDirection = 'column-reverse'; // Visual on bottom, Credits on top
  if (position === 'bottom') flexDirection = 'column';      // Visual on top, Credits on bottom

  return (
    <AbsoluteFill style={{ background: template.colors.background, display: 'flex', flexDirection }}>
      {/* Visual Content Side */}
      <div style={{ 
        flex: visualFlex, 
        width: isHorizontal ? '100%' : 'auto',
        height: isHorizontal ? 'auto' : '100%',
        background: 'linear-gradient(135deg, #111 0%, #000 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRight: !isHorizontal ? '1px solid rgba(255,255,255,0.1)' : 'none',
        borderBottom: isHorizontal ? '1px solid rgba(255,255,255,0.1)' : 'none'
      }}>
         <div style={{ textAlign: 'center', opacity: 0.3 }}>
            <div style={{ fontSize: isHorizontal ? 40 : 80, marginBottom: 20 }}>🎬</div>
            <p style={{ color: '#fff', fontSize: isHorizontal ? 12 : 18, letterSpacing: '0.2em', textTransform: 'uppercase' }}>
                B-Roll Placeholder
            </p>
         </div>
      </div>

      {/* Credits Side */}
      <div style={{ 
          flex: creditsFlex, 
          position: 'relative', 
          overflow: 'hidden',
          width: isHorizontal ? '100%' : 'auto',
          height: isHorizontal ? 'auto' : '100%',
      }}>
        {isHorizontal ? (
           <HorizontalTicker
              departments={departments}
              template={template}
              scrollSpeed={scrollSpeed * 2}
              departmentOverrides={props.departmentOverrides}
              roleOverrides={props.roleOverrides}
              entryOverrides={props.entryOverrides}
            />
        ) : (
           <CreditsRoll
              creditId={props.creditId}
              templateId={props.templateId}
              template={template}
              totalHeightPx={props.totalHeightPx}
              scrollSpeed={scrollSpeed}
              fps={props.fps}
              departments={departments}
              departmentOverrides={props.departmentOverrides}
              roleOverrides={props.roleOverrides}
              entryOverrides={props.entryOverrides}
              isSelectiveScroll={props.isSelectiveScroll}
              renderManifest={props.renderManifest}
            />
        )}
        
        {/* Subtle vignette for the credits side */}
        <div style={{ 
            position: 'absolute', inset: 0, 
            background: isHorizontal 
                ? 'linear-gradient(to bottom, rgba(0,0,0,0.4) 0%, transparent 20%, transparent 80%, rgba(0,0,0,0.4) 100%)'
                : 'linear-gradient(to right, rgba(0,0,0,0.4) 0%, transparent 20%, transparent 80%, rgba(0,0,0,0.4) 100%)',
            pointerEvents: 'none'
        }} />
      </div>
    </AbsoluteFill>
  );
};
