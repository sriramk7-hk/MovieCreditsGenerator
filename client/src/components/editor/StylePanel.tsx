'use client';

import React, { useEffect, useMemo } from 'react';
import { useCreditsStore } from '../../store/creditsStore';
import { useTemplateStore } from '../../store/templateStore';
import { ALL_FONT_NAMES } from '@/lib/fonts';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { useProjectStore } from '../../store/projectStore';

// Modular Settings Components
import { ScrollSettings } from './settings/ScrollSettings';
import { CardSettings } from './settings/CardSettings';
import { SpacingSettings } from './settings/SpacingSettings';
import { SplitScreenSettings } from './settings/SplitScreenSettings';
const GOOGLE_FONTS = ALL_FONT_NAMES;

type FontStyleValue = 'normal' | 'italic';
type TextDecorationValue = 'none' | 'underline' | 'line-through';

function FontStyleButtons({ fontStyle = 'normal', textDecoration = 'none', onChange }: {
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
  onChange: (patch: { decorationStyle?: string; decorationColor?: string; decorationThickness?: number; decorationOffset?: number }) => void;
}
function UnderlineSubOptions({ decorationStyle, decorationColor, decorationThickness, decorationOffset, onChange }: UnderlineSubOptionsProps) {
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
            <button key={s} style={btn(activeStyle === s)} onClick={() => onChange({ decorationStyle: s })}>{s}</button>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Line Color</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{decorationColor ?? '#ffffff'}</span>
          <input type="color" value={decorationColor ?? '#ffffff'} onChange={(e) => onChange({ decorationColor: e.target.value })}
            style={{ width: 28, height: 28, borderRadius: 'var(--r-xs)', border: '1px solid var(--border-default)', background: 'transparent', cursor: 'pointer', padding: 2 }} />
        </div>
      </div>
      <div style={{ marginBottom: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Thickness</span>
          <span style={{ fontSize: 11, color: 'var(--gold-20)', fontWeight: 600 }}>{decorationThickness ?? 1}px</span>
        </div>
        <input type="range" min={1} max={20} value={decorationThickness ?? 1}
          onChange={(e) => onChange({ decorationThickness: parseInt(e.target.value) })}
          style={{ width: '100%', accentColor: 'var(--gold-30)', height: 4 }} />
      </div>
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Offset</span>
          <span style={{ fontSize: 11, color: 'var(--gold-20)', fontWeight: 600 }}>{decorationOffset ?? 2}px</span>
        </div>
        <input type="range" min={0} max={30} value={decorationOffset ?? 2}
          onChange={(e) => onChange({ decorationOffset: parseInt(e.target.value) })}
          style={{ width: '100%', accentColor: 'var(--gold-30)', height: 4 }} />
      </div>
    </div>
  );
}

interface ColorFieldProps { label: string; value: string; onChange: (v: string) => void }
function ColorField({ label, value, onChange }: ColorFieldProps) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
      <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{value}</span>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)}
          style={{ width: 28, height: 28, borderRadius: 'var(--r-xs)', border: '1px solid var(--border-default)', background: 'transparent', cursor: 'pointer', padding: 2 }}
        />
      </div>
    </div>
  );
}

