'use client';

import React, { useCallback, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { List, Palette, ChevronLeft, ChevronRight, Upload, LayoutGrid, Wrench } from 'lucide-react';
import { VirtualizedCreditList } from './VirtualizedCreditList';
import { TemplateFinder } from './TemplateFinder';
import { CreditFlowModal } from './CreditFlowModal';
import { UploadsPanel } from './UploadsPanel';
import { ElementsPanel } from './ElementsPanel';
import { useCreditsStore } from '../../store/creditsStore';
import { useProjectStore } from '../../store/projectStore';
import { Button } from '@/components/ui/button';
import { calculateCenteredYPositions } from '@shared/utils/calculateLayout';
import { isTextBlock, type Role } from '@shared/types/credit.types';
import { api } from '@/lib/api';

type Tab = 'credits' | 'templates' | 'uploads' | 'elements' | 'tools';

const CARD_TYPES = new Set(['card', 'opening-card', 'name-card', 'end-card']);

// ── DirectorsBriefPanel ──────────────────────────────────────────────────────

function DirectorsBriefPanel() {
  const { project, setDirectorsBrief } = useProjectStore();
  const [localBrief, setLocalBrief] = useState(project?.directorBrief ?? '');
  const projectIdRef = useRef(project?.id ?? project?._id ?? '');

  // Sync local state when project changes (e.g. on load)
  const syncedProject = project;
  React.useEffect(() => {
    setLocalBrief(syncedProject?.directorBrief ?? '');
    projectIdRef.current = syncedProject?.id ?? syncedProject?._id ?? '';
  }, [syncedProject?._id, syncedProject?.id, syncedProject?.directorBrief]);

  const handleBlur = useCallback(async () => {
    setDirectorsBrief(localBrief);
    const pid = projectIdRef.current;
    if (!pid) return;
    try {
      await (api.projects as any).updateProject(pid, { directorBrief: localBrief });
    } catch (e) {
      console.error('[DirectorsBrief] save failed', e);
    }
  }, [localBrief, setDirectorsBrief]);

  return (
    <div style={{ padding: '14px 16px 10px', borderBottom: '1px solid var(--border-subtle)' }}>
      <p style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>
        Project Vision
      </p>
      <textarea
        value={localBrief}
        onChange={(e) => setLocalBrief(e.target.value)}
        onBlur={handleBlur}
        placeholder="Describe the overall cinematic vision — tone, palette, mood, references. This shapes every AI scene generation."
        rows={4}
        style={{
          width: '100%', padding: '7px 10px', fontSize: 11,
          background: 'var(--bg-input)', border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--r-sm)', color: 'var(--text-primary)', outline: 'none',
          resize: 'vertical', lineHeight: 1.5, fontFamily: 'inherit',
          boxSizing: 'border-box',
        }}
      />
      <span style={{ fontSize: 9, color: 'var(--text-muted)', opacity: 0.7 }}>Saved on blur · Injected into every AI scene</span>
    </div>
  );
}

// ── SegmentToolsPanel ──────────────────────────────────────────────────────
// Single unified panel that shows card or scroll tools based on selected segment.

function SegmentToolsPanel({ onSwitchTab }: { onSwitchTab: (tab: Tab) => void }) {
  const { project, activeVideoId, selectedSequenceId } = useProjectStore();
  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);
  const activeSeq = activeVideo?.sequences?.find(s => s.id === selectedSequenceId);

  if (!activeSeq) {
    return (
      <div style={{ padding: '20px 16px' }}>
        <span style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic', lineHeight: 1.6 }}>
          Select a sequence in the timeline to add elements.
        </span>
      </div>
    );
  }

  const isCard   = CARD_TYPES.has(activeSeq.type);
  const isScroll = activeSeq.type === 'scroll' || activeSeq.type === 'split-screen';

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {isCard   && <CardInnerTools   onSwitchTab={onSwitchTab} />}
      {isScroll && <ScrollInnerTools onSwitchTab={onSwitchTab} />}
      <div style={{ padding: '0 16px 16px' }}>
        <button
          style={{
            width: '100%', padding: '10px 16px', fontSize: 13, fontWeight: 500,
            border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)',
            background: 'var(--bg-elevated)', color: 'var(--text-primary)',
            cursor: 'pointer', textAlign: 'left', transition: 'background 0.15s',
          }}
          onClick={() => onSwitchTab('uploads')}
        >
          + Add Image (from Uploads)
        </button>
      </div>
    </div>
  );
}

