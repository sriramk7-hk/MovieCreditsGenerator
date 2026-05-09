'use client';

import React from 'react';
import { Slider } from '@/components/ui/slider';

interface SpacingSettingsProps {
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

export function SpacingSettings({ currentSpacing, updateSpacing }: SpacingSettingsProps) {
  return (
    <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 16, marginTop: 4 }}>
      <SliderRow
        label="Line Height"
        value={currentSpacing.lineHeight}
        min={24}
        max={120}
        unit="px"
        onChange={(v: number) => updateSpacing({ ...currentSpacing, lineHeight: v })}
      />
      {/* <SliderRow
        label="Dept Gap"
        value={currentSpacing.departmentGap}
        min={0}
        max={200}
        unit="px"
        onChange={(v: number) => updateSpacing({ ...currentSpacing, departmentGap: v })}
      /> */}
      <SliderRow
        label="Role Gap"
        value={currentSpacing.roleGap}
        min={0}
        max={100}
        unit="px"
        onChange={(v: number) => updateSpacing({ ...currentSpacing, roleGap: v })}
      />
      <SliderRow
        label="Title → Entries Gap"
        value={currentSpacing.titleEntryGap ?? 16}
        min={0}
        max={80}
        unit="px"
        onChange={(v: number) => updateSpacing({ ...currentSpacing, titleEntryGap: v })}
      />
      <SliderRow
        label="Entry Gap"
        value={currentSpacing.entryGap}
        min={0}
        max={60}
        unit="px"
        onChange={(v: number) => updateSpacing({ ...currentSpacing, entryGap: v })}
      />
    </div>
  );
}