interface NumberFieldProps { label: string; value: number; min?: number; max?: number; noMargin?: boolean; onChange: (v: number) => void }
function NumberField({ label, value, min = 8, max = 120, noMargin, onChange }: NumberFieldProps) {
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

export function StylePanel() {
  const { template, syncCssVars } = useTemplateStore();

  const schema = useCreditsStore((s) => s.schema);
  const selectedItem = useCreditsStore((s) => s.selectedItem);

  const { project, activeVideoId, updateTemplateModifications, setElementOverride, clearElementOverride, updateSequence } = useProjectStore();

  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);

  // Derive active selection context
  const activeSelection = useMemo(() => {
    if (!schema || !selectedItem) return null;
    if (selectedItem.type === 'dept') {
      const dept = schema.departments.find((d) => (d._id || d.id) === selectedItem.id);
      return dept ? { type: 'department' as const, name: dept.name, data: dept } : null;
    }
    for (const dept of schema.departments) {
      if (selectedItem.type === 'role') {
        const role = dept.roles.find((r) => (r._id || r.id) === selectedItem.id);
        if (role) return { type: 'role' as const, name: role.title, data: role };
      }
      if (selectedItem.type === 'entry') {
        for (const role of dept.roles) {
          const entry = role.entries.find((e) => (e._id || e.id) === selectedItem.id);
          if (entry) return { type: 'entry' as const, name: entry.name, data: entry };
        }
      }
    }
    return null;
  }, [schema, selectedItem]);

  const getActiveSelectionOverride = () => {
    if (!activeSelection || !activeVideo) return null;
    const arrayName = `${activeSelection.type}Overrides` as keyof typeof activeVideo;
    const overridesArray = activeVideo[arrayName] as any[];
    return overridesArray?.find((o: any) => o.targetId === (activeSelection.data._id || activeSelection.data.id))?.overrides;
  };

  const currentOverride = getActiveSelectionOverride();

  const handleOverrideChange = (mods: any) => {
    if (!activeSelection) return;
    setElementOverride(activeSelection.type, activeSelection.data._id || activeSelection.data.id, mods);
  };

  const handleClearOverride = () => {
    if (!activeSelection) return;
    clearElementOverride(activeSelection.type, activeSelection.data._id || activeSelection.data.id);
  };

  // Resolve template with modifications
  const mods = activeVideo?.templateModifications || {};
  const currentColors = {
    background: mods.colors?.background ?? template?.colors.background ?? '#000000',
    entryName: mods.colors?.entryName ?? template?.colors.entryName ?? '#ffffff',
    characterName: mods.colors?.characterName ?? template?.colors.characterName ?? '#cccccc',
    roleTitle: mods.colors?.roleTitle ?? template?.colors.roleTitle ?? '#a4f4aa',
    departmentHeader: mods.colors?.departmentHeader ?? template?.colors.departmentHeader ?? '#9320df',
    accent: mods.colors?.accent ?? template?.colors.accent ?? '#ffd700',
  };
  const currentFonts = {
    departmentHeader: mods.fonts?.departmentHeader ?? template?.fonts.departmentHeader ?? { family: 'Cinzel', size: 36, weight: 600, style: 'normal' },
    roleTitle: mods.fonts?.roleTitle ?? template?.fonts.roleTitle ?? { family: 'EB Garamond', size: 28, weight: 400, style: 'italic' },
    entryName: mods.fonts?.entryName ?? template?.fonts.entryName ?? { family: 'Inter', size: 24, weight: 400, style: 'normal' },
    characterName: mods.fonts?.characterName ?? template?.fonts.characterName ?? { family: 'Inter', size: 24, weight: 400, style: 'italic' },
  };
  const currentLayout = {
    layoutType: mods.layout?.layoutType ?? template?.layout.layoutType ?? 'scroll',
    columns: mods.layout?.columns ?? template?.layout.columns ?? 1,
    scrollSpeed: mods.layout?.scrollSpeed ?? template?.layout.scrollSpeed ?? 50,
    secondsPerCard: mods.layout?.secondsPerCard ?? template?.layout.secondsPerCard ?? 3,
    animationType: mods.layout?.animationType ?? template?.layout.animationType ?? 'fade',
    fps: mods.layout?.fps ?? template?.layout.fps ?? 30,
    splitPosition: mods.layout?.splitPosition ?? template?.layout.splitPosition ?? 'right',
    splitRatio: mods.layout?.splitRatio ?? template?.layout.splitRatio ?? 0.5,
    characterPosition: mods.layout?.characterPosition ?? template?.layout?.characterPosition ?? 'right',
    resolution: mods.layout?.resolution ?? template?.layout.resolution ?? { width: 1920, height: 1080 },
    roleTitlePosition: mods.layout?.roleTitlePosition ?? template?.layout?.roleTitlePosition ?? 'top'
  } as any; // Cast to any or LayoutConfig to satisfy settings components
  const currentSpacing = {
    lineHeight: mods.spacing?.lineHeight ?? template?.spacing.lineHeight ?? 48,
    departmentGap: mods.spacing?.departmentGap ?? template?.spacing.departmentGap ?? 80,
    roleGap: mods.spacing?.roleGap ?? template?.spacing.roleGap ?? 40,
    entryGap: mods.spacing?.entryGap ?? template?.spacing.entryGap ?? 12,
    titleEntryGap: mods.spacing?.titleEntryGap ?? template?.spacing.titleEntryGap ?? 16,
    topPadding: mods.spacing?.topPadding ?? template?.spacing.topPadding ?? 1080,
    bottomPadding: mods.spacing?.bottomPadding ?? template?.spacing.bottomPadding ?? 1080,
  };
  const currentImageStyle = {
    maxWidth: mods.imageStyle?.maxWidth ?? template?.imageStyle?.maxWidth ?? 80,
    maxHeight: mods.imageStyle?.maxHeight ?? template?.imageStyle?.maxHeight ?? 200,
    borderRadius: mods.imageStyle?.borderRadius ?? template?.imageStyle?.borderRadius ?? 0,
    opacity: mods.imageStyle?.opacity ?? template?.imageStyle?.opacity ?? 1,
    objectFit: mods.imageStyle?.objectFit ?? template?.imageStyle?.objectFit ?? 'contain',
    alignment: mods.imageStyle?.alignment ?? template?.imageStyle?.alignment ?? 'center',
  };

  // Sync CSS vars dynamically incorporating modifications
  useEffect(() => {
    if (!template) return;
    const mergedObj = {
      ...template,
      colors: currentColors,
      fonts: currentFonts,
      layout: currentLayout,
      spacing: currentSpacing,
    };
    syncCssVars(mergedObj as any);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mods, template, syncCssVars]);

  if (!template) return (
    <div style={{ padding: 24, color: 'var(--text-muted)', fontSize: 13, textAlign: 'center' }}>
      No template selected
    </div>
  );

  console.log("Role title Position", currentLayout.roleTitlePosition)

  return (
    <div style={{ padding: '0 16px' }}>

      {/* Selected Item Override Section */}
      {activeSelection && (
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <p className="section-label" style={{ margin: 0 }}>Selected Override</p>
            {currentOverride && Object.keys(currentOverride).length > 0 && (
              <Button onClick={handleClearOverride} variant="ghost" size="xs" className="text-[10px]">
                Clear
              </Button>
            )}
          </div>
          <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)', padding: 14, border: '1px solid var(--border-gold)' }}>
            <p style={{ fontSize: 10, color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 4 }}>{activeSelection.type}</p>
            <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 12 }}>{activeSelection.name}</p>

            <ColorField label="Text color" value={currentOverride?.color ?? (activeSelection.type === 'department' ? currentColors.departmentHeader : activeSelection.type === 'role' ? currentColors.roleTitle : currentColors.entryName)}
              onChange={(v) => handleOverrideChange({ color: v })} />

            <NumberField label="Font Size" value={currentOverride?.fontSize ?? (activeSelection.type === 'department' ? currentFonts.departmentHeader.size : activeSelection.type === 'role' ? currentFonts.roleTitle.size : currentFonts.entryName.size)}
              onChange={(v) => handleOverrideChange({ fontSize: v })} />

            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4, fontWeight: 400 }}>Font Weight</p>
                <Select value={currentOverride?.fontWeight?.toString()}
                  onValueChange={(val: any) => handleOverrideChange({ fontWeight: parseInt(val) })}>
                  <SelectTrigger style={{ height: 26, background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}>
                    <SelectValue placeholder="Select Font Weight" />
                  </SelectTrigger>
                  <SelectContent style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}>
                    {[100, 200, 300, 400, 500, 600, 700, 800, 900].map(w => <SelectItem key={w} value={w.toString()}>{w}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div style={{ marginBottom: 16 }}>
              <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 2, fontWeight: 400 }}>Font Style</p>
              <FontStyleButtons
                fontStyle={currentOverride?.fontStyle ?? 'normal'}
                textDecoration={currentOverride?.textDecoration ?? 'none'}
                onChange={(fs, td) => handleOverrideChange({ fontStyle: fs, textDecoration: td })}
              />
              {currentOverride?.textDecoration === 'underline' && (
                <div style={{ marginTop: 10, padding: 10, background: 'var(--bg-canvas)', borderRadius: 'var(--r-xs)', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ marginBottom: 10 }}>
                    <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 6 }}>Line Style</p>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {(['solid', 'dashed', 'dotted', 'wavy', 'double'] as const).map(s => (
                        <button key={s} onClick={() => handleOverrideChange({ textDecorationStyle: s })} style={{
                          padding: '2px 7px', fontSize: 11, border: '1px solid',
                          borderColor: (currentOverride?.textDecorationStyle ?? 'solid') === s ? 'var(--gold-30)' : 'var(--border-default)',
                          background: (currentOverride?.textDecorationStyle ?? 'solid') === s ? 'var(--gold-glow)' : 'transparent',
                          color: (currentOverride?.textDecorationStyle ?? 'solid') === s ? 'var(--gold-20)' : 'var(--text-muted)',
                          borderRadius: 'var(--r-xs)', cursor: 'pointer',
                        }}>{s}</button>
                      ))}
                    </div>
                  </div>
                  <ColorField label="Line Color" value={currentOverride?.textDecorationColor ?? currentOverride?.color ?? '#ffffff'} onChange={(v) => handleOverrideChange({ textDecorationColor: v })} />
                  <NumberField label="Thickness" value={currentOverride?.textDecorationThickness ?? 1} min={1} max={20} onChange={(v) => handleOverrideChange({ textDecorationThickness: v })} />
                  <NumberField label="Offset" value={currentOverride?.underlineOffset ?? 2} min={0} max={30} noMargin onChange={(v) => handleOverrideChange({ underlineOffset: v })} />
                </div>
              )}
            </div>

            {(activeSelection.type === 'department' || activeSelection.type === 'role' || activeSelection.type === 'entry') && (
              <div style={{ marginBottom: 16 }}>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  {activeSelection.type === 'department' ? 'Department Name' : activeSelection.type === 'role' ? 'Role Title' : 'Name'}
                </p>
                <input
                  type="text"
                  placeholder={activeSelection.type === 'department' ? "e.g. CAST" : activeSelection.type === 'role' ? "e.g. Directed by" : "e.g. John Doe"}
                  value={activeSelection.type === 'department' ? (activeSelection.data as any).name : activeSelection.type === 'role' ? (activeSelection.data as any).title : (activeSelection.data as any).name}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (activeSelection.type === 'department') {
                      useCreditsStore.getState().updateDepartmentName(activeSelection.data._id || activeSelection.data.id, val);
                    } else if (activeSelection.type === 'role') {
                      useCreditsStore.getState().updateRoleTitle(activeSelection.data._id || activeSelection.data.id, val);
                    } else {
                      useCreditsStore.getState().updateEntryName(activeSelection.data._id || activeSelection.data.id, val);
                    }
                  }}
                  style={{
                    width: '100%',
                    background: 'var(--bg-canvas)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--r-xs)',
                    padding: '8px 10px',
                    fontSize: 13,
                    color: 'var(--text-primary)',
                    fontFamily: 'inherit',
                    marginBottom: 8
                  }}
                />

                {activeSelection.type === 'role' && (
                  <div style={{ marginTop: 12, borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
                    <div style={{ marginBottom: 12 }}>
                      <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>Title Position</p>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {(['top', 'left'] as const).map((pos) => (
                          <Button key={pos} size="sm" style={{ flex: 1, fontSize: 10, padding: '0 4px' }}
                            variant={(currentOverride?.roleTitlePosition ?? template.layout?.roleTitlePosition ?? 'top') === pos ? 'gold' : 'secondary'}
                            onClick={() => handleOverrideChange({ roleTitlePosition: pos })}
                          >
                            {pos === 'top' ? '↓ Top' : '← Left'}
                          </Button>
                        ))}
                      </div>
                    </div>

                    <div style={{ marginBottom: 12 }}>
                      <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>Character Position</p>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {(['left', 'right'] as const).map((pos) => (
                          <Button key={pos} size="sm" style={{ flex: 1, fontSize: 10, padding: '0 4px' }}
                            variant={(currentOverride?.characterPosition || template.layout.characterPosition) === pos ? 'gold' : 'secondary'}
                            onClick={() => handleOverrideChange({ characterPosition: pos })}
                          >
                            {pos === 'left' ? 'Left' : 'Right'}
                          </Button>
                        ))}
                      </div>
                    </div>

                    <div style={{ marginBottom: 4 }}>
                      <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>Columns</p>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {([1, 2, 3] as const).map((c) => (
                          <Button key={c} size="sm" style={{ flex: 1, fontSize: 10, padding: '0 4px' }}
                            variant={(currentOverride?.columns || template.layout.columns) === c ? 'gold' : 'secondary'}
                            onClick={() => handleOverrideChange({ columns: c })}
                          >
                            {c} col
                          </Button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeSelection.type === 'entry' && (activeSelection.data as any).type === 'image' && (
                  <div style={{ marginTop: 12, borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
                    <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>Image URL</p>
                    <input
                      type="text"
                      value={(activeSelection.data as any).imageUrl || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        useCreditsStore.getState().updateEntryImageUrl(activeSelection.data._id || activeSelection.data.id, val);
                      }}
                      placeholder="https://example.com/logo.png"
                      style={{
                        width: '100%',
                        background: 'var(--bg-canvas)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--r-xs)',
                        padding: '8px 10px',
                        fontSize: 13,
                        color: 'var(--text-primary)',
                        fontFamily: 'inherit',
                        marginBottom: 12,
                      }}
                    />
                    <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>Image Overrides</p>
                    <NumberField label="Max Width" value={currentOverride?.imageMaxWidth ?? currentImageStyle.maxWidth} min={10} max={800}
                      onChange={(v) => handleOverrideChange({ imageMaxWidth: v })} />
                    <NumberField label="Max Height (px)" value={currentOverride?.imageMaxHeight ?? currentImageStyle.maxHeight} min={40} max={800}
                      onChange={(v) => handleOverrideChange({ imageMaxHeight: v })} />
                    <NumberField label="Border Radius (px)" value={currentOverride?.imageBorderRadius ?? currentImageStyle.borderRadius} min={0} max={100}
                      onChange={(v) => handleOverrideChange({ imageBorderRadius: v })} />
                    <div style={{ marginBottom: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Opacity</span>
                        <span style={{ fontSize: 11, color: 'var(--gold-20)', fontWeight: 600 }}>{((currentOverride?.imageOpacity ?? currentImageStyle.opacity) * 100).toFixed(0)}%</span>
                      </div>
                      <input type="range" min={0} max={100} value={Math.round((currentOverride?.imageOpacity ?? currentImageStyle.opacity) * 100)}
                        onChange={(e) => handleOverrideChange({ imageOpacity: parseInt(e.target.value) / 100 })}
                        style={{ width: '100%', accentColor: 'var(--gold-30)', height: 4 }}
                      />
                    </div>
                    <div style={{ marginBottom: 8 }}>
                      <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>Object Fit</p>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {(['contain', 'cover', 'fill'] as const).map((fit) => (
                          <Button key={fit} size="sm" style={{ flex: 1, fontSize: 10, padding: '0 4px' }}
                            variant={(currentOverride?.imageObjectFit ?? currentImageStyle.objectFit) === fit ? 'gold' : 'secondary'}
                            onClick={() => handleOverrideChange({ imageObjectFit: fit })}
                          >{fit}</Button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Template Modifications Section (Project Level) */}
      <p className="section-label" style={{ marginBottom: 12 }}>Project Colors</p>
      <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)', padding: 14, marginBottom: 20 }}>
        <ColorField label="Background" value={currentColors.background} onChange={(v) => updateTemplateModifications({ colors: { ...mods.colors, background: v } as any })} />
        <ColorField label="Entry Name Color" value={currentColors.entryName} onChange={(v) => updateTemplateModifications({ colors: { ...mods.colors, entryName: v } as any })} />
        <ColorField label="Character Color" value={currentColors.characterName} onChange={(v) => updateTemplateModifications({ colors: { ...mods.colors, characterName: v } as any })} />
        <ColorField label="Role Title Color" value={currentColors.roleTitle} onChange={(v) => updateTemplateModifications({ colors: { ...mods.colors, roleTitle: v } as any })} />
        {/* <ColorField label="Dept. Header" value={currentColors.departmentHeader} onChange={(v) => updateTemplateModifications({ colors: { ...mods.colors, departmentHeader: v } as any })} /> */}
      </div>

      <p className="section-label" style={{ marginBottom: 12 }}>Typography Mods</p>
      <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)', padding: 14, marginBottom: 20 }}>

        {/* DEPARTMENT STYLE */}
        { /* <div style={{ marginBottom: 20 }}>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6, fontWeight: 600 }}>Dept Header Font</p>
          <div style={{ marginBottom: 12 }}>
            <Select value={currentFonts.departmentHeader.family}
              onValueChange={(val) => updateTemplateModifications({ fonts: { ...currentFonts, departmentHeader: { ...currentFonts.departmentHeader, family: val } } as any })}>
              <SelectTrigger className="w-full" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}>
                <SelectValue placeholder="Select Font" />
              </SelectTrigger>
              <SelectContent style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}>
                {GOOGLE_FONTS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div style={{ flex: 2, marginBottom: 12 }}>
            <NumberField label="Dept Font Size" value={currentFonts.departmentHeader.size} noMargin
              onChange={(v) => updateTemplateModifications({ fonts: { ...currentFonts, departmentHeader: { ...currentFonts.departmentHeader, size: v } } as any })} />
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4, fontWeight: 600 }}>Dept Weight</p>
            <Select value={currentFonts.departmentHeader.weight?.toString()}
              onValueChange={(val: any) => updateTemplateModifications({ fonts: { ...currentFonts, departmentHeader: { ...currentFonts.departmentHeader, weight: parseInt(val) } } as any })}>
              <SelectTrigger style={{ height: 26, background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}>
                <SelectValue placeholder="Weight" />
              </SelectTrigger>
              <SelectContent style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}>
                {[100, 200, 300, 400, 500, 600, 700, 800, 900].map(w => <SelectItem key={w} value={w.toString()}>{w}</SelectItem>)}
              </SelectContent>
            </Select>
            <FontStyleButtons
              fontStyle={currentFonts.departmentHeader.style ?? 'normal'}
              textDecoration={currentFonts.departmentHeader.decoration ?? 'none'}
              onChange={(fs, td) => updateTemplateModifications({ fonts: { ...currentFonts, departmentHeader: { ...currentFonts.departmentHeader, style: fs, decoration: td } } as any })}
            />
          </div>
        </div>
        <div className="style-divider" /> */ }

        <div style={{ marginBottom: 20 }}>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6, fontWeight: 600 }}>Role Title Font</p>
          <div style={{ marginBottom: 12 }}>
            <Select value={currentFonts.roleTitle.family}
              onValueChange={(val) => updateTemplateModifications({ fonts: { ...currentFonts, roleTitle: { ...currentFonts.roleTitle, family: val } } as any })}>
              <SelectTrigger className="w-full" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}>
                <SelectValue placeholder="Select Font" />
              </SelectTrigger>
              <SelectContent style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}>
                {GOOGLE_FONTS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', marginBottom: 12 }}>
            <div style={{ flex: 2 }}>
              <NumberField label="Role Font Size" value={currentFonts.roleTitle.size} noMargin
                onChange={(v) => updateTemplateModifications({ fonts: { ...currentFonts, roleTitle: { ...currentFonts.roleTitle, size: v } } as any })} />
            </div>
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4, fontWeight: 600 }}>Role Weight</p>
            <Select value={currentFonts.roleTitle.weight?.toString()}
              onValueChange={(val: any) => updateTemplateModifications({ fonts: { ...currentFonts, roleTitle: { ...currentFonts.roleTitle, weight: parseInt(val) } } as any })}>
              <SelectTrigger style={{ height: 26, background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}>
                <SelectValue placeholder="Weight" />
              </SelectTrigger>
              <SelectContent style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}>
                {[100, 200, 300, 400, 500, 600, 700, 800, 900].map(w => <SelectItem key={w} value={w.toString()}>{w}</SelectItem>)}
              </SelectContent>
            </Select>
            <FontStyleButtons
              fontStyle={currentFonts.roleTitle.style ?? 'normal'}
              textDecoration={currentFonts.roleTitle.decoration ?? 'none'}
              onChange={(fs, td) => updateTemplateModifications({ fonts: { ...currentFonts, roleTitle: { ...currentFonts.roleTitle, style: fs, decoration: td } } as any })}
            />
            {currentFonts.roleTitle.decoration === 'underline' && (
              <UnderlineSubOptions
                decorationStyle={currentFonts.roleTitle.decorationStyle}
                decorationColor={currentFonts.roleTitle.decorationColor}
                decorationThickness={currentFonts.roleTitle.decorationThickness}
                decorationOffset={currentFonts.roleTitle.decorationOffset}
                onChange={(patch) => updateTemplateModifications({ fonts: { ...currentFonts, roleTitle: { ...currentFonts.roleTitle, ...patch } } as any })}
              />
            )}
          </div>
        </div>
        <div className="style-divider" />
        <div style={{ marginBottom: 20 }}>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6, fontWeight: 600 }}>Entry Name Font</p>
          <div style={{ marginBottom: 12 }}>
            <Select value={currentFonts.entryName.family}
              onValueChange={(val) => updateTemplateModifications({ fonts: { ...currentFonts, entryName: { ...currentFonts.entryName, family: val } } as any })}>
              <SelectTrigger className="w-full" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}>
                <SelectValue placeholder="Select Font" />
              </SelectTrigger>
              <SelectContent style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}>
                {GOOGLE_FONTS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', marginBottom: 12 }}>
            <div style={{ flex: 2 }}>
              <NumberField label="Entry Font Size" value={currentFonts.entryName.size} noMargin
                onChange={(v) => updateTemplateModifications({ fonts: { ...currentFonts, entryName: { ...currentFonts.entryName, size: v } } as any })} />
            </div>
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4, fontWeight: 600 }}>Entry Weight</p>
            <Select value={currentFonts.entryName.weight?.toString()}
              onValueChange={(val: any) => updateTemplateModifications({ fonts: { ...currentFonts, entryName: { ...currentFonts.entryName, weight: parseInt(val) } } as any })}>
              <SelectTrigger style={{ height: 26, background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}>
                <SelectValue placeholder="Weight" />
              </SelectTrigger>
              <SelectContent style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}>
                {[100, 200, 300, 400, 500, 600, 700, 800, 900].map(w => <SelectItem key={w} value={w.toString()}>{w}</SelectItem>)}
              </SelectContent>
            </Select>
            <FontStyleButtons
              fontStyle={currentFonts.entryName.style ?? 'normal'}
              textDecoration={currentFonts.entryName.decoration ?? 'none'}
              onChange={(fs, td) => updateTemplateModifications({ fonts: { ...currentFonts, entryName: { ...currentFonts.entryName, style: fs, decoration: td } } as any })}
            />
            {currentFonts.entryName.decoration === 'underline' && (
              <UnderlineSubOptions
                decorationStyle={currentFonts.entryName.decorationStyle}
                decorationColor={currentFonts.entryName.decorationColor}
                decorationThickness={currentFonts.entryName.decorationThickness}
                decorationOffset={currentFonts.entryName.decorationOffset}
                onChange={(patch) => updateTemplateModifications({ fonts: { ...currentFonts, entryName: { ...currentFonts.entryName, ...patch } } as any })}
              />
            )}
          </div>
        </div>
        <div className="style-divider" />
        <div style={{ marginBottom: 0 }}>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6, fontWeight: 600 }}>Character Font</p>
          <div style={{ marginBottom: 12 }}>
            <Select value={currentFonts.characterName?.family || currentFonts.entryName.family}
              onValueChange={(val) => updateTemplateModifications({ fonts: { ...currentFonts, characterName: { ...(currentFonts.characterName || currentFonts.entryName), family: val } } as any })}>
              <SelectTrigger className="w-full" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}>
                <SelectValue placeholder="Select Font" />
              </SelectTrigger>
              <SelectContent style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}>
                {GOOGLE_FONTS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', marginBottom: 12 }}>
            <div style={{ flex: 2 }}>
              <NumberField label="Character Font Size" value={currentFonts.characterName?.size || currentFonts.entryName.size} noMargin
                onChange={(v) => updateTemplateModifications({ fonts: { ...currentFonts, characterName: { ...(currentFonts.characterName || currentFonts.entryName), size: v } } as any })} />
            </div>
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4, fontWeight: 600 }}>Character Weight</p>
            <Select value={(currentFonts.characterName?.weight || currentFonts.entryName.weight)?.toString()}
              onValueChange={(val: any) => updateTemplateModifications({ fonts: { ...currentFonts, characterName: { ...(currentFonts.characterName || currentFonts.entryName), weight: parseInt(val) } } as any })}>
              <SelectTrigger style={{ height: 26, background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}>
                <SelectValue placeholder="Weight" />
              </SelectTrigger>
              <SelectContent style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-default)' }}>
                {[100, 200, 300, 400, 500, 600, 700, 800, 900].map(w => <SelectItem key={w} value={w.toString()}>{w}</SelectItem>)}
              </SelectContent>
            </Select>
            <FontStyleButtons
              fontStyle={(currentFonts.characterName?.style ?? currentFonts.entryName.style) ?? 'normal'}
              textDecoration={(currentFonts.characterName?.decoration ?? currentFonts.entryName.decoration) ?? 'none'}
              onChange={(fs, td) => updateTemplateModifications({ fonts: { ...currentFonts, characterName: { ...(currentFonts.characterName || currentFonts.entryName), style: fs, decoration: td } } as any })}
            />
            {((currentFonts.characterName?.decoration ?? currentFonts.entryName.decoration) === 'underline') && (
              <UnderlineSubOptions
                decorationStyle={currentFonts.characterName?.decorationStyle}
                decorationColor={currentFonts.characterName?.decorationColor}
                decorationThickness={currentFonts.characterName?.decorationThickness}
                decorationOffset={currentFonts.characterName?.decorationOffset}
                onChange={(patch) => updateTemplateModifications({ fonts: { ...currentFonts, characterName: { ...(currentFonts.characterName || currentFonts.entryName), ...patch } } as any })}
              />
            )}
          </div>
        </div>
      </div>

      <p className="section-label" style={{ marginBottom: 12 }}>Image Styles</p>
      <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)', padding: 14, marginBottom: 20 }}>
        <NumberField label="Max Width" value={currentImageStyle.maxWidth} min={10} max={800}
          onChange={(v) => updateTemplateModifications({ imageStyle: { ...currentImageStyle, maxWidth: v } } as any)} />
        <NumberField label="Max Height (px)" value={currentImageStyle.maxHeight} min={40} max={800}
          onChange={(v) => updateTemplateModifications({ imageStyle: { ...currentImageStyle, maxHeight: v } } as any)} />
        <NumberField label="Border Radius (px)" value={currentImageStyle.borderRadius} min={0} max={100}
          onChange={(v) => updateTemplateModifications({ imageStyle: { ...currentImageStyle, borderRadius: v } } as any)} />
        <div style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Opacity</span>
            <span style={{ fontSize: 11, color: 'var(--gold-20)', fontWeight: 600 }}>{(currentImageStyle.opacity * 100).toFixed(0)}%</span>
          </div>
          <input type="range" min={0} max={100} value={Math.round(currentImageStyle.opacity * 100)}
            onChange={(e) => updateTemplateModifications({ imageStyle: { ...currentImageStyle, opacity: parseInt(e.target.value) / 100 } } as any)}
            style={{ width: '100%', accentColor: 'var(--gold-30)', height: 4 }}
          />
        </div>
        <div style={{ marginBottom: 12 }}>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>Object Fit</p>
          <div style={{ display: 'flex', gap: 4 }}>
            {(['contain', 'cover', 'fill'] as const).map((fit) => (
              <Button key={fit} size="sm" style={{ flex: 1, fontSize: 10, padding: '0 4px' }}
                variant={currentImageStyle.objectFit === fit ? 'gold' : 'secondary'}
                onClick={() => updateTemplateModifications({ imageStyle: { ...currentImageStyle, objectFit: fit } } as any)}
              >{fit}</Button>
            ))}
          </div>
        </div>
        <div style={{ marginBottom: 4 }}>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>Alignment</p>
          <div style={{ display: 'flex', gap: 4 }}>
            {(['left', 'center', 'right'] as const).map((align) => (
              <Button key={align} size="sm" style={{ flex: 1, fontSize: 10, padding: '0 4px' }}
                variant={currentImageStyle.alignment === align ? 'gold' : 'secondary'}
                onClick={() => updateTemplateModifications({ imageStyle: { ...currentImageStyle, alignment: align } } as any)}
              >{align}</Button>
            ))}
          </div>
        </div>
      </div>

      <p className="section-label" style={{ marginBottom: 12 }}>Timing &amp; Layout</p>
      <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)', padding: 14, marginBottom: 20 }}>
        {/* NOTE: Decision to implementit later */}
        {/* <div style={{ marginBottom: 16 }}>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>Layout Mode</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(['scroll', 'title-cards', 'split-screen'] as const).map((type) => (
              <Button key={type} size="sm" style={{ flex: '1 1 45%', fontSize: 10, padding: '0 4px', marginBottom: 4 }}
                variant={currentLayout.layoutType === type ? 'gold' : 'secondary'}
                onClick={() => updateTemplateModifications({ layout: { ...currentLayout, layoutType: type } as any })}
              >
                {type === 'title-cards' ? 'Cards' :
                  type === 'split-screen' ? 'Split' :
                    type.charAt(0).toUpperCase() + type.slice(1)}
              </Button>
            ))}
          </div>
        </div> */}



        <div style={{ marginBottom: 16 }}>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>Default Columns</p>
          <div style={{ display: 'flex', gap: 6 }}>
            {([1, 2, 3] as const).map((c) => (
              <Button key={c} size="sm" style={{ flex: 1, fontSize: 11, padding: '0 4px' }}
                variant={currentLayout.columns === c ? 'gold' : 'secondary'}
                onClick={() => updateTemplateModifications({ layout: { ...currentLayout, columns: c } as any })}
              >
                {c} col
              </Button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>Character Name Position</p>
          <div style={{ display: 'flex', gap: 6 }}>
            {(['left', 'right'] as const).map((pos) => (
              <Button key={pos} size="sm" style={{ flex: 1, fontSize: 11, padding: '0 4px' }}
                variant={currentLayout.characterPosition === pos ? 'gold' : 'secondary'}
                onClick={() => updateTemplateModifications({ layout: { ...currentLayout, characterPosition: pos } as any })}
              >
                {pos === 'left' ? '← Left' : 'Right →'}
              </Button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>Role Title Position</p>
          <div style={{ display: 'flex', gap: 6 }}>
            {(['top', 'left'] as const).map((pos) => (
              <Button key={pos} size="sm" style={{ flex: 1, fontSize: 11, padding: '0 4px' }}
                variant={currentLayout.roleTitlePosition === pos ? 'gold' : 'secondary'}
                onClick={() => updateTemplateModifications({ layout: { ...currentLayout, roleTitlePosition: pos } as any })}
              >
                {pos === 'top' ? '↓ Top' : '← Left'}
              </Button>
            ))}
          </div>
        </div>

        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 16, marginBottom: 16 }} />

        {(currentLayout.layoutType === 'scroll' || currentLayout.layoutType === 'split-screen') ? (
          <>
            <ScrollSettings
              currentLayout={currentLayout}
              updateLayout={(newLayout) => {
                // When scrollSpeed changes, rescale padding px to preserve lead-in/out seconds
                const oldSpeed = currentLayout.scrollSpeed || 50;
                const newSpeed = newLayout.scrollSpeed || 50;
                if (newSpeed !== oldSpeed) {
                  const updatedSpacing = {
                    ...currentSpacing,
                    topPadding: Math.round(currentSpacing.topPadding * newSpeed / oldSpeed),
                    bottomPadding: Math.round(currentSpacing.bottomPadding * newSpeed / oldSpeed),
                  };
                  updateTemplateModifications({ layout: newLayout, spacing: updatedSpacing });
                  return;
                }
                updateTemplateModifications({ layout: newLayout });
              }}
              currentSpacing={currentSpacing}
              updateSpacing={(newSpacing) => {
                const speed = currentLayout.scrollSpeed || 50;
                const oldLeadSecs = (currentSpacing.topPadding + currentSpacing.bottomPadding) / speed;
                const newLeadSecs = ((newSpacing.topPadding ?? currentSpacing.topPadding) + (newSpacing.bottomPadding ?? currentSpacing.bottomPadding)) / speed;
                const deltaSecs = newLeadSecs - oldLeadSecs;
                if (deltaSecs !== 0) {
                  (activeVideo?.sequences ?? []).forEach(seq => {
                    if (seq.type === 'scroll') {
                      updateSequence(seq.id, { durationInSeconds: Math.max(1, Math.round((seq.durationInSeconds + deltaSecs) * 10) / 10) });
                    }
                  });
                }
                updateTemplateModifications({ spacing: newSpacing });
              }}
            />
            {currentLayout.layoutType === 'split-screen' && (
              <SplitScreenSettings
                currentLayout={currentLayout}
                updateLayout={(l) => updateTemplateModifications({ layout: l })}
              />
            )}
          </>
        ) : (
          <CardSettings
            currentLayout={currentLayout}
            updateLayout={(l) => updateTemplateModifications({ layout: l })}
          />
        )}

        <SpacingSettings
          currentSpacing={currentSpacing}
          updateSpacing={(s) => updateTemplateModifications({ spacing: s })}
        />
      </div>

      <p className="section-label" style={{ marginBottom: 12 }}>Resolution</p>
      <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)', padding: 14, marginBottom: 24 }}>
        {([{ w: 1920, h: 1080, label: '1080p HD' }, { w: 3840, h: 2160, label: '4K UHD' }] as const).map((r) => (
          <label key={r.label} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, cursor: 'pointer' }}>
            <input type="radio" name="resolution"
              checked={currentLayout.resolution.width === r.w}
              onChange={() => updateTemplateModifications({ layout: { ...currentLayout, resolution: { width: r.w, height: r.h } as any } })}
              style={{ accentColor: 'var(--gold-30)' }}
            />
            <span style={{ fontSize: 13, color: 'var(--text-primary)' }}>{r.label}</span>
            {r.w === 3840 && <Badge variant="gold" className="text-[9px]">Pro</Badge>}
          </label>
        ))}
      </div>
    </div>
  );
}
