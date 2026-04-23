'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';

interface CardSettingsProps {
  currentLayout: any;
  updateLayout: (layout: any) => void;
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

export function CardSettings({ currentLayout, updateLayout }: CardSettingsProps) {
  return (
    <>
      <SliderRow 
        label="Seconds Per Card" 
        value={currentLayout.secondsPerCard} 
        min={1} 
        max={10} 
        step={0.5} 
        unit="s"
        onChange={(v: number) => updateLayout({ ...currentLayout, secondsPerCard: v })} 
      />
      
      <div style={{ marginBottom: 16 }}>
        <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>Animation</p>
        <div style={{ display: 'flex', gap: 6 }}>
          {(['fade', 'slide', 'zoom'] as const).map((anim) => (
            <Button key={anim} size="sm" style={{ flex: 1, fontSize: 10 }}
              variant={currentLayout.animationType === anim ? 'gold' : 'secondary'}
              onClick={() => updateLayout({ ...currentLayout, animationType: anim })}
            >
              {anim.toUpperCase()}
            </Button>
          ))}
        </div>
      </div>
    </>
  );
}
