'use client';

import React from 'react';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import type {
  TemplateObject,
  OrnamentSpec,
  OrnamentPosition,
  MotionConfig,
  ScriptLanguage,
} from '@shared/types/template.types';
import type { FreeElement } from '@shared/types/project.types';
import { useProjectStore } from '../../../store/projectStore';

interface CinematicBackdropSettingsProps {
  template: TemplateObject;
  updateTemplate: (patch: Partial<TemplateObject>) => void;
}

const POSITION_OPTIONS: { value: Exclude<OrnamentPosition, { x: number; y: number }>; label: string }[] = [
  { value: 'top-center', label: 'Top center' },
  { value: 'top-left', label: 'Top left' },
  { value: 'top-right', label: 'Top right' },
  { value: 'center', label: 'Center' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'bottom-center', label: 'Bottom center' },
  { value: 'bottom-right', label: 'Bottom right' },
];

const SCRIPT_OPTIONS: { value: ScriptLanguage; label: string }[] = [
  { value: 'ta', label: 'Tamil' },
  { value: 'te', label: 'Telugu' },
  { value: 'hi', label: 'Hindi (Devanagari)' },
  { value: 'jp', label: 'Japanese' },
  { value: 'kr', label: 'Korean' },
  { value: 'zh', label: 'Chinese (SC)' },
  { value: 'ar', label: 'Arabic' },
];

const labelStyle: React.CSSProperties = { fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 };
const inputStyle: React.CSSProperties = {
  width: '100%',
  background: 'var(--bg-canvas)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--r-xs)',
  fontSize: 12,
  padding: '4px 6px',
  color: 'var(--text-primary)',
};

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

