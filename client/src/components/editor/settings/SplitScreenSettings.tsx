import React from 'react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { LayoutConfig } from '@shared/types/template.types';

interface SplitScreenSettingsProps {
  currentLayout: LayoutConfig;
  updateLayout: (layout: Partial<LayoutConfig>) => void;
}

export function SplitScreenSettings({ currentLayout, updateLayout }: SplitScreenSettingsProps) {
  const position = currentLayout.splitPosition || 'right';
  const ratio = currentLayout.splitRatio || 0.5;

  return (
    <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border-subtle)' }}>
      <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12 }}>Split-Screen Settings</p>
      
      {/* Position Selector */}
      <div style={{ marginBottom: 16 }}>
        <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>Credits Position</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {(['left', 'right', 'top', 'bottom'] as const).map((pos) => (
            <Button 
              key={pos} 
              size="sm" 
              style={{ fontSize: 10, padding: '0 4px', textTransform: 'capitalize' }}
              variant={position === pos ? 'gold' : 'secondary'}
              onClick={() => updateLayout({ ...currentLayout, splitPosition: pos })}
            >
              {pos}
            </Button>
          ))}
        </div>
      </div>

      {/* Ratio Slider */}
      <div style={{ marginBottom: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Visual Ratio</p>
          <span style={{ fontSize: 10, color: 'var(--gold-30)', fontFamily: 'monospace' }}>
            {Math.round(ratio * 100)}%
          </span>
        </div>
        <Slider
          value={[ratio]}
          min={0.2}
          max={0.8}
          step={0.05}
          onValueChange={(val) => updateLayout({ ...currentLayout, splitRatio: Array.isArray(val) ? val[0] : val })}
          className="[&_[data-slot=slider-range]]:bg-[var(--gold-30)] [&_[data-slot=slider-thumb]]:border-[var(--gold-30)]"
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
          <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>20%</span>
          <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>80%</span>
        </div>
      </div>
    </div>
  );
}