// ── CardInnerTools (card-specific items only, no image button) ─────────────

function CardInnerTools({ onSwitchTab: _ }: { onSwitchTab: (tab: Tab) => void }) {
  const schema = useCreditsStore((s) => s.schema);
  const {
    project, activeVideoId,
    selectedSequenceId,
    addCardTextElement, setSelectedCardElementId,
  } = useProjectStore();

  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);
  const activeSeq = activeVideo?.sequences?.find(s => s.id === selectedSequenceId);
  const isCardActive = !!activeSeq && CARD_TYPES.has(activeSeq.type);

  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [showRolePicker, setShowRolePicker] = useState(false);

  const allRoles = schema?.departments.flatMap(d =>
    d.roles.filter(r => !isTextBlock(r)).map(r => ({ id: (r as Role)._id || r.id || '', title: (r as Role).title }))
  ) ?? [];

  function genId() {
    return Math.random().toString(36).slice(2, 10);
  }

  function handleAddText() {
    if (!selectedSequenceId) return;
    const id = genId();
    addCardTextElement(selectedSequenceId, {
      id,
      text: 'New Text',
      x: 960,
      y: 540,
      fontSize: 80,
      textAlign: 'center',
    });
    setSelectedCardElementId(id);
  }

  function handleAddRole() {
    if (!selectedSequenceId || !selectedRoleId) return;
    const [titleY, entriesY] = calculateCenteredYPositions(
      [{ fontSize: 48 }, { fontSize: 80 }],
      32,
    );
    const titleId = genId();
    const entriesId = genId();
    addCardTextElement(selectedSequenceId, {
      id: titleId,
      text: '',
      roleId: selectedRoleId,
      isRoleTitle: true,
      x: 960,
      y: titleY,
      fontSize: 48,
      textAlign: 'center',
    });
    addCardTextElement(selectedSequenceId, {
      id: entriesId,
      text: '',
      roleId: selectedRoleId,
      isRoleTitle: false,
      x: 960,
      y: entriesY,
      fontSize: 80,
      textAlign: 'center',
    });
    setSelectedCardElementId(entriesId);
    setShowRolePicker(false);
    setSelectedRoleId('');
  }

  const btnStyle: React.CSSProperties = {
    width: '100%',
    padding: '10px 16px',
    fontSize: 13,
    fontWeight: 500,
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--r-sm)',
    background: 'var(--bg-elevated)',
    color: 'var(--text-primary)',
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'background 0.15s',
  };

  if (!isCardActive) return null;

  return (
    <div style={{ padding: '16px 16px 8px', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <p style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0 0 2px' }}>
        Card Elements
      </p>
      <button style={btnStyle} onClick={handleAddText}>
        + Add Text
      </button>

      {!showRolePicker ? (
        <button style={btnStyle} onClick={() => setShowRolePicker(true)}>
          + Add Role Reference
        </button>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 12px', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', background: 'var(--bg-elevated)' }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Select Role</span>
          <select
            style={{
              width: '100%', padding: '5px 8px', fontSize: 12,
              background: 'var(--bg-input)', border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--r-sm)', color: 'var(--text-primary)', cursor: 'pointer', outline: 'none',
            }}
            value={selectedRoleId}
            onChange={(e) => setSelectedRoleId(e.target.value)}
          >
            <option value="">— Choose role —</option>
            {allRoles.map(r => (
              <option key={r.id} value={r.id}>{r.title || `(${r.id})`}</option>
            ))}
          </select>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              onClick={handleAddRole}
              disabled={!selectedRoleId}
              style={{ ...btnStyle, flex: 1, padding: '7px 12px', fontSize: 12, background: selectedRoleId ? 'var(--gold-glow)' : undefined, color: selectedRoleId ? 'var(--gold-20)' : 'var(--text-muted)', border: `1px solid ${selectedRoleId ? 'var(--border-gold)' : 'var(--border-subtle)'}` }}
            >
              Add
            </button>
            <button
              onClick={() => { setShowRolePicker(false); setSelectedRoleId(''); }}
              style={{ ...btnStyle, flex: 1, padding: '7px 12px', fontSize: 12 }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <span style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5, marginTop: 2 }}>
        Tip: drag any image from Uploads directly onto the card canvas.
      </span>
    </div>
  );
}

