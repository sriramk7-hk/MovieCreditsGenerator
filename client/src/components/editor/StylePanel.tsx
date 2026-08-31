'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useCreditsStore } from '../../store/creditsStore';
import { useTemplateStore } from '../../store/templateStore';
import { ALL_FONT_NAMES } from '@/lib/fonts';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { isTextBlock, type Role, type ScrollTextBlock } from '@shared/types/credit.types';

import { useProjectStore } from '../../store/projectStore';
import type { ManifestItem } from '@shared/types/project.types';

import { FreeElementInspector } from './FreeElementInspector';
import { SequenceInspector } from './SequenceInspector';

// Modular Settings Components
import { AspectRatioSettings } from './settings/AspectRatioSettings';
import { ScrollSettings } from './settings/ScrollSettings';
import { SpacingSettings } from './settings/SpacingSettings';
import { SplitScreenSettings } from './settings/SplitScreenSettings';
import { ColorField, NumberField, SliderRow } from './settings/sharedControls';
import { CinematicBackdropSettings } from './settings/CinematicBackdropSettings';
const GOOGLE_FONTS = ALL_FONT_NAMES;


import { TypographySettings } from './settings/TypographySettings';
import { LayoutPresetPicker } from './LayoutPresetPicker';
import './settings/scrollingTabs.css';

type TabId = 'selection' | 'project' | 'typography' | 'timing' | 'layout' | 'cinematic';

const TAB_ITEMS: { id: Exclude<TabId, 'selection'>; icon: string; label: string }[] = [
  { id: 'project',    icon: '⚙',  label: 'Project'   },
  { id: 'typography', icon: 'Aa', label: 'Type'      },
  { id: 'timing',     icon: '⏱',  label: 'Timing'    },
  { id: 'layout',     icon: '▢',  label: 'Layout'    },
  { id: 'cinematic',  icon: '✦',  label: 'Cinema'    },
];

