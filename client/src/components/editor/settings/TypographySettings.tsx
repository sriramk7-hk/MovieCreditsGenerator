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
  defaultValues?: Partial<StyleOverride>;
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

        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <div style={{ flex: 1 }}>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4, fontWeight: 400 }}>Font Weight</p>
            <Select value={effectiveStyle.fontWeight?.toString()}
                onValueChange={(val: any) => onStyleChange({ fontWeight: parseInt(val) })}>
                <SelectTrigger style={{ height: 26, background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}>
                <SelectValue placeholder="Select Font Weight" />
                </SelectTrigger>
                <SelectContent style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}>
                {FONT_WEIGHT.map(w => <SelectItem key={w} value={w.toString()}>{w}</SelectItem>)}
                </SelectContent>
            </Select>
            </div>
        </div>
        <div style={{ marginBottom: 16 }}>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 2, fontWeight: 400 }}>Text Transform</p>
            <Select value={effectiveStyle.textTransform ?? 'none'} onValueChange={(val: any) => onStyleChange({ textTransform: val })}>
            <SelectTrigger style={{ height: 26, background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}>
                <SelectValue placeholder="Select Text Transform" />
            </SelectTrigger>
            <SelectContent style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}>
                <SelectItem value="none">None</SelectItem>
                <SelectItem value="uppercase">Uppercase</SelectItem>
                <SelectItem value="lowercase">Lowercase</SelectItem>
                <SelectItem value="capitalize">Capitalize</SelectItem>
            </SelectContent>
            </Select>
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