// ── ScrollInnerTools (scroll-specific items, no image button) ─────────────

function ScrollInnerTools({ onSwitchTab: _ }: { onSwitchTab: (tab: Tab) => void }) {
  const schema = useCreditsStore((s) => s.schema);
  const { project, activeVideoId, selectedSequenceId, updateSequenceManifest, updateSequence } = useProjectStore();
  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);
  const activeSeq = activeVideo?.sequences?.find(s => s.id === selectedSequenceId);
  const isScrollActive = activeSeq?.type === 'scroll' || activeSeq?.type === 'split-screen';
  const isSplitScreen = activeSeq?.type === 'split-screen';

  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [showRolePicker, setShowRolePicker] = useState(false);

  const allRoles = schema?.departments.flatMap(d =>
    d.roles.filter(r => !isTextBlock(r)).map(r => ({ id: (r as Role)._id || r.id || '', title: (r as Role).title }))
  ) ?? [];

  function addToManifest(item: { targetId: string; itemType: 'role' | 'text-block'; textContent?: string }) {
    if (!selectedSequenceId || !activeSeq) return;
    const manifest = activeSeq.renderManifest ?? [];
    if (!manifest.some(m => m.targetId === item.targetId)) {
      updateSequenceManifest(selectedSequenceId, [...manifest, { ...item, order: manifest.length }]);
    }
  }

  function handleAddRole() {
    if (!selectedRoleId) return;
    addToManifest({ targetId: selectedRoleId, itemType: 'role' });
    setShowRolePicker(false);
    setSelectedRoleId('');
  }

  function handleAddTextBlock() {
    const newId = Math.random().toString(36).slice(2, 10);
    addToManifest({ targetId: newId, itemType: 'text-block', textContent: 'New text block' });
  }

  const btnStyle: React.CSSProperties = {
    width: '100%', padding: '10px 16px', fontSize: 13, fontWeight: 500,
    border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)',
    background: 'var(--bg-elevated)', color: 'var(--text-primary)',
    cursor: 'pointer', textAlign: 'left', transition: 'background 0.15s',
  };

  const chipStyle: React.CSSProperties = {
    display: 'flex', alignItems: 'center', gap: 10,
    padding: '10px 14px', background: 'var(--bg-elevated)',
    border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)',
    cursor: 'grab', fontSize: 13, color: 'var(--text-primary)', userSelect: 'none',
  };

  if (!isScrollActive) {
    return (
      <div style={{ padding: '16px', fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6, fontStyle: 'italic' }}>
        Select a scroll sequence to add manifest items.
      </div>
    );
  }

  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <p style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 2 }}>
        Scroll Elements
      </p>

      {/* Text Block */}
      <div
        draggable
        style={chipStyle}
        onClick={handleAddTextBlock}
        title="Click to add, or drag onto the canvas"
        onDragStart={(e) => {
          const newId = Math.random().toString(36).slice(2, 10);
          e.dataTransfer.setData('application/x-scroll-manifest-item', JSON.stringify({ targetId: newId, itemType: 'text-block', textContent: 'New text block' }));
          e.dataTransfer.effectAllowed = 'copy';
        }}
      >
        <span style={{ fontSize: 16, color: 'var(--gold-40)' }}>¶</span>
        <div>
          <div style={{ fontWeight: 500 }}>Text Block</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Click or drag to canvas</div>
        </div>
      </div>

      {/* Role Reference */}
      {!showRolePicker ? (
        <button style={btnStyle} onClick={() => setShowRolePicker(true)}>
          + Add Role Reference
        </button>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 12px', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', background: 'var(--bg-elevated)' }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Select Role</span>
          <select
            style={{ width: '100%', padding: '5px 8px', fontSize: 12, background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', color: 'var(--text-primary)', cursor: 'pointer', outline: 'none' }}
            value={selectedRoleId}
            onChange={(e) => setSelectedRoleId(e.target.value)}
          >
            <option value="">— Choose role —</option>
            {allRoles.map(r => (
              <option key={r.id} value={r.id}>{r.title || `(${r.id})`}</option>
            ))}
          </select>
          {selectedRoleId && (
            <div
              draggable
              style={{ ...chipStyle, cursor: 'grab', marginTop: 2 }}
              onDragStart={(e) => {
                e.dataTransfer.setData('application/x-scroll-manifest-item', JSON.stringify({ targetId: selectedRoleId, itemType: 'role' }));
                e.dataTransfer.effectAllowed = 'copy';
              }}
            >
              <span style={{ fontSize: 12, color: 'var(--gold-40)' }}>▸</span>
              <span style={{ fontSize: 12, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {allRoles.find(r => r.id === selectedRoleId)?.title ?? selectedRoleId}
              </span>
              <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>drag</span>
            </div>
          )}
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              onClick={handleAddRole}
              disabled={!selectedRoleId}
              style={{ ...btnStyle, flex: 1, padding: '7px 12px', fontSize: 12, background: selectedRoleId ? 'var(--gold-glow)' : undefined, color: selectedRoleId ? 'var(--gold-20)' : 'var(--text-muted)', border: `1px solid ${selectedRoleId ? 'var(--border-gold)' : 'var(--border-subtle)'}` }}
            >
              Add
            </button>
            <button
              onClick={() => { setShowRolePicker(false); setSelectedRoleId(''); }}
              style={{ ...btnStyle, flex: 1, padding: '7px 12px', fontSize: 12 }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <span style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5, marginTop: 2 }}>
        Tip: drag items directly onto the canvas — they go to the manifest automatically.
      </span>

      {/* Divider */}
      <div style={{ borderTop: '1px solid var(--border-subtle)', marginTop: 4 }} />

      <p style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 2 }}>
        Layout
      </p>

      <button
        style={{
          ...btnStyle,
          background: isSplitScreen ? 'var(--gold-glow)' : 'var(--bg-elevated)',
          color: isSplitScreen ? 'var(--gold-20)' : 'var(--text-primary)',
          border: `1px solid ${isSplitScreen ? 'var(--border-gold)' : 'var(--border-subtle)'}`,
        }}
        onClick={() => {
          if (!selectedSequenceId) return;
          if (isSplitScreen) {
            updateSequence(selectedSequenceId, { type: 'scroll', splitScreenConfig: undefined });
          } else {
            updateSequence(selectedSequenceId, { type: 'split-screen', splitScreenConfig: { position: 'right', brollRatio: 0.5 } });
          }
        }}
        title={isSplitScreen ? 'Disable split-screen layout' : 'Enable split-screen layout'}
      >
        {isSplitScreen ? '⊠ Split Screen (on)' : '⊡ Split Screen'}
      </button>
    </div>
  );
}