export const CinematicBackdropSettings: React.FC<CinematicBackdropSettingsProps> = ({
  template,
  updateTemplate,
}) => {
  const ornaments: OrnamentSpec[] = template.ornaments ?? [];
  const motion: MotionConfig = template.motion ?? {};
  const scriptFonts = template.fonts.scriptFonts ?? [];

  const setMotion = (patch: Partial<MotionConfig>) => updateTemplate({ motion: { ...motion, ...patch } });
  const setOrnaments = (next: OrnamentSpec[]) => updateTemplate({ ornaments: next });
  const setScriptFonts = (next: ScriptLanguage[]) =>
    updateTemplate({ fonts: { ...template.fonts, scriptFonts: next } });

  // Add-layer helpers — backdrop and border are now first-class FreeElement
  // layers, not template fields, so users get a row in the timeline and
  // inspector settings for each.
  const { addFreeElement, setSelectedFreeElement } = useProjectStore();
  const addBackdropLayer = () => {
    const id = `backdrop_${Date.now().toString(36)}`;
    const el: FreeElement = {
      id,
      type: 'backdrop',
      x: 0,
      y: 0,
      width: 1920,
      height: 1080,
      fixed: true,
      opacity: 1,
      objectFit: 'cover',
    };
    addFreeElement(el, 'bottom');
    setSelectedFreeElement(id);
  };
  const addBorderLayer = () => {
    const id = `border_${Date.now().toString(36)}`;
    const el: FreeElement = {
      id,
      type: 'border',
      x: 0,
      y: 0,
      width: 1920,
      height: 1080,
      fixed: true,
      opacity: 1,
      objectFit: 'fill',
      inset: 0,
    };
    addFreeElement(el, 'top');
    setSelectedFreeElement(id);
  };

  const addOrnament = () => {
    setOrnaments([
      ...ornaments,
      {
        id: `orn_${Date.now().toString(36)}`,
        imageUrl: '',
        position: 'top-center',
        size: { w: 120 },
        opacity: 1,
        animation: 'none',
        zLayer: 'above-content',
      },
    ]);
  };
  const patchOrnament = (idx: number, patch: Partial<OrnamentSpec>) => {
    const next = [...ornaments];
    next[idx] = { ...next[idx], ...patch };
    setOrnaments(next);
  };
  const removeOrnament = (idx: number) => {
    const next = [...ornaments];
    next.splice(idx, 1);
    setOrnaments(next);
  };

  const toggleScript = (code: ScriptLanguage) => {
    if (scriptFonts.includes(code)) setScriptFonts(scriptFonts.filter((c) => c !== code));
    else setScriptFonts([...scriptFonts, code]);
  };

  return (
    <div>
      <p className="section-label" style={{ marginBottom: 12 }}>Cinematic Layers</p>
      <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)', padding: 14, marginBottom: 20 }}>
        {/* Add-layer buttons — backdrop and border are managed as timeline layers now,
            not template fields. Click one, then paste the image URL in the inspector. */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
          <Button size="sm" variant="secondary" style={{ fontSize: 12, justifyContent: 'flex-start' }} onClick={addBackdropLayer}>
            <span style={{ marginRight: 6 }}>▨</span> + Add backdrop layer
          </Button>
          <Button size="sm" variant="secondary" style={{ fontSize: 12, justifyContent: 'flex-start' }} onClick={addBorderLayer}>
            <span style={{ marginRight: 6 }}>▢</span> + Add border layer
          </Button>
          <span style={{ fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.4, marginTop: 2 }}>
            Layers appear in the timeline. Click a layer to edit its image URL, blend mode, opacity, and inset.
          </span>
        </div>

        {/* Motion */}
        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 14, marginTop: 6 }}>
          <div style={labelStyle}>Scroll easing</div>
          <select
            value={motion.easing ?? 'linear'}
            onChange={(e) => setMotion({ easing: e.target.value as MotionConfig['easing'] })}
            style={{ ...inputStyle, marginBottom: 12 }}
          >
            <option value="linear">Linear (default)</option>
            <option value="material">Material ease-in/out</option>
            <option value="cinema">Cinema (soft settle)</option>
          </select>

          {motion.easing && motion.easing !== 'linear' && (
            <>
              <SliderRow
                label="Ease-in"
                value={motion.easeInSec ?? 1}
                min={0}
                max={3}
                step={0.1}
                unit="s"
                onChange={(v: number) => setMotion({ easeInSec: v })}
              />
              <SliderRow
                label="Ease-out"
                value={motion.easeOutSec ?? 1}
                min={0}
                max={3}
                step={0.1}
                unit="s"
                onChange={(v: number) => setMotion({ easeOutSec: v })}
              />
            </>
          )}

          <SliderRow
            label="Edge fade"
            value={motion.edgeFadePercent ?? 0}
            min={0}
            max={30}
            step={1}
            unit="%"
            onChange={(v: number) => setMotion({ edgeFadePercent: v })}
          />

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
            <input
              type="checkbox"
              checked={motion.motionBlur === true}
              onChange={(e) => setMotion({ motionBlur: e.target.checked })}
            />
            Motion blur when scroll velocity exceeds
            <input
              type="number"
              value={motion.motionBlurThresholdPps ?? 80}
              min={20}
              max={400}
              onChange={(e) => setMotion({ motionBlurThresholdPps: parseInt(e.target.value) })}
              disabled={!motion.motionBlur}
              style={{ ...inputStyle, width: 60, padding: '2px 4px' }}
            />
            px/s
          </label>
        </div>

        {/* Script fonts */}
        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 14, marginTop: 6 }}>
          <div style={labelStyle}>Script fonts (multi-language preload)</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {SCRIPT_OPTIONS.map((s) => (
              <Button
                key={s.value}
                size="sm"
                variant={scriptFonts.includes(s.value) ? 'gold' : 'secondary'}
                style={{ fontSize: 11 }}
                onClick={() => toggleScript(s.value)}
              >
                {s.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Ornaments */}
        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 14, marginTop: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Ornaments</span>
            <Button size="sm" variant="secondary" onClick={addOrnament} style={{ fontSize: 11 }}>+ add</Button>
          </div>
          {ornaments.length === 0 ? (
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
              No ornaments. Add a decorative asset (e.g. corner flower, top emblem).
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {ornaments.map((orn, idx) => (
                <div
                  key={orn.id}
                  style={{
                    background: 'var(--bg-canvas)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--r-xs)',
                    padding: 8,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="text"
                      value={orn.imageUrl}
                      onChange={(e) => patchOrnament(idx, { imageUrl: e.target.value })}
                      placeholder="Image URL"
                      style={{ ...inputStyle, flex: 1 }}
                    />
                    <button
                      onClick={() => removeOrnament(idx)}
                      style={{
                        background: 'transparent',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--r-xs)',
                        color: 'var(--text-secondary)',
                        padding: '2px 8px',
                        cursor: 'pointer',
                      }}
                      title="Remove ornament"
                    >
                      ✕
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <select
                      value={typeof orn.position === 'string' ? orn.position : 'top-center'}
                      onChange={(e) => patchOrnament(idx, { position: e.target.value as any })}
                      style={{ ...inputStyle, flex: 1 }}
                    >
                      {POSITION_OPTIONS.map((p) => (
                        <option key={p.value} value={p.value}>{p.label}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      value={orn.size.w}
                      onChange={(e) => patchOrnament(idx, { size: { ...orn.size, w: parseInt(e.target.value) || 0 } })}
                      placeholder="w"
                      style={{ ...inputStyle, width: 60 }}
                      title="width px"
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <select
                      value={orn.animation ?? 'none'}
                      onChange={(e) => patchOrnament(idx, { animation: e.target.value as any })}
                      style={{ ...inputStyle, flex: 1 }}
                    >
                      <option value="none">no animation</option>
                      <option value="pulse">pulse</option>
                      <option value="sway">sway</option>
                      <option value="fade-in">fade in</option>
                    </select>
                    <select
                      value={orn.zLayer ?? 'above-content'}
                      onChange={(e) => patchOrnament(idx, { zLayer: e.target.value as any })}
                      style={{ ...inputStyle, flex: 1 }}
                    >
                      <option value="behind-content">behind content</option>
                      <option value="above-content">above content</option>
                      <option value="above-border">above border</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
