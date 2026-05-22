'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { api } from '@/lib/api';
import { useCreditsStore } from '@/store/creditsStore';
import { useProjectStore } from '@/store/projectStore';
import { LivePreview } from '@/components/editor/LivePreview';
import type { TemplateObject, LayoutResult } from '@/types/template.types';
import type { CreditSchema } from '@shared/types/credit.types';

// ── Dummy data injected into stores during preview ────────────────────────────

const DUMMY_VIDEO_ID = 'template-preview-video';

const DUMMY_SCHEMA: CreditSchema = {
  id: 'template-preview-schema',
  departments: [
    {
      id: 'dp-1', name: 'DIRECTED BY', order: 0,
      roles: [{ id: 'rl-1', title: 'Director', order: 0, entries: [{ id: 'en-1', name: 'A. Distinguished Director' }] }],
    },
    {
      id: 'dp-2', name: 'PRODUCED BY', order: 1,
      roles: [{
        id: 'rl-2', title: 'Producer', order: 0,
        entries: [{ id: 'en-2', name: 'Executive Producer' }, { id: 'en-3', name: 'Associate Producer' }],
      }],
    },
    {
      id: 'dp-3', name: 'WRITTEN BY', order: 2,
      roles: [{ id: 'rl-3', title: 'Screenplay', order: 0, entries: [{ id: 'en-4', name: 'Original Screenplay Author' }] }],
    },
    {
      id: 'dp-4', name: 'CAST', order: 3,
      roles: [
        {
          id: 'rl-4', title: 'Lead Actor', order: 0,
          entries: [{ id: 'en-5', name: 'Lead Hero Name', characterName: 'The Hero' }],
        },
        {
          id: 'rl-5', title: 'Supporting Cast', order: 1,
          entries: [{ id: 'en-6', name: 'Supporting Actor A' }, { id: 'en-7', name: 'Supporting Actor B' }],
        },
      ],
    },
    {
      id: 'dp-5', name: 'MUSIC', order: 4,
      roles: [{ id: 'rl-6', title: 'Original Score', order: 0, entries: [{ id: 'en-8', name: 'Composer Name' }] }],
    },
    {
      id: 'dp-6', name: 'VISUAL EFFECTS', order: 5,
      roles: [{ id: 'rl-7', title: 'VFX Supervisor', order: 0, entries: [{ id: 'en-9', name: 'VFX Supervisor Name' }] }],
    },
  ],
  totalEntries: 9,
  status: 'completed',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const DUMMY_PROJECT: any = {
  _id: 'template-preview-project',
  projectName: 'Template Preview',
  videos: [{
    _id: DUMMY_VIDEO_ID,
    videoName: 'Preview',
    sequences: [{ id: 'seq-preview', type: 'scroll', durationInSeconds: 40 }],
    freeElements: [],
    layerOrder: [],
    departmentOverrides: [],
    roleOverrides: [],
    entryOverrides: [],
    templateModifications: {},
  }],
};

const DUMMY_LAYOUT: LayoutResult = {
  totalHeightPx: 4000,
  totalDurationSeconds: 40,
  totalFrames: 1200,
  effectivePps: 100,
  columns: 1,
  autoSwitchedToMultiColumn: false,
  chunkCount: 1,
  chunkDurationSeconds: 40,
};

// ── Modal ─────────────────────────────────────────────────────────────────────

export function TemplatesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [templates, setTemplates] = useState<TemplateObject[]>([]);
  const [selected, setSelected] = useState<TemplateObject | null>(null);
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const setSchema = useCreditsStore((s) => s.setSchema);
  const setProject = useProjectStore((s) => s.setProject);
  const setActiveVideoId = useProjectStore((s) => s.setActiveVideoId);

  // Inject dummy store data while modal is open; restore originals on close
  useEffect(() => {
    if (!open) return;

    const snapSchema  = useCreditsStore.getState().schema;
    const snapProject = useProjectStore.getState().project;
    const snapVideoId = useProjectStore.getState().activeVideoId;

    setSchema(DUMMY_SCHEMA);
    setProject(DUMMY_PROJECT);
    setActiveVideoId(DUMMY_VIDEO_ID);

    return () => {
      if (snapSchema) setSchema(snapSchema);
      useProjectStore.setState({ project: snapProject, activeVideoId: snapVideoId });
    };
  }, [open, setSchema, setProject, setActiveVideoId]);

  // Fetch templates when first opened
  useEffect(() => {
    if (!open) return;
    setLoading(true);
    api.templates
      .list()
      .then((data) => {
        const list = data as TemplateObject[];
        setTemplates(list);
        if (list.length > 0) setSelected((prev) => prev ?? list[0]);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [open]);

  // Reset playback when switching templates
  useEffect(() => {
    setElapsed(0);
    setIsPlaying(false);
  }, [selected]);

  if (!open || typeof window === 'undefined') return null;

  return createPortal(
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.8)',
        backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)',
        display: 'flex', flexDirection: 'column',
      }}
    >
      {/* Header */}
      <div
        style={{
          height: 52, flexShrink: 0,
          display: 'flex', alignItems: 'center', gap: 14, padding: '0 24px',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'var(--bg-overlay)',
        }}
      >
        <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', flex: 1 }}>
          🎨 Browse Templates
        </span>
        {selected && (
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {selected.name}{selected.genre ? ` · ${selected.genre}` : ''}
          </span>
        )}
        <button
          onClick={onClose}
          style={{
            background: 'none', border: 'none', cursor: 'pointer',
            color: 'var(--text-muted)', display: 'flex', alignItems: 'center',
            padding: 4, borderRadius: 'var(--r-sm)',
          }}
        >
          <X style={{ width: 18, height: 18 }} />
        </button>
      </div>

      {/* Body */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

        {/* Left: template list */}
        <div
          style={{
            width: 260, flexShrink: 0, overflowY: 'auto',
            borderRight: '1px solid var(--border-subtle)',
            background: 'var(--bg-canvas)',
            padding: '10px 8px',
            display: 'flex', flexDirection: 'column', gap: 4,
          }}
        >
          <div
            style={{
              fontSize: 10, fontWeight: 600, letterSpacing: '0.1em',
              textTransform: 'uppercase', color: 'var(--text-muted)',
              padding: '4px 10px 8px',
            }}
          >
            {loading ? 'Loading…' : `${templates.length} Templates`}
          </div>

          {templates.map((t) => {
            const id = t.id || t._id;
            const selId = selected?.id || selected?._id;
            const isSelected = id === selId;
            return (
              <button
                key={id}
                onClick={() => setSelected(t)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '9px 10px', borderRadius: 'var(--r-md)',
                  border: `1px solid ${isSelected ? 'var(--border-gold)' : 'transparent'}`,
                  background: isSelected ? 'var(--gold-glow)' : 'transparent',
                  cursor: 'pointer', textAlign: 'left', transition: 'all 150ms',
                }}
              >
                {/* 2×2 color swatch */}
                <div
                  style={{
                    width: 32, height: 32, borderRadius: 'var(--r-sm)', flexShrink: 0,
                    background: t.colors.background,
                    border: '1px solid rgba(255,255,255,0.08)',
                    overflow: 'hidden',
                    display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr',
                  }}
                >
                  <div style={{ background: t.colors.departmentHeader }} />
                  <div style={{ background: t.colors.entryName }} />
                  <div style={{ background: t.colors.roleTitle }} />
                  <div style={{ background: t.colors.accent ?? t.colors.characterName }} />
                </div>

                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontSize: 12, fontWeight: 500, color: 'var(--text-primary)',
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}
                  >
                    {t.name}
                  </div>
                  {t.genre && (
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 1 }}>
                      {t.genre}
                    </div>
                  )}
                </div>

                {t.isBuiltIn && (
                  <div
                    style={{
                      fontSize: 9, color: 'var(--gold-30)',
                      background: 'var(--gold-glow)', border: '1px solid var(--border-gold)',
                      borderRadius: 'var(--r-sm)', padding: '2px 5px', flexShrink: 0,
                    }}
                  >
                    BUILT-IN
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Right: live preview */}
        <div
          style={{
            flex: 1, padding: 28, overflowY: 'auto',
            display: 'flex', flexDirection: 'column', gap: 20,
          }}
        >
          {selected ? (
            <>
              <div style={{display: 'flex', justifyContent: "space-between", alignItems: "center"}}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                    {selected.name}
                  </h2>
                  {selected.genre && (
                    <span
                      style={{
                        fontSize: 11, color: 'var(--gold-30)',
                        background: 'var(--gold-glow)', border: '1px solid var(--border-gold)',
                        borderRadius: 'var(--r-sm)', padding: '2px 8px',
                      }}
                    >
                      {selected.genre}
                    </span>
                  )}
                  {selected.description && (
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {selected.description}
                    </span>
                  )}
                </div>

                {/* Color palette strip */}
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  {(
                    [
                      ['background',       'Background'],
                      // ['departmentHeader', 'Dept Header'],
                      ['roleTitle',        'Role Title'],
                      ['entryName',        'Entry Name'],
                      ['characterName',    'Character'],
                    ] as [keyof typeof selected.colors, string][]
                  ).map(([key, label]) => (
                    <div key={key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                      <div
                        style={{
                          width: 28, height: 28, borderRadius: 'var(--r-sm)',
                          background: selected.colors[key],
                          border: '1px solid rgba(255,255,255,0.12)',
                        }}
                      />
                      <span style={{ fontSize: 9, color: 'var(--text-muted)', textAlign: 'center' }}>
                        {label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <LivePreview
                customTemplate={selected}
                customLayout={DUMMY_LAYOUT}
                elapsed={elapsed}
                isPlaying={isPlaying}
                setElapsed={setElapsed}
                setIsPlaying={setIsPlaying}
                showScrubber={true}
              />
            </>
          ) : (
            <div
              style={{
                flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--text-muted)', fontSize: 14,
              }}
            >
              {loading ? 'Loading templates…' : 'Select a template to preview'}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