// ── EditorSideNav ─────────────────────────────────────────────────────────────

export function EditorSideNav() {
  const [activeTab, setActiveTab] = useState<Tab | null>('credits');
  const [hoverTab, setHoverTab] = useState<Tab | null>(null);
  const [isFlowModalOpen, setIsFlowModalOpen] = useState(false);
  const { schema } = useCreditsStore();

  const tabs = [
    { id: 'credits' as const,   icon: List,        label: 'Credits List' },
    { id: 'templates' as const, icon: Palette,     label: 'Templates'    },
    { id: 'uploads' as const,   icon: Upload,      label: 'Uploads'      },
    { id: 'elements' as const,  icon: LayoutGrid,  label: 'Elements'     },
    { id: 'tools' as const,     icon: Wrench,      label: 'Tools'        },
  ];

  const currentTab = hoverTab || activeTab;

  return (
    <div className="flex h-full relative z-20">
      {/* Icon Bar */}
      <div className="w-[72px] flex flex-col items-center !py-4 gap-4 bg-[var(--bg-overlay)] border-r border-[var(--border-subtle)] backdrop-blur-xl z-30">

        <div className="mt-auto">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setActiveTab(activeTab ? null : 'credits')}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            {activeTab ? <ChevronLeft className="!w-6 !h-6" /> : <ChevronRight className="!w-6 !h-6" />}
          </Button>
        </div>
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const isHovered = hoverTab === tab.id;

          return (
            <button
              key={tab.id}
              onMouseEnter={() => setHoverTab(tab.id)}
              onMouseLeave={() => setHoverTab(null)}
              onClick={() => setActiveTab(activeTab === tab.id ? null : tab.id)}
              className={`
                group relative flex flex-col items-center justify-center w-14 h-14 transition-all duration-300
                ${isActive || isHovered ? 'text-[var(--gold-30)]' : 'text-[var(--text-muted)]'}
              `}
            >
              <Icon className={`w-5 h-5 mb-1 transition-transform duration-300 ${isHovered ? 'scale-110' : ''}`} />
              <span className="text-[9px] font-medium uppercase tracking-tight">{tab.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </div>

      {/* Content Panel */}
      <AnimatePresence mode="wait">
        {(activeTab || hoverTab) && (
          <motion.div
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -20, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            style={{
              position: activeTab ? 'relative' : 'absolute',
              left: activeTab ? 0 : 72,
              width: 320,
              height: '100%',
              background: 'var(--bg-canvas)',
              borderRight: '1px solid var(--border-subtle)',
              zIndex: activeTab ? 20 : 40,
              boxShadow: activeTab ? 'none' : '20px 0 50px rgba(0,0,0,0.3)',
            }}
            onMouseEnter={() => hoverTab && setHoverTab(hoverTab)}
            onMouseLeave={() => setHoverTab(null)}
          >
            <div className="flex flex-col h-full overflow-hidden">
              <div className="h-14 !px-6 flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-overlay)] backdrop-blur-md">
                <h2 className="text-[13px] font-semibold text-[var(--text-primary)] uppercase tracking-wider">
                  {tabs.find(t => t.id === currentTab)?.label}
                </h2>
                {currentTab === 'credits' && (
                  <div className="flex items-center gap-3">
                    <button onClick={() => setIsFlowModalOpen(true)} className="text-[11px] font-medium text-[var(--gold-30)] bg-transparent border border-[var(--gold-40)] !px-2 !py-1 rounded-[var(--r-xs)] cursor-pointer hover:bg-[var(--gold-glow)] transition-colors">
                      Sequence Flow
                    </button>
                    <span className="text-[10px] text-[var(--text-muted)] font-medium bg-[var(--bg-card)] !px-2 !py-0.5 rounded-full border border-[var(--border-subtle)]">
                      {schema?.totalEntries ?? 0}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex-1 overflow-y-auto overflow-x-hidden">
                {currentTab === 'credits' && schema && (
                  <div className="h-full flex flex-col">
                    <VirtualizedCreditList schema={schema} />
                  </div>
                )}
                {currentTab === 'templates' && <TemplateFinder />}
                {currentTab === 'uploads' && <UploadsPanel />}
                {currentTab === 'elements' && <ElementsPanel />}
                {currentTab === 'tools' && (
                  <>
                    <DirectorsBriefPanel />
                    <SegmentToolsPanel onSwitchTab={setActiveTab} />
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {isFlowModalOpen && (
        <CreditFlowModal onClose={() => setIsFlowModalOpen(false)} />
      )}
    </div>
  );
}
