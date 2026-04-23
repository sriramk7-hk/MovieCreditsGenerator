import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Department } from '@shared/types/credit.types';
import { TemplateObject } from '@shared/types/template.types';
import { CreditsRoll } from './CreditsRoll';

export interface SplitScreenProps {
  departments: Department[];
  template: TemplateObject;
  totalHeightPx: number;
  scrollSpeed: number;
  fps: number;
}

export const SplitScreenLayout: React.FC<SplitScreenProps> = (props) => {
  const { template } = props;
  
  // For now, let's assume a 50/50 split. 
  // Credits on the right, Placeholder/Image on the left.
  
  return (
    <AbsoluteFill style={{ background: template.colors.background, display: 'flex', flexDirection: 'row' }}>
      {/* Visual Content Side (Left) */}
      <div style={{ 
        flex: 1, 
        height: '100%', 
        background: 'linear-gradient(135deg, #111 0%, #000 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRight: '1px solid rgba(255,255,255,0.1)'
      }}>
         <div style={{ textAlign: 'center', opacity: 0.3 }}>
            <div style={{ fontSize: 80, marginBottom: 20 }}>🎬</div>
            <p style={{ color: '#fff', fontSize: 18, letterSpacing: '0.2em', textTransform: 'uppercase' }}>
                B-Roll Placeholder
            </p>
         </div>
      </div>

      {/* Credits Side (Right) */}
      <div style={{ flex: 1, height: '100%', position: 'relative' }}>
        <CreditsRoll {...props} />
        
        {/* Subtle vignette for the credits side */}
        <div style={{ 
            position: 'absolute', inset: 0, 
            background: 'linear-gradient(to right, rgba(0,0,0,0.4) 0%, transparent 20%, transparent 80%, rgba(0,0,0,0.4) 100%)',
            pointerEvents: 'none'
        }} />
      </div>
    </AbsoluteFill>
  );
};
