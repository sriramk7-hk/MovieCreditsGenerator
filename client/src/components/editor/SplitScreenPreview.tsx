'use client';

import React, { useRef } from 'react';
import { CreditSchema } from '../../types/credit.types';
import { TemplateObject } from '../../types/template.types';
import { ScrollPreview } from './ScrollPreview';
import { HorizontalTickerPreview } from './HorizontalTickerPreview';
import { OverrideMap, buildAnimationMap } from '@shared/utils/resolveOverride';

interface SplitScreenPreviewProps {
  schema: CreditSchema;
  template: TemplateObject;
  currentY: number;
  columns: number;
  elapsed: number;
  overrideMap: OverrideMap;
}

export function SplitScreenPreview({
  schema,
  template,
  currentY,
  columns,
  elapsed,
  overrideMap,
}: SplitScreenPreviewProps) {

  const dummyCanvasRef = useRef<HTMLDivElement>(null);
  const emptyAnimationMap = buildAnimationMap([], [], []);

  const position = template.layout.splitPosition || 'right';
  const ratio = template.layout.splitRatio || 0.5;

  const isHorizontal = position === 'top' || position === 'bottom';
  const visualFlex = ratio;
  const creditsFlex = 1 - ratio;

  // Determine flex direction based on position
  let flexDirection: 'row' | 'row-reverse' | 'column' | 'column-reverse' = 'row';
  if (position === 'left') flexDirection = 'row-reverse';
  if (position === 'right') flexDirection = 'row';
  if (position === 'top') flexDirection = 'column-reverse';
  if (position === 'bottom') flexDirection = 'column';

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection }}>
      {/* Visual Content */}
      <div style={{ 
        flex: visualFlex, 
        width: isHorizontal ? '100%' : 'auto',
        height: isHorizontal ? 'auto' : '100%',
        background: 'linear-gradient(135deg, #111 0%, #000 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRight: !isHorizontal ? '1px solid var(--border-subtle)' : 'none',
        borderBottom: isHorizontal ? '1px solid var(--border-subtle)' : 'none'
      }}>
         <div style={{ textAlign: 'center', opacity: 0.3 }}>
            <div style={{ fontSize: isHorizontal ? 20 : 40, marginBottom: 8 }}>🎬</div>
            <p style={{ color: '#fff', fontSize: isHorizontal ? 8 : 10, letterSpacing: '0.2em', textTransform: 'uppercase' }}>
                B-Roll Placeholder
            </p>
         </div>
      </div>

      {/* Credits Content */}
      <div style={{ 
          flex: creditsFlex, 
          position: 'relative', 
          overflow: 'hidden',
          width: isHorizontal ? '100%' : 'auto',
          height: isHorizontal ? 'auto' : '100%',
      }}>
        {isHorizontal ? (
            <HorizontalTickerPreview 
                schema={schema}
                template={template}
                elapsed={elapsed}
                scrollSpeed={template.layout.scrollSpeed}
            />
        ) : (
            <ScrollPreview
                schema={schema}
                template={template}
                currentY={currentY}
                columns={columns}
                overrideMap={overrideMap}
                animationMap={emptyAnimationMap}
                scale={1}
                canvasRef={dummyCanvasRef}
            />
        )}
        
        {/* Subtle vignette for the credits side */}
        <div style={{ 
            position: 'absolute', inset: 0, 
            background: isHorizontal 
                ? 'linear-gradient(to bottom, rgba(0,0,0,0.3) 0%, transparent 15%, transparent 85%, rgba(0,0,0,0.3) 100%)'
                : 'linear-gradient(to right, rgba(0,0,0,0.3) 0%, transparent 15%, transparent 85%, rgba(0,0,0,0.3) 100%)',
            pointerEvents: 'none'
        }} />
      </div>
    </div>
  );
}
