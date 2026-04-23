'use client';

import React from 'react';
import { CreditSchema } from '../../types/credit.types';
import { TemplateObject } from '../../types/template.types';
import { ScrollPreview } from './ScrollPreview';

interface SplitScreenPreviewProps {
  schema: CreditSchema;
  template: TemplateObject;
  currentY: number;
  columns: number;
}

export function SplitScreenPreview({
  schema,
  template,
  currentY,
  columns,
}: SplitScreenPreviewProps) {
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex' }}>
      {/* Visual Content (Left) */}
      <div style={{ 
        flex: 1, 
        height: '100%', 
        background: 'linear-gradient(135deg, #111 0%, #000 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRight: '1px solid var(--border-subtle)'
      }}>
         <div style={{ textAlign: 'center', opacity: 0.3 }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🎬</div>
            <p style={{ color: '#fff', fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase' }}>
                B-Roll Placeholder
            </p>
         </div>
      </div>

      {/* Credits Content (Right) */}
      <div style={{ flex: 1, height: '100%', position: 'relative', overflow: 'hidden' }}>
        <ScrollPreview 
            schema={schema}
            template={template}
            currentY={currentY}
            columns={columns}
        />
        
        {/* Subtle vignette for the credits side */}
        <div style={{ 
            position: 'absolute', inset: 0, 
            background: 'linear-gradient(to right, rgba(0,0,0,0.3) 0%, transparent 15%, transparent 85%, rgba(0,0,0,0.3) 100%)',
            pointerEvents: 'none'
        }} />
      </div>
    </div>
  );
}
