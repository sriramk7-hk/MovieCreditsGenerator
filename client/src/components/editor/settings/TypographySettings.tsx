'use client';

import React from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { StyleOverride, FONT_WEIGHT } from '@/types/project.types';
import { ALL_FONT_NAMES } from '@/lib/fonts';
import { FontStyleButtons, UnderlineSubOptions, ColorField, NumberField } from './sharedControls';

const GOOGLE_FONTS = ALL_FONT_NAMES;

interface TypographySettingsProps {
  title?: string;
  style?: Partial<StyleOverride>;
  defaultValues?: Partial<StyleOverride> | any;
  onStyleChange: (stylePatch: Partial<StyleOverride>) => void;
  textValue?: string;
  onTextChange?: (v: string) => void;
  textLabel?: string;
}

export function TypographySettings({
  title,
  style,
  defaultValues = {},
  onStyleChange,
  textValue,
  onTextChange,
  textLabel = 'Text Content',
}: TypographySettingsProps) {
  // Combine style with defaults for display
  const effectiveStyle = { ...defaultValues, ...style };

  return (
    <div>
      {title && <p className="section-label" style={{ marginBottom: 12 }}>
        {title}
      </p>}
      <div
        style={{
          background: 'var(--bg-elevated)',
          borderRadius: 'var(--r-md)',
          padding: 14,
          marginBottom: 20,
        }}
      >
        {onTextChange !== undefined && (
          <div style={{ marginBottom: 12 }}>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4, fontWeight: 400 }}>{textLabel}</p>
            <textarea
              rows={3}
              value={textValue ?? ''}
              onChange={(e) => onTextChange(e.target.value)}
              style={{
                width: '100%',
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--r-xs)',
                padding: '8px 10px',
                fontSize: 13,
                color: 'var(--text-primary)',
                fontFamily: 'inherit',
                resize: 'vertical',
              }}
            />
          </div>
        )}
        <ColorField label="Font Color" value={effectiveStyle.color ?? '#fff'} onChange={(v) => onStyleChange({ color: v })} />
        <div style={{ marginBottom: 12 }}>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4, fontWeight: 400 }}>Font Family</p>
            <Select value={effectiveStyle.fontFamily}
                onValueChange={(val) => onStyleChange({ fontFamily: val })}>
                <SelectTrigger className="w-full" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}>
                <SelectValue placeholder="Select Font" />
                </SelectTrigger>
                <SelectContent style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}>
                {GOOGLE_FONTS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                </SelectContent>
            </Select>
        </div>
        
        <NumberField label="Font Size" value={effectiveStyle.fontSize ?? 24}
            onChange={(v) => onStyleChange({ fontSize: v })} />

        <NumberField label="Letter Spacing" value={effectiveStyle.letterSpacing ?? 0} min={-5} max={10}
            onChange={(v) => onStyleChange({ letterSpacing: v })} />

        <div style={{ marginBottom: 12 }}>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6, fontWeight: 400 }}>Font Weight</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {FONT_WEIGHT.map((w) => {
              const active = (effectiveStyle.fontWeight ?? 400) === w;
              return (
                <button
                  key={w}
                  onClick={() => onStyleChange({ fontWeight: w })}
                  style={{
                    padding: '3px 6px',
                    fontSize: 11,
                    fontWeight: w,
                    border: '1px solid',
                    borderColor: active ? 'var(--gold-30)' : 'var(--border-default)',
                    background: active ? 'var(--gold-glow)' : 'transparent',
                    color: active ? 'var(--gold-20)' : 'var(--text-muted)',
                    borderRadius: 'var(--r-xs)',
                    cursor: 'pointer',
                    lineHeight: 1.4,
                    minWidth: 36,
                    textAlign: 'center',
                  }}
                >
                  {"Text"}
                </button>
              );
            })}
          </div>
        </div>
        <div style={{ marginBottom: 16 }}>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6, fontWeight: 400 }}>Text Transform</p>
          <div style={{ display: 'flex', gap: 4 }}>
            {([
              { value: 'none', label: 'Aa' },
              { value: 'uppercase', label: 'AA' },
              { value: 'lowercase', label: 'aa' },
              { value: 'capitalize', label: 'Aa.' },
            ] as const).map(({ value, label }) => {
              const active = (effectiveStyle.textTransform ?? 'none') === value;
              return (
                <button
                  key={value}
                  title={value}
                  onClick={() => onStyleChange({ textTransform: value })}
                  style={{
                    flex: 1,
                    padding: '4px 0',
                    fontSize: 12,
                    border: '1px solid',
                    borderColor: active ? 'var(--gold-30)' : 'var(--border-default)',
                    background: active ? 'var(--gold-glow)' : 'transparent',
                    color: active ? 'var(--gold-20)' : 'var(--text-muted)',
                    borderRadius: 'var(--r-xs)',
                    cursor: 'pointer',
                    lineHeight: 1.4,
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6, fontWeight: 400 }}>Text Align</p>
            <div style={{ display: 'flex', gap: 4 }}>
              {(['left', 'center', 'right'] as const).map((align) => {
                const icon: Record<string, string> = { left: '←', center: '↔', right: '→' };
                const active = (effectiveStyle.textAlign ?? 'center') === align;
                return (
                  <button
                    key={align}
                    title={align}
                    onClick={() => onStyleChange({ textAlign: align })}
                    style={{
                      flex: 1,
                      padding: '4px 0',
                      fontSize: 14,
                      border: '1px solid',
                      borderColor: active ? 'var(--gold-30)' : 'var(--border-default)',
                      background: active ? 'var(--gold-glow)' : 'transparent',
                      color: active ? 'var(--gold-20)' : 'var(--text-muted)',
                      borderRadius: 'var(--r-xs)',
                      cursor: 'pointer',
                    }}
                  >
                    {icon[align]}
                  </button>
                );
              })}
            </div>
        </div>

        <div style={{ marginBottom: 16 }}>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 2, fontWeight: 400 }}>Font Style</p>
            <FontStyleButtons
            fontStyle={effectiveStyle.fontStyle ?? 'normal'}
            textDecoration={effectiveStyle.textDecoration ?? 'none'}
            onChange={(fs, td) => onStyleChange({ fontStyle: fs, textDecoration: td })}
            />
            {effectiveStyle.textDecoration === 'underline' && (
            <UnderlineSubOptions
                decorationStyle={effectiveStyle.textDecorationStyle}
                decorationColor={effectiveStyle.textDecorationColor}
                decorationThickness={effectiveStyle.textDecorationThickness}
                decorationOffset={effectiveStyle.underlineOffset}
                onChange={(patch: any) => onStyleChange(patch)}
            />
            )}
        </div>

        {/* Advanced Text Effects */}
        <div style={{ marginTop: 20, borderTop: '1px solid var(--border-subtle)', paddingTop: 20 }}>
            <p className="section-label" style={{ margin: 0, marginBottom: 12 }}>Text Effects</p>

            {/* Drop Shadow */}
            <div style={{ marginBottom: 16 }}>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8, fontWeight: 600 }}>Drop Shadow</p>
            <NumberField label="Offset X" value={effectiveStyle.textShadowOffsetX ?? 0} min={-50} max={50} onChange={(v) => onStyleChange({ textShadowOffsetX: v })} />
            <NumberField label="Offset Y" value={effectiveStyle.textShadowOffsetY ?? 0} min={-50} max={50} onChange={(v) => onStyleChange({ textShadowOffsetY: v })} />
            <NumberField label="Blur" value={effectiveStyle.textShadowBlur ?? 4} min={0} max={20} onChange={(v) => onStyleChange({ textShadowBlur: v })} />
            <ColorField label="Color" value={effectiveStyle.textShadowColor ?? '#000000'} onChange={(v) => onStyleChange({ textShadowColor: v })} />
            </div>

            {/* Stroke / Outline */}
            <div style={{ marginBottom: 16 }}>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8, fontWeight: 600 }}>Stroke / Outline</p>
            <NumberField label="Width" value={effectiveStyle.strokeWidth ?? 0} min={0} max={8} onChange={(v) => onStyleChange({ strokeWidth: v })} />
            <ColorField label="Color" value={effectiveStyle.strokeColor ?? '#000000'} onChange={(v) => onStyleChange({ strokeColor: v })} />
            </div>

            {/* Gradient Text */}
            <div style={{ marginBottom: 16 }}>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8, fontWeight: 600 }}>Gradient Text</p>
            <ColorField label="Color 1" value={effectiveStyle.gradientColors?.[0] ?? '#ffffff'} onChange={(v) => onStyleChange({ gradientColors: [v, effectiveStyle.gradientColors?.[1] ?? '#000000'] })} />
            <ColorField label="Color 2" value={effectiveStyle.gradientColors?.[1] ?? '#000000'} onChange={(v) => onStyleChange({ gradientColors: [effectiveStyle.gradientColors?.[0] ?? '#ffffff', v] })} />
            <NumberField label="Angle" value={effectiveStyle.gradientAngle ?? 90} min={0} max={360} onChange={(v) => onStyleChange({ gradientAngle: v })} />
            </div>

            {/* Enhanced Glow */}
            <div style={{ marginBottom: 16 }}>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8, fontWeight: 600 }}>Glow</p>
            <ColorField label="Color" value={effectiveStyle.glowColor ?? '#ffffff'} onChange={(v) => onStyleChange({ glowColor: v })} />
            <NumberField label="Size" value={effectiveStyle.glowSize ?? 8} min={0} max={32} onChange={(v) => onStyleChange({ glowSize: v })} />
            <NumberField label="Layers" value={effectiveStyle.glowLayers ?? 1} min={1} max={4} onChange={(v) => onStyleChange({ glowLayers: v })} />
            </div>
        </div>
      </div>
    </div>
  );
}
