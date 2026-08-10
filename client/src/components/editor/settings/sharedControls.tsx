'use client';

import React from 'react';
import { Slider } from '@/components/ui/slider';

type FontStyleValue = 'normal' | 'italic';
type TextDecorationValue = 'none' | 'underline' | 'line-through';

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}
export function SliderRow({ label, value, min, max, step = 1, onChange, unit = '' }: SliderRowProps) {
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

function HexInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [text, setText] = React.useState(value);
  React.useEffect(() => { setText(value); }, [value]);

  const handleChange = (raw: string) => {
    setText(raw);
    const normalized = raw.startsWith('#') ? raw : `#${raw}`;
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(normalized)) {
      onChange(normalized);
    }
  };

  return (
    <input
      type="text"
      value={text}
      onChange={(e) => handleChange(e.target.value)}
      spellCheck={false}
      style={{
        width: 72,
        fontSize: 11,
        color: 'var(--text-muted)',
        fontFamily: 'monospace',
        background: 'transparent',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--r-xs)',
        padding: '2px 6px',
      }}
    />
  );
}

export function FontStyleButtons({ fontStyle = 'normal', textDecoration = 'none', onChange }: {
  fontStyle?: FontStyleValue;
  textDecoration?: TextDecorationValue;
  onChange: (fs: FontStyleValue, td: TextDecorationValue) => void;
}) {
  const btn = (active: boolean, extraStyle?: React.CSSProperties): React.CSSProperties => ({
    padding: '3px 9px',
    fontSize: 12,
    fontWeight: 600,
    border: '1px solid',
    borderColor: active ? 'var(--gold-30)' : 'var(--border-default)',
    background: active ? 'var(--gold-glow)' : 'transparent',
    color: active ? 'var(--gold-20)' : 'var(--text-muted)',
    borderRadius: 'var(--r-xs)',
    cursor: 'pointer',
    lineHeight: 1.4,
    ...extraStyle,
  });
  return (
    <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
      <button title="Normal" style={btn(fontStyle === 'normal' && textDecoration === 'none')}
        onClick={() => onChange('normal', 'none')}>
        N
      </button>
      <button title="Italic" style={btn(fontStyle === 'italic', { fontStyle: 'italic' })}
        onClick={() => onChange(fontStyle === 'italic' ? 'normal' : 'italic', textDecoration)}>
        I
      </button>
      <button title="Underline" style={btn(textDecoration === 'underline', { textDecoration: 'underline' })}
        onClick={() => onChange(fontStyle, textDecoration === 'underline' ? 'none' : 'underline')}>
        U
      </button>
      <button title="Strikethrough" style={btn(textDecoration === 'line-through', { textDecoration: 'line-through' })}
        onClick={() => onChange(fontStyle, textDecoration === 'line-through' ? 'none' : 'line-through')}>
        S
      </button>
    </div>
  );
}

interface UnderlineSubOptionsProps {
  decorationStyle?: string;
  decorationColor?: string;
  decorationThickness?: number;
  decorationOffset?: number;
  onChange: (patch: { 
    textDecorationStyle?: string;
    textDecorationColor?: string;
    textDecorationThickness?: number;
    underlineOffset?: number
  }) => void;
}
export function UnderlineSubOptions({ decorationStyle, decorationColor, decorationThickness, decorationOffset, onChange }: UnderlineSubOptionsProps) {
  const activeStyle = decorationStyle ?? 'solid';
  const btn = (active: boolean): React.CSSProperties => ({
    padding: '2px 7px', fontSize: 11, border: '1px solid',
    borderColor: active ? 'var(--gold-30)' : 'var(--border-default)',
    background: active ? 'var(--gold-glow)' : 'transparent',
    color: active ? 'var(--gold-20)' : 'var(--text-muted)',
    borderRadius: 'var(--r-xs)', cursor: 'pointer',
  });
  return (
    <div style={{ marginTop: 10, padding: 10, background: 'var(--bg-canvas)', borderRadius: 'var(--r-xs)', border: '1px solid var(--border-subtle)' }}>
      <div style={{ marginBottom: 10 }}>
        <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 6 }}>Line Style</p>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {(['solid', 'dashed', 'dotted', 'wavy', 'double'] as const).map(s => (
            <button key={s} style={btn(activeStyle === s)} onClick={() => onChange({ textDecorationStyle: s })}>{s}</button>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Line Color</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <HexInput value={decorationColor ?? '#ffffff'} onChange={(v) => onChange({ textDecorationColor: v })} />
          <input type="color" value={decorationColor ?? '#ffffff'} onChange={(e) => onChange({ textDecorationColor: e.target.value })}
            style={{ width: 28, height: 28, borderRadius: 'var(--r-xs)', border: '1px solid var(--border-default)', background: 'transparent', cursor: 'pointer', padding: 2 }} />
        </div>
      </div>
      <div style={{ marginBottom: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Thickness</span>
          <span style={{ fontSize: 11, color: 'var(--gold-20)', fontWeight: 600 }}>{decorationThickness ?? 1}px</span>
        </div>
        <input type="range" min={1} max={20} value={decorationThickness ?? 1}
          onChange={(e) => onChange({ textDecorationThickness: parseInt(e.target.value) })}
          style={{ width: '100%', accentColor: 'var(--gold-30)', height: 4 }} />
      </div>
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Offset</span>
          <span style={{ fontSize: 11, color: 'var(--gold-20)', fontWeight: 600 }}>{decorationOffset ?? 2}px</span>
        </div>
        <input type="range" min={0} max={30} value={decorationOffset ?? 2}
          onChange={(e) => onChange({ underlineOffset: parseInt(e.target.value) })}
          style={{ width: '100%', accentColor: 'var(--gold-30)', height: 4 }} />
      </div>
    </div>
  );
}

interface ColorFieldProps { label: string; value: string; onChange: (v: string) => void }
export function ColorField({ label, value, onChange }: ColorFieldProps) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
      <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <HexInput value={value} onChange={onChange} />
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)}
          style={{ width: 28, height: 28, borderRadius: 'var(--r-xs)', border: '1px solid var(--border-default)', background: 'transparent', cursor: 'pointer', padding: 2 }}
        />
      </div>
    </div>
  );
}

interface NumberFieldProps { label: string; value: number; min?: number; max?: number; noMargin?: boolean; onChange: (v: number) => void }
export function NumberField({ label, value, min = 8, max = 120, noMargin, onChange }: NumberFieldProps) {
  return (
    <div style={{ marginBottom: noMargin ? 0 : 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{label}</span>
        <span style={{ fontSize: 11, color: 'var(--gold-20)', fontWeight: 600 }}>{value}px</span>
      </div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <input type="range" min={min} max={max} value={value}
          onChange={(e) => onChange(parseInt(e.target.value))}
          style={{ flex: 1, accentColor: 'var(--gold-30)', height: 4 }}
        />
        <input type="text" inputMode='numeric' pattern="[0-9]*" value={value}
          onChange={(e) => onChange(parseInt(e.target.value) || min)}
          style={{ width: 45, background: 'transparent', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-xs)', fontSize: 11, padding: '2px 4px', color: 'var(--text-primary)' }}
        />
      </div>
    </div>
  );
}

