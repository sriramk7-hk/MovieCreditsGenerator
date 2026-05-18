'use client';

import React, { useEffect, useMemo } from 'react';
import { useCreditsStore } from '../../store/creditsStore';
import { useTemplateStore } from '../../store/templateStore';
import { ALL_FONT_NAMES } from '@/lib/fonts';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { isTextBlock, type Role, type ScrollTextBlock } from '@shared/types/credit.types';

import { useProjectStore } from '../../store/projectStore';

// Modular Settings Components
import { ScrollSettings } from './settings/ScrollSettings';
import { SpacingSettings } from './settings/SpacingSettings';
import { ColorField, NumberField } from './settings/sharedControls';
const GOOGLE_FONTS = ALL_FONT_NAMES;


import { TypographySettings } from './settings/TypographySettings';
import './settings/scrollingTabs.css';

export function StylePanel() {
  const { template, syncCssVars } = useTemplateStore();
  const [activeTypographyTarget, setActiveTypographyTarget] = React.useState('roleTitle');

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
        const role = dept.roles.filter(r => !isTextBlock(r)).find((r) => (r._id || r.id) === selectedItem.id) as Role | undefined;
        if (role) return { type: 'role' as const, name: role.title, data: role };
      }
      if (selectedItem.type === 'entry') {
        for (const item of dept.roles) {
          if (isTextBlock(item)) continue;
          const role = item as Role;
          const entry = role.entries.find((e) => !isTextBlock(e as any) && (e._id || e.id) === selectedItem.id);
          if (entry) return { type: 'entry' as const, name: (entry as any).name as string, data: entry };
        }
      }
      if (selectedItem.type === 'text-block') {
        const block = dept.roles.find(r => isTextBlock(r) && (r._id || r.id) === selectedItem.id) as ScrollTextBlock | undefined;
        if (block) return { type: 'text-block' as const, name: block.textContent.slice(0, 40) || 'Text Block', data: block };
        // also search within role.entries
        for (const item of dept.roles) {
          if (isTextBlock(item)) continue;
          const role = item as Role;
          const eb = role.entries.find(e => isTextBlock(e as any) && ((e as any)._id || e.id) === selectedItem.id) as ScrollTextBlock | undefined;
          if (eb) return { type: 'text-block' as const, name: eb.textContent.slice(0, 40) || 'Text Block', data: eb };
        }
      }
    }
    return null;
  }, [schema, selectedItem]);

  const getActiveSelectionOverride = () => {
    if (!activeSelection || !activeVideo) return null;
    if (activeSelection.type === 'text-block') {
      return (activeSelection.data as ScrollTextBlock).styleOverride ?? {};
    }
    const arrayName = `${activeSelection.type}Overrides` as keyof typeof activeVideo;
    const overridesArray = activeVideo[arrayName] as any[];
    return overridesArray?.find((o: any) => o.targetId === (activeSelection.data._id || activeSelection.data.id))?.overrides;
  };

  const currentOverride = getActiveSelectionOverride();

  const handleOverrideChange = (mods: any) => {
    if (!activeSelection) return;
    if (activeSelection.type === 'text-block') {
      const block = activeSelection.data as ScrollTextBlock;
      useCreditsStore.getState().updateScrollTextBlock(block._id || block.id, {
        styleOverride: { ...(block.styleOverride ?? {}), ...mods },
      });
      return;
    }
    setElementOverride(activeSelection.type, activeSelection.data._id || activeSelection.data.id, mods);
  };

  const handleClearOverride = () => {
    if (!activeSelection) return;
    if (activeSelection.type === 'text-block') {
      const block = activeSelection.data as ScrollTextBlock;
      useCreditsStore.getState().updateScrollTextBlock(block._id || block.id, { styleOverride: undefined });
      return;
    }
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
  }, [mods, template, syncCssVars, currentFonts]);

  if (!template) return (
    <div style={{ padding: 24, color: 'var(--text-muted)', fontSize: 13, textAlign: 'center' }}>
      No template selected
    </div>
  );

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

            <TypographySettings
                title="Typography"
                style={currentOverride ?? {}}
                defaultValues={activeSelection.type === 'department' ? currentFonts.departmentHeader : activeSelection.type === 'role' ? currentFonts.roleTitle : currentFonts.entryName}
                onStyleChange={handleOverrideChange}
            />


            {activeSelection.type === 'text-block' && (
              <div style={{ marginBottom: 16 }}>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>Text Content</p>
                <textarea
                  rows={3}
                  value={(activeSelection.data as ScrollTextBlock).textContent}
                  onChange={(e) => {
                    const block = activeSelection.data as ScrollTextBlock;
                    useCreditsStore.getState().updateScrollTextBlock(block._id || block.id, { textContent: e.target.value });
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
                    resize: 'vertical',
                    marginBottom: 12,
                  }}
                />
                <Button
                  variant="destructive"
                  size="sm"
                  style={{ width: '100%', fontSize: 11 }}
                  onClick={() => {
                    const block = activeSelection.data as ScrollTextBlock;
                    useCreditsStore.getState().deleteScrollTextBlock(block._id || block.id);
                    useCreditsStore.getState().setSelectedItem(null);
                  }}
                >
                  Delete Text Block
                </Button>
              </div>
            )}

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
      <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)' }}>
        <div style={{ padding: "14px" }}>
          <div className="scroll-container">
              <div className="scroll-wrapper" style={{ gap: 6 }}>
              {(['roleTitle', 'entryName', 'characterName'] as const).map((target) => (
                  <Button
                  key={target}
                  size="sm"
                  style={{ flex: 1, fontSize: 10, padding: '0 4px' }}
                  variant={activeTypographyTarget === target ? 'gold' : 'secondary'}
                  onClick={() => setActiveTypographyTarget(target)}
                  >
                  {target === 'roleTitle' ? 'Role Title' : target === 'entryName' ? 'Entry Name' : 'Character Name'}
                  </Button>
              ))}
              </div>
          </div>
        </div>
        <TypographySettings
          style={(currentFonts as any)[activeTypographyTarget]}
          defaultValues={(template.fonts as any)[activeTypographyTarget]}
          onStyleChange={(patch) => {
            const newFonts = {
              ...currentFonts,
              [activeTypographyTarget]: { ...(currentFonts as any)[activeTypographyTarget], ...patch },
            };
            updateTemplateModifications({ fonts: newFonts });
          }}
        />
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

        <ScrollSettings
          currentLayout={currentLayout}
          updateLayout={(newLayout) => {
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