export function StylePanel({ currentScrollY }: { currentScrollY?: number } = {}) {
  const { template, syncCssVars } = useTemplateStore();
  const [activeTypographyTarget, setActiveTypographyTarget] = useState('roleTitle');
  const [activeTab, setActiveTab] = useState<TabId>('project');
  const tabStripRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const schema = useCreditsStore((s) => s.schema);
  const selectedItem = useCreditsStore((s) => s.selectedItem);

  const {
    project, activeVideoId,
    selectedSequenceId, selectedFreeElementId,
    updateTemplateModifications, setElementOverride, clearElementOverride,
    updateSequence, updateSequenceManifest,
  } = useProjectStore();

  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);
  const activeSeq = activeVideo?.sequences?.find(s => s.id === selectedSequenceId);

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

  // Manifest-only item (text-block or image — not in credits schema).
  const selectedManifestContext = useMemo<{ item: ManifestItem; seqId: string } | null>(() => {
    if (!selectedItem) return null;
    const isManifestType = selectedItem.type === 'text-block' || selectedItem.type === 'manifest-image';
    if (!isManifestType) return null;
    if (selectedItem.type === 'text-block' && activeSelection) return null; // resolved from schema
    for (const seq of activeVideo?.sequences ?? []) {
      if (!seq.renderManifest) continue;
      const expectedItemType = selectedItem.type === 'manifest-image' ? 'image' : 'text-block';
      const item = seq.renderManifest.find(m => m.targetId === selectedItem.id && m.itemType === expectedItemType);
      if (item) return { item, seqId: seq.id };
    }
    return null;
  }, [selectedItem, activeSelection, activeVideo]);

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
  };
  const currentSpacing = {
    lineHeight: mods.spacing?.lineHeight ?? template?.spacing.lineHeight ?? 48,
    departmentGap: mods.spacing?.departmentGap ?? template?.spacing.departmentGap ?? 80,
    roleGap: mods.spacing?.roleGap ?? template?.spacing.roleGap ?? 40,
    entryGap: mods.spacing?.entryGap ?? template?.spacing.entryGap ?? 12,
    titleEntryGap: mods.spacing?.titleEntryGap ?? template?.spacing.titleEntryGap ?? 16,
    topPadding: mods.spacing?.topPadding ?? template?.spacing.topPadding ?? 1080,
    bottomPadding: mods.spacing?.bottomPadding ?? template?.spacing.bottomPadding ?? 1080,
    leftMargin: mods.spacing?.leftMargin ?? template?.spacing.leftMargin ?? 0,
    rightMargin: mods.spacing?.rightMargin ?? template?.spacing.rightMargin ?? 0,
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

  // Auto-switch to Selection tab when anything becomes selected;
  // fall back to Project tab only when a selection clears while Selection is active.
  const hasSelection = !!(selectedFreeElementId || selectedSequenceId || activeSelection || selectedManifestContext);
  const prevHasSelectionRef = useRef(hasSelection);
  useEffect(() => {
    const prev = prevHasSelectionRef.current;
    prevHasSelectionRef.current = hasSelection;
    if (!prev && hasSelection) {
      setActiveTab('selection');
    } else if (prev && !hasSelection && activeTab === 'selection') {
      setActiveTab('project');
    }
  }, [hasSelection, activeTab]);

  // Track scroll position of tab strip so we can show/hide arrows + fades.
  useEffect(() => {
    const el = tabStripRef.current;
    if (!el) return;
    const update = () => {
      setCanScrollLeft(el.scrollLeft > 2);
      setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    };
    update();
    el.addEventListener('scroll', update);
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => { el.removeEventListener('scroll', update); ro.disconnect(); };
  }, [hasSelection]);

  const scrollTabs = (dir: 'left' | 'right') => {
    tabStripRef.current?.scrollBy({ left: dir === 'left' ? -120 : 120, behavior: 'smooth' });
  };

  if (!template) return (
    <div style={{ padding: 24, color: 'var(--text-muted)', fontSize: 13, textAlign: 'center' }}>
      No template selected
    </div>
  );

  const tabButtonStyle = (isActive: boolean, isSelection = false): React.CSSProperties => ({
    padding: '6px 8px',
    fontSize: 10,
    borderRadius: 'var(--r-sm)',
    border: `1px solid ${
      isActive
        ? (isSelection ? 'var(--gold-30)' : 'var(--border-gold)')
        : (isSelection ? 'var(--border-gold)' : 'var(--border-subtle)')
    }`,
    background: isActive ? 'var(--gold-glow)' : 'transparent',
    color: isActive ? 'var(--gold-20)' : (isSelection ? 'var(--gold-30)' : 'var(--text-muted)'),
    cursor: 'pointer',
    fontWeight: isActive ? 600 : 500,
    whiteSpace: 'nowrap',
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    lineHeight: 1,
  });

  // ── Selection tab body — routes by selection kind ────────────────────────────
  const renderSelectionTab = () => {
    // Inspectors own their internal horizontal padding, so cancel the outer 16px
    // gutter to give typography and other controls their full width.
    if (selectedFreeElementId) {
      return (
        <div style={{ marginLeft: -16, marginRight: -16 }}>
          <FreeElementInspector currentScrollY={currentScrollY} />
        </div>
      );
    }
    if (selectedSequenceId) {
      return (
        <div style={{ marginLeft: -16, marginRight: -16 }}>
          <SequenceInspector />
        </div>
      );
    }

    if (activeSelection) {
      return (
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
                textValue={activeSelection.type === 'text-block' ? (activeSelection.data as ScrollTextBlock).textContent : undefined}
                onTextChange={activeSelection.type === 'text-block' ? (v) => {
                  const block = activeSelection.data as ScrollTextBlock;
                  useCreditsStore.getState().updateScrollTextBlock(block._id || block.id, { textContent: v });
                } : undefined}
            />

            {activeSelection.type === 'text-block' && (
              <div style={{ marginBottom: 16 }}>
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
                      <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>Sort Entries</p>
                      <Button
                        size="sm"
                        variant="secondary"
                        style={{ width: '100%', fontSize: 11 }}
                        onClick={() => useCreditsStore.getState().sortEntriesInRole(activeSelection.data._id || activeSelection.data.id)}
                      >
                        A → Z  Sort Entries Alphabetically
                      </Button>
                    </div>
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
                    {(() => {
                      const roleId = activeSelection.data._id || activeSelection.data.id;
                      let roleManifestItem: ManifestItem | undefined;
                      let roleManifestSeqId: string | undefined;
                      for (const seq of activeVideo?.sequences ?? []) {
                        const found = seq.renderManifest?.find(m => m.targetId === roleId && m.itemType === 'role');
                        if (found) { roleManifestItem = found; roleManifestSeqId = seq.id; break; }
                      }
                      if (!roleManifestItem || !roleManifestSeqId) return null;
                      const seqId = roleManifestSeqId;
                      const patchRoleManifest = (patch: Partial<ManifestItem>) => {
                        const seq = activeVideo?.sequences?.find(s => s.id === seqId);
                        if (!seq?.renderManifest) return;
                        updateSequenceManifest(seqId, seq.renderManifest.map(m =>
                          m.targetId === roleId && m.itemType === 'role' ? { ...m, ...patch } : m
                        ));
                      };
                      return (
                        <div style={{ marginTop: 12 }}>
                          <NumberField
                            label="Width (px)"
                            value={roleManifestItem.width ?? 1920}
                            min={100}
                            max={1920}
                            onChange={(v) => patchRoleManifest({ width: v })}
                          />
                          {roleManifestItem.width !== undefined && (
                            <Button
                              variant="ghost"
                              size="xs"
                              style={{ fontSize: 10, marginTop: -6, marginBottom: 8, padding: '2px 8px' }}
                              onClick={() => patchRoleManifest({ width: undefined })}
                            >
                              ↺ Reset to full width
                            </Button>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}

                {activeSelection.type === 'entry' && (activeSelection.data as any).type !== 'image' && (() => {
                  const entryId = activeSelection.data._id || activeSelection.data.id;
                  let parentRoleId: string | null = null;
                  for (const dept of schema?.departments ?? []) {
                    for (const item of dept.roles) {
                      if (isTextBlock(item)) continue;
                      const role = item as Role;
                      if (role.entries.some(e => !isTextBlock(e as any) && ((e as any)._id || e.id) === entryId)) {
                        parentRoleId = role._id || role.id;
                        break;
                      }
                    }
                    if (parentRoleId) break;
                  }
                  if (!parentRoleId) return null;
                  let roleManifestItem: ManifestItem | undefined;
                  let roleManifestSeqId: string | undefined;
                  for (const seq of activeVideo?.sequences ?? []) {
                    const found = seq.renderManifest?.find(m => m.targetId === parentRoleId && m.itemType === 'role');
                    if (found) { roleManifestItem = found; roleManifestSeqId = seq.id; break; }
                  }
                  if (!roleManifestItem || !roleManifestSeqId) return null;
                  const seqId = roleManifestSeqId;
                  const patchRoleManifest = (patch: Partial<ManifestItem>) => {
                    const seq = activeVideo?.sequences?.find(s => s.id === seqId);
                    if (!seq?.renderManifest) return;
                    updateSequenceManifest(seqId, seq.renderManifest.map(m =>
                      m.targetId === parentRoleId && m.itemType === 'role' ? { ...m, ...patch } : m
                    ));
                  };
                  return (
                    <div style={{ marginTop: 12, borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
                      <NumberField
                        label="Width (px)"
                        value={roleManifestItem.width ?? 1920}
                        min={100}
                        max={1920}
                        onChange={(v) => patchRoleManifest({ width: v })}
                      />
                      {roleManifestItem.width !== undefined && (
                        <Button
                          variant="ghost"
                          size="xs"
                          style={{ fontSize: 10, marginTop: -6, marginBottom: 8, padding: '2px 8px' }}
                          onClick={() => patchRoleManifest({ width: undefined })}
                        >
                          ↺ Reset to full width
                        </Button>
                      )}
                    </div>
                  );
                })()}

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
                    <NumberField label="Max Width" value={currentOverride?.imageMaxWidth ?? template?.imageStyle?.maxWidth ?? 200} min={10} max={800}
                      onChange={(v) => handleOverrideChange({ imageMaxWidth: v })} />
                    <NumberField label="Max Height (px)" value={currentOverride?.imageMaxHeight ?? template?.imageStyle?.maxHeight ?? 200} min={40} max={800}
                      onChange={(v) => handleOverrideChange({ imageMaxHeight: v })} />
                    <NumberField label="Border Radius (px)" value={currentOverride?.imageBorderRadius ?? template?.imageStyle?.borderRadius ?? 0} min={0} max={100}
                      onChange={(v) => handleOverrideChange({ imageBorderRadius: v })} />
                    <div style={{ marginBottom: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Opacity</span>
                        <span style={{ fontSize: 11, color: 'var(--gold-20)', fontWeight: 600 }}>{((currentOverride?.imageOpacity ?? template?.imageStyle?.opacity ?? 1) * 100).toFixed(0)}%</span>
                      </div>
                      <input type="range" min={0} max={100} value={Math.round((currentOverride?.imageOpacity ?? template?.imageStyle?.opacity ?? 1) * 100)}
                        onChange={(e) => handleOverrideChange({ imageOpacity: parseInt(e.target.value) / 100 })}
                        style={{ width: '100%', accentColor: 'var(--gold-30)', height: 4 }}
                      />
                    </div>
                    <div style={{ marginBottom: 8 }}>
                      <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>Object Fit</p>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {(['contain', 'cover', 'fill'] as const).map((fit) => (
                          <Button key={fit} size="sm" style={{ flex: 1, fontSize: 10, padding: '0 4px' }}
                            variant={(currentOverride?.imageObjectFit ?? template?.imageStyle?.objectFit ?? 'contain') === fit ? 'gold' : 'secondary'}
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
      );
    }

    if (selectedManifestContext) {
      const { item: manifestItem, seqId } = selectedManifestContext;
      const seq = activeVideo?.sequences?.find(s => s.id === seqId);
      const patchManifest = (patch: Partial<ManifestItem>) => {
        if (!seq?.renderManifest) return;
        updateSequenceManifest(seqId, seq.renderManifest.map(m =>
          m.targetId === manifestItem.targetId ? { ...m, ...patch } : m
        ));
      };
      const removeFromManifest = () => {
        if (!seq?.renderManifest) return;
        updateSequenceManifest(seqId, seq.renderManifest
          .filter(m => m.targetId !== manifestItem.targetId)
          .map((m, i) => ({ ...m, order: i })));
        useCreditsStore.getState().setSelectedItem(null);
      };

      if (manifestItem.itemType === 'image') {
        return (
          <div style={{ marginBottom: 20 }}>
            <p className="section-label" style={{ marginBottom: 12 }}>Manifest Image</p>
            <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)', padding: 14, border: '1px solid var(--border-gold)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <NumberField label="Max Width (px)" value={manifestItem.imageWidth ?? 600} min={10} max={1920}
                onChange={(v) => patchManifest({ imageWidth: v })} />
              <NumberField label="Max Height (px)" value={manifestItem.imageHeight ?? 400} min={10} max={1080}
                onChange={(v) => patchManifest({ imageHeight: v })} />
              <NumberField label="Border Radius (px)" value={manifestItem.imageBorderRadius ?? 0} min={0} max={100}
                onChange={(v) => patchManifest({ imageBorderRadius: v })} />
              <div style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Opacity</span>
                  <span style={{ fontSize: 11, color: 'var(--gold-20)', fontWeight: 600 }}>{((manifestItem.imageOpacity ?? 1) * 100).toFixed(0)}%</span>
                </div>
                <input type="range" min={0} max={100} value={Math.round((manifestItem.imageOpacity ?? 1) * 100)}
                  onChange={(e) => patchManifest({ imageOpacity: parseInt(e.target.value) / 100 })}
                  style={{ width: '100%', accentColor: 'var(--gold-30)', height: 4 }}
                />
              </div>
              <div style={{ marginBottom: 8 }}>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>Object Fit</p>
                <div style={{ display: 'flex', gap: 4 }}>
                  {(['contain', 'cover', 'fill'] as const).map((fit) => (
                    <Button key={fit} size="sm" style={{ flex: 1, fontSize: 10, padding: '0 4px' }}
                      variant={(manifestItem.imageObjectFit ?? 'contain') === fit ? 'gold' : 'secondary'}
                      onClick={() => patchManifest({ imageObjectFit: fit })}
                    >{fit}</Button>
                  ))}
                </div>
              </div>
              <Button variant="destructive" size="sm" style={{ width: '100%', fontSize: 11 }} onClick={removeFromManifest}>
                Remove from Manifest
              </Button>
            </div>
          </div>
        );
      }

      return (
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <p className="section-label" style={{ margin: 0 }}>Manifest Text Block</p>
            {manifestItem.styleOverride && Object.keys(manifestItem.styleOverride).length > 0 && (
              <Button onClick={() => patchManifest({ styleOverride: undefined })} variant="ghost" size="xs" className="text-[10px]">
                Clear style
              </Button>
            )}
          </div>
          <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)', padding: 14, border: '1px solid var(--border-gold)' }}>
            <p style={{ fontSize: 10, color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 4 }}>text-block</p>
            <NumberField
              label="Width (px)"
              value={manifestItem.width ?? 1920}
              min={100}
              max={1920}
              onChange={(v) => patchManifest({ width: v })}
            />
            {manifestItem.width !== undefined && (
              <Button
                variant="ghost"
                size="xs"
                style={{ fontSize: 10, marginTop: -6, marginBottom: 8, padding: '2px 8px' }}
                onClick={() => patchManifest({ width: undefined })}
              >
                ↺ Reset to full width
              </Button>
            )}
            <TypographySettings
              title="Typography"
              style={manifestItem.styleOverride ?? {}}
              onStyleChange={(patch) => patchManifest({ styleOverride: { ...(manifestItem.styleOverride ?? {}), ...patch } })}
              textValue={manifestItem.textContent ?? ''}
              onTextChange={(v) => patchManifest({ textContent: v })}
            />
            <Button variant="destructive" size="sm" style={{ width: '100%', fontSize: 11 }} onClick={removeFromManifest}>
              Remove from Manifest
            </Button>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div style={{ padding: '0 16px' }}>

      {/* ── Tab strip ─────────────────────────────────────────────────────── */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 10,
        background: 'var(--bg-canvas)',
        marginLeft: -16, marginRight: -16, marginBottom: 14,
        paddingTop: 4, paddingBottom: 8,
      }}>
        <div style={{ position: 'relative' }}>
          <div ref={tabStripRef} className="scroll-wrapper" style={{ gap: 4, paddingLeft: 16, paddingRight: 16 }}>
            {hasSelection && (
              <button
                onClick={() => setActiveTab('selection')}
                style={tabButtonStyle(activeTab === 'selection', true)}
                title="Selected item"
              >
                <span style={{ fontSize: 8, color: 'var(--gold-30)' }}>●</span>
                Selection
              </button>
            )}
            {TAB_ITEMS.map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                style={tabButtonStyle(activeTab === t.id)}
                title={t.label}
              >
                <span style={{ fontSize: 11 }}>{t.icon}</span>
                {t.label}
              </button>
            ))}
          </div>

          {canScrollLeft && (
            <>
              <button
                onClick={() => scrollTabs('left')}
                aria-label="Scroll tabs left"
                style={{
                  position: 'absolute', left: 0, top: 0, bottom: 0, width: 22,
                  background: 'var(--bg-canvas)',
                  border: 'none',
                  cursor: 'pointer', color: 'var(--gold-30)',
                  fontSize: 10, zIndex: 3, padding: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >◀</button>
              <div style={{
                position: 'absolute', left: 22, top: 0, bottom: 0, width: 18,
                pointerEvents: 'none', zIndex: 2,
                background: 'linear-gradient(to right, var(--bg-canvas), transparent)',
              }} />
            </>
          )}

          {canScrollRight && (
            <>
              <div style={{
                position: 'absolute', right: 22, top: 0, bottom: 0, width: 18,
                pointerEvents: 'none', zIndex: 2,
                background: 'linear-gradient(to left, var(--bg-canvas), transparent)',
              }} />
              <button
                onClick={() => scrollTabs('right')}
                aria-label="Scroll tabs right"
                style={{
                  position: 'absolute', right: 0, top: 0, bottom: 0, width: 22,
                  background: 'var(--bg-canvas)',
                  border: 'none',
                  cursor: 'pointer', color: 'var(--gold-30)',
                  fontSize: 10, zIndex: 3, padding: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >▶</button>
            </>
          )}
        </div>
      </div>

      {/* ── Selection tab ─────────────────────────────────────────────────── */}
      {activeTab === 'selection' && renderSelectionTab()}

      {/* ── Project tab ───────────────────────────────────────────────────── */}
      {activeTab === 'project' && (
        <>
          <AspectRatioSettings
            currentLayout={currentLayout}
            currentSpacing={currentSpacing}
            updateTemplateModifications={updateTemplateModifications}
          />

          <p className="section-label" style={{ marginBottom: 12 }}>Project Colors</p>
          <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)', padding: 14, marginBottom: 20 }}>
            <ColorField label="Background" value={currentColors.background} onChange={(v) => updateTemplateModifications({ colors: { ...mods.colors, background: v } as any })} />
            <ColorField label="Entry Name Color" value={currentColors.entryName} onChange={(v) => updateTemplateModifications({ colors: { ...mods.colors, entryName: v } as any })} />
            <ColorField label="Character Color" value={currentColors.characterName} onChange={(v) => updateTemplateModifications({ colors: { ...mods.colors, characterName: v } as any })} />
            <ColorField label="Role Title Color" value={currentColors.roleTitle} onChange={(v) => updateTemplateModifications({ colors: { ...mods.colors, roleTitle: v } as any })} />
          </div>

          <p className="section-label" style={{ marginBottom: 12 }}>Canvas Margins</p>
          <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)', padding: 14, marginBottom: 20 }}>
            <SliderRow
              label="Left Margin"
              value={currentSpacing.leftMargin}
              min={0} max={400} unit="px"
              onChange={(v) => updateTemplateModifications({ spacing: { ...currentSpacing, leftMargin: v } as any })}
            />
            <SliderRow
              label="Right Margin"
              value={currentSpacing.rightMargin}
              min={0} max={400} unit="px"
              onChange={(v) => updateTemplateModifications({ spacing: { ...currentSpacing, rightMargin: v } as any })}
            />
          </div>

          {activeSeq?.type === 'split-screen' && (
            <>
              <p className="section-label" style={{ marginBottom: 12 }}>Split Screen</p>
              <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)', padding: 14, marginBottom: 20 }}>
                <SplitScreenSettings
                  currentLayout={{
                    ...currentLayout,
                    splitPosition: activeSeq.splitScreenConfig?.position ?? 'right',
                    splitRatio: activeSeq.splitScreenConfig?.brollRatio ?? 0.5,
                  } as any}
                  updateLayout={(newLayout) => {
                    if (!activeSeq.id) return;
                    updateSequence(activeSeq.id, {
                      splitScreenConfig: {
                        position: (newLayout as any).splitPosition ?? 'right',
                        brollRatio: (newLayout as any).splitRatio ?? 0.5,
                      },
                    });
                  }}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  style={{ width: '100%', marginTop: 16, fontSize: 11 }}
                  onClick={() => {
                    if (!activeSeq.id) return;
                    updateSequence(activeSeq.id, { type: 'scroll', splitScreenConfig: undefined });
                  }}
                >
                  ← Back to Scroll
                </Button>
              </div>
            </>
          )}

          <p className="section-label" style={{ marginBottom: 12 }}>Sort Order</p>
          <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)', padding: 14, marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
              Sorts names within every role across the entire project alphabetically.
            </p>
            <Button
              size="sm"
              variant="secondary"
              style={{ width: '100%', fontSize: 11 }}
              onClick={() => useCreditsStore.getState().sortAllEntriesAlphabetically()}
            >
              A → Z  Sort All Entries Alphabetically
            </Button>
          </div>
        </>
      )}

      {/* ── Typography tab ────────────────────────────────────────────────── */}
      {activeTab === 'typography' && (
        <>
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
                updateTemplateModifications({ fonts: newFonts as any });
              }}
            />
          </div>
        </>
      )}

      {/* ── Timing tab ────────────────────────────────────────────────────── */}
      {activeTab === 'timing' && (
        <>
          <p className="section-label" style={{ marginBottom: 12 }}>Timing</p>
          <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)', padding: 14, marginBottom: 20 }}>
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

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12, marginTop: 12 }}>
              <NumberField
                label="Seconds per Card"
                value={currentLayout.secondsPerCard}
                min={1}
                max={30}
                onChange={(v) => updateTemplateModifications({ layout: { ...currentLayout, secondsPerCard: v } as any })}
              />
              <NumberField
                label="FPS"
                value={currentLayout.fps}
                min={12}
                max={60}
                onChange={(v) => updateTemplateModifications({ layout: { ...currentLayout, fps: v } as any })}
              />
            </div>
          </div>
        </>
      )}

      {/* ── Layout tab ────────────────────────────────────────────────────── */}
      {activeTab === 'layout' && (
        <>
          {/* Preset picker — rewrites sequences + layerOrder wholesale. Sits
              above the manual layout controls so users can start from a preset
              and then fine-tune below. */}
          <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)', padding: 14, marginBottom: 20 }}>
            <LayoutPresetPicker />
          </div>

          <p className="section-label" style={{ marginBottom: 12 }}>Layout</p>
          <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--r-md)', padding: 14, marginBottom: 20 }}>
            {(() => {
              const isNonLandscape = currentLayout.resolution.height >= currentLayout.resolution.width;
              return (
                <div style={{ marginBottom: 16, opacity: isNonLandscape ? 0.4 : 1, pointerEvents: isNonLandscape ? 'none' : 'auto' }}>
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
              );
            })()}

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

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 16 }}>
              <SpacingSettings
                currentSpacing={currentSpacing}
                updateSpacing={(s) => updateTemplateModifications({ spacing: s })}
              />
            </div>
          </div>
        </>
      )}

      {/* ── Cinematic tab ─────────────────────────────────────────────────── */}
      {activeTab === 'cinematic' && (
        <CinematicBackdropSettings
          template={{
            ...(template as any),
            fonts: { ...currentFonts, scriptFonts: (mods.fonts as any)?.scriptFonts ?? (template as any)?.fonts?.scriptFonts },
            backdrop: (mods as any).backdrop ?? (template as any)?.backdrop,
            borderOverlay: (mods as any).borderOverlay ?? (template as any)?.borderOverlay,
            ornaments: (mods as any).ornaments ?? (template as any)?.ornaments ?? [],
            motion: (mods as any).motion ?? (template as any)?.motion,
          }}
          updateTemplate={(patch) => updateTemplateModifications(patch as any)}
        />
      )}

    </div>
  );
}
