'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';

interface ScrollSettingsProps {
  currentLayout: any;
  updateLayout: (layout: any) => void;
  currentSpacing: any;
  updateSpacing: (spacing: any) => void;
}

function SliderRow({ label, value, min, max, step = 1, onChange, unit = '' }: any) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{label}</span>
        <span style={{ fontSize: 12, color: 'var(--gold-20)' }}>{value}{unit}</span>
      </div>
      <Slider
        value={[value]} min={min} max={max} step={step}
        onValueChange={(val) => onChange(Array.isArray(val) ? val[0] : val)}
        className="[&_[data-slot=slider-range]]:bg-[var(--gold-30)] [&_[data-slot=slider-thumb]]:border-[var(--gold-30)]"
      />
    </div>
  );
}

export function ScrollSettings({ currentLayout, updateLayout, currentSpacing, updateSpacing }: ScrollSettingsProps) {
  return (
    <>
      <SliderRow 
        label="Scroll Speed" 
        value={currentLayout.scrollSpeed} 
        min={10} 
        max={200} 
        unit=" px/s"
        onChange={(v: number) => updateLayout({ ...currentLayout, scrollSpeed: v })} 
      />
      
      <div style={{ marginBottom: 16 }}>
        <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>Columns</p>
        <div style={{ display: 'flex', gap: 8 }}>
          {([1, 2, 3] as const).map((c) => (
            <Button key={c} size="sm" style={{ flex: 1 }}
              variant={currentLayout.columns === c ? 'gold' : 'secondary'}
              onClick={() => updateLayout({ ...currentLayout, columns: c })}
            >
              {c} col
            </Button>
          ))}
        </div>
      </div>

      <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 16, marginTop: 16 }}>
        <SliderRow 
          label="Top Lead-in" 
          value={currentSpacing.topPadding} 
          min={0} 
          max={2160} 
          step={40}
          unit=" px"
          onChange={(v: number) => updateSpacing({ ...currentSpacing, topPadding: v })} 
        />
        <SliderRow 
          label="Bottom Lead-out" 
          value={currentSpacing.bottomPadding} 
          min={0} 
          max={2160} 
          step={40}
          unit=" px"
          onChange={(v: number) => updateSpacing({ ...currentSpacing, bottomPadding: v })} 
        />
      </div>
    </>
  );
}
