'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '@/lib/api';
import { useCreditsStore } from '@/store/creditsStore';
import { useProjectStore } from '@/store/projectStore';
import { LivePreview } from '@/components/editor/LivePreview';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { TemplateObject } from '@/types/template.types';
import {
  DUMMY_VIDEO_ID,
  DUMMY_LAYOUT,
  buildDummySchema,
  buildDummyProject,
  remapProjectForPreview,
  templateFromBuiltIn,
  type BuiltInProject,
} from '@/lib/templatePreview';

// ── Gallery ──────────────────────────────────────────────────────────────────

export interface TemplatesGalleryProps {
  // `sourceProjectId` is the built-in Project's `_id` — required for the
  // caller to invoke `applySmartTemplate` after project/video creation, so
  // the new video inherits the template's actual composition (sequences,
  // manifest, layerOrder) rather than just its styling.
  onCreateNewProject(template: TemplateObject, sourceProjectId: string): void;
  onAddToExistingProject(template: TemplateObject, sourceProjectId: string): void;
}

export function TemplatesGallery({
  onCreateNewProject,
  onAddToExistingProject,
}: TemplatesGalleryProps) {
  const [builtInProjects, setBuiltInProjects] = useState<BuiltInProject[]>([]);
  const [selectedProject, setSelectedProject] = useState<BuiltInProject | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const setSchema = useCreditsStore((s) => s.setSchema);
  const setProject = useProjectStore((s) => s.setProject);
  const setActiveVideoId = useProjectStore((s) => s.setActiveVideoId);

  // Snapshot user's real store state on mount; restore on unmount. The
  // per-selection injection happens in a second effect below so re-selecting
  // a different template updates the preview stores in place.
  useEffect(() => {
    const snapSchema = useCreditsStore.getState().schema;
    const snapProject = useProjectStore.getState().project;
    const snapVideoId = useProjectStore.getState().activeVideoId;

    return () => {
      if (snapSchema) setSchema(snapSchema);
      useProjectStore.setState({ project: snapProject, activeVideoId: snapVideoId });
    };
  }, [setSchema, setProject, setActiveVideoId]);

  // Fetch built-in projects (same data source as the editor's TemplateFinder
  // — this is what gives us access to the real composition + cloned credit).
  useEffect(() => {
    setLoading(true);
    api.projects
      .getBuiltIn()
      .then((data) => {
        const list = ((data as any).projects ?? []) as BuiltInProject[];
        setBuiltInProjects(list);
        if (list.length > 0) setSelectedProject((prev) => prev ?? list[0]);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Inject the built-in Project's composition into the preview stores whenever
  // selection changes. Credit is always the generic dummy schema (consistent
  // sample content across all previews) — the built-in's own cloned Credit
  // has the developer's personal content and can be empty/broken, which
  // renders as a black screen. `remapProjectForPreview` rewrites the built-in's
  // manifest role targetIds + card textElement roleIds to reference dummy role
  // IDs so the composition structure (hero rows, split-screens, etc.) still
  // shows correctly, just with sample credit content.
  useEffect(() => {
    if (!selectedProject) {
      setSchema(buildDummySchema());
      setProject(buildDummyProject());
      setActiveVideoId(DUMMY_VIDEO_ID);
      return;
    }
    const dummy = buildDummySchema();
    setSchema(dummy);
    const projectClone = remapProjectForPreview(selectedProject, dummy);
    setProject(projectClone);
    const previewVideoId = projectClone?.videos?.[0]?._id || projectClone?.videos?.[0]?.id;
    if (previewVideoId) setActiveVideoId(String(previewVideoId));
    // Reset playback on selection change.
    setElapsed(0);
    setIsPlaying(false);
  }, [selectedProject, setSchema, setProject, setActiveVideoId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return builtInProjects;
    return builtInProjects.filter((p) => {
      const tmpl = templateFromBuiltIn(p);
      return (
        p.projectName.toLowerCase().includes(q) ||
        (tmpl?.name.toLowerCase().includes(q) ?? false) ||
        (tmpl?.genre?.toLowerCase().includes(q) ?? false) ||
        (tmpl?.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [builtInProjects, query]);

  const selectedTemplate = selectedProject ? templateFromBuiltIn(selectedProject) : null;

  return (
    <div style={{ flex: 1, display: 'flex', overflow: 'hidden', minHeight: 0 }}>

      {/* Left: search + template list */}
      <div
        style={{
          width: 300, flexShrink: 0, overflow: 'hidden',
          borderRight: '1px solid var(--border-subtle)',
          background: 'var(--bg-canvas)',
          display: 'flex', flexDirection: 'column',
        }}
      >
        {/* Search field — pattern matches TemplateFinder.tsx */}
        <div style={{ padding: '12px 12px 8px', flexShrink: 0 }}>
          <div style={{ position: 'relative' }}>
            <Search
              className="absolute top-1/2 -translate-y-1/2 text-cinema-text-muted pointer-events-none"
              style={{ left: 12, width: 14, height: 14 }}
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search templates..."
              className="!pl-9 bg-cinema-elevated focus-visible:ring-gold-30/30"
            />
          </div>
        </div>

        <div
          style={{
            fontSize: 10, fontWeight: 600, letterSpacing: '0.1em',
            textTransform: 'uppercase', color: 'var(--text-muted)',
            padding: '4px 20px 6px', flexShrink: 0,
          }}
        >
          {loading ? 'Loading…' : `${filtered.length} of ${builtInProjects.length} Templates`}
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '0 8px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {filtered.map((p) => {
            const tmpl = templateFromBuiltIn(p);
            if (!tmpl) return null;
            const key = String(p._id ?? p.id);
            const selKey = selectedProject ? String(selectedProject._id ?? selectedProject.id) : null;
            const isSelected = key === selKey;
            return (
              <button
                key={key}
                onClick={() => setSelectedProject(p)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '9px 10px', borderRadius: 'var(--r-md)',
                  border: `1px solid ${isSelected ? 'var(--border-gold)' : 'transparent'}`,
                  background: isSelected ? 'var(--gold-glow)' : 'transparent',
                  cursor: 'pointer', textAlign: 'left', transition: 'all 150ms',
                }}
              >
                <div
                  style={{
                    width: 32, height: 32, borderRadius: 'var(--r-sm)', flexShrink: 0,
                    background: tmpl.colors.background,
                    border: '1px solid rgba(255,255,255,0.08)',
                    overflow: 'hidden',
                    display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr',
                  }}
                >
                  <div style={{ background: tmpl.colors.departmentHeader }} />
                  <div style={{ background: tmpl.colors.entryName }} />
                  <div style={{ background: tmpl.colors.roleTitle }} />
                  <div style={{ background: tmpl.colors.accent ?? tmpl.colors.characterName }} />
                </div>

                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontSize: 12, fontWeight: 500, color: 'var(--text-primary)',
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}
                  >
                    {tmpl.name}
                  </div>
                  {tmpl.genre && (
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 1 }}>
                      {tmpl.genre}
                    </div>
                  )}
                </div>

                {tmpl.isBuiltIn && (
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
          {!loading && filtered.length === 0 && (
            <div style={{ padding: 20, fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
              {builtInProjects.length === 0 ? 'No built-in templates yet.' : 'No templates match your search.'}
            </div>
          )}
        </div>
      </div>

      {/* Right: preview + actions */}
      <div
        style={{
          flex: 1, padding: 28, overflowY: 'auto',
          display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0,
        }}
      >
        {selectedTemplate ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 20, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                    {selectedTemplate.name}
                  </h2>
                  {selectedTemplate.genre && (
                    <span
                      style={{
                        fontSize: 11, color: 'var(--gold-30)',
                        background: 'var(--gold-glow)', border: '1px solid var(--border-gold)',
                        borderRadius: 'var(--r-sm)', padding: '2px 8px',
                      }}
                    >
                      {selectedTemplate.genre}
                    </span>
                  )}
                </div>
                {selectedTemplate.description && (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0, maxWidth: 600 }}>
                    {selectedTemplate.description}
                  </p>
                )}
              </div>

              {/* Action buttons — parents get the template + the built-in Project's
                  _id (needed so downstream flows can invoke smart apply against
                  the built-in's composition). */}
              <div style={{ display: 'flex', gap: 10, flexShrink: 0 }}>
                <Button
                  variant="secondary"
                  onClick={() => onAddToExistingProject(selectedTemplate, String(selectedProject!._id ?? selectedProject!.id))}
                >
                  + Add to Existing Project
                </Button>
                <Button
                  variant="gold"
                  onClick={() => onCreateNewProject(selectedTemplate, String(selectedProject!._id ?? selectedProject!.id))}
                >
                  ✦ Create New Project
                </Button>
              </div>
            </div>

            <LivePreview
              customTemplate={selectedTemplate}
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
  );
}
