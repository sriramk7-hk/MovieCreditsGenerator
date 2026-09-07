'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '@/lib/api';
import { useCreditsStore } from '@/store/creditsStore';
import { useProjectStore } from '@/store/projectStore';
import { LivePreview } from '@/components/editor/LivePreview';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { TemplateObject, LayoutResult } from '@/types/template.types';
import type { CreditSchema } from '@shared/types/credit.types';
import type { ProjectSchema, VideoDeliverable } from '@shared/types/project.types';

// A built-in project as returned by `api.projects.getBuiltIn()` — the first
// video's `baseTemplateId` is populated by the server, and `creditId` is
// populated to the cloned Credit doc (see `getBuiltInProjects` in
// `server/src/controllers/project.controller.ts`).
interface BuiltInProject extends Omit<ProjectSchema, 'videos' | 'creditId'> {
  videos: (VideoDeliverable & { baseTemplateId: TemplateObject })[];
  creditId?: CreditSchema | string | null;
}

// ── Fallback dummy data for preview when a built-in Project has no credit ───
// Preview needs the creditsStore/projectStore populated so LivePreview can
// render against real data. When a built-in Project's `creditId` populate
// fails (defensive — shouldn't happen in normal operation), we fall back to
// this generic sample so the panel keeps showing something.
//
// IMPORTANT: dummy data must be produced by factories (not stored as module
// constants). `projectStore.setProject` runs `normalizeVideoTimeline` inside
// its immer producer, which mutates `video.layerOrder`. Once the dummy is in
// state, immer deep-freezes it — so a second mount that reuses the same
// literal would throw "layerOrder is read-only" on the mutating write.

const DUMMY_VIDEO_ID = 'template-preview-video';

function buildDummySchema(): CreditSchema {
  return {
    id: 'template-preview-schema',
    departments: [
      { id: 'dp-1', name: 'DIRECTED BY', order: 0, roles: [{ id: 'rl-1', title: 'Director', order: 0, entries: [{ id: 'en-1', name: 'A. Distinguished Director' }] }] },
      { id: 'dp-2', name: 'PRODUCED BY', order: 1, roles: [{ id: 'rl-2', title: 'Producer', order: 0, entries: [{ id: 'en-2', name: 'Executive Producer' }, { id: 'en-3', name: 'Associate Producer' }] }] },
      { id: 'dp-3', name: 'WRITTEN BY', order: 2, roles: [{ id: 'rl-3', title: 'Screenplay', order: 0, entries: [{ id: 'en-4', name: 'Original Screenplay Author' }] }] },
      { id: 'dp-4', name: 'CAST', order: 3, roles: [
        { id: 'rl-4', title: 'Lead Actor', order: 0, entries: [{ id: 'en-5', name: 'Lead Hero Name', characterName: 'The Hero' }] },
        { id: 'rl-5', title: 'Supporting Cast', order: 1, entries: [{ id: 'en-6', name: 'Supporting Actor A' }, { id: 'en-7', name: 'Supporting Actor B' }] },
      ] },
      { id: 'dp-5', name: 'MUSIC', order: 4, roles: [{ id: 'rl-6', title: 'Original Score', order: 0, entries: [{ id: 'en-8', name: 'Composer Name' }] }] },
      { id: 'dp-6', name: 'VISUAL EFFECTS', order: 5, roles: [{ id: 'rl-7', title: 'VFX Supervisor', order: 0, entries: [{ id: 'en-9', name: 'VFX Supervisor Name' }] }] },
    ],
    totalEntries: 9,
    status: 'completed',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function buildDummyProject(): any {
  return {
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
}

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

// ── Gallery ──────────────────────────────────────────────────────────────────

export interface TemplatesGalleryProps {
  // `sourceProjectId` is the built-in Project's `_id` — required for the
  // caller to invoke `applySmartTemplate` after project/video creation, so
  // the new video inherits the template's actual composition (sequences,
  // manifest, layerOrder) rather than just its styling.
  onCreateNewProject(template: TemplateObject, sourceProjectId: string): void;
  onAddToExistingProject(template: TemplateObject, sourceProjectId: string): void;
}

// Convert a Mongoose/immer round-trip into a plain, mutable object graph.
// `projectStore.setProject` mutates the passed video during normalization; if
// the incoming payload has any frozen sub-objects we'll blow up on write.
function deepCloneMutable<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function templateFromBuiltIn(p: BuiltInProject): TemplateObject | null {
  const raw = p.videos?.[0]?.baseTemplateId as unknown;
  if (!raw || typeof raw === 'string') return null;
  return raw as TemplateObject;
}

// Ordered flat IDs of a credit schema — used as the target pool when
// positionally filling a template composition's manifest against the dummy
// credit. Round-robins so a composition that references more roles than the
// dummy has doesn't collapse.
interface DummyIdPools {
  roleIds: string[];
  entryIds: string[];
}
function collectDummyPools(credit: CreditSchema): DummyIdPools {
  const roleIds: string[] = [];
  const entryIds: string[] = [];
  for (const dept of credit.departments ?? []) {
    for (const item of dept.roles ?? []) {
      if ((item as any).itemType === 'text-block') continue;
      const role = item as any;
      const roleId = String(role._id ?? role.id);
      if (roleId) roleIds.push(roleId);
      for (const entry of role.entries ?? []) {
        if ((entry as any).itemType === 'text-block') continue;
        const entryId = String((entry as any)._id ?? (entry as any).id);
        if (entryId) entryIds.push(entryId);
      }
    }
  }
  return { roleIds, entryIds };
}

/**
 * Preview remap — rewrites a built-in Project's video composition so its
 * `renderManifest.targetId` (role items), `sequenceOverrides.textElements.roleId`,
 * and sequence-level `targetEntryId` all reference IDs that exist in the dummy
 * credit schema. Uses positional round-robin fill (no name matching needed —
 * the dummy schema is generic sample content, so any consistent mapping looks
 * fine). Same source id always maps to the same dummy id so a template that
 * repeats a role in multiple manifest slots keeps them coherent.
 *
 * Also clears overrides — they target original IDs and would silently no-op
 * against the dummy schema, so dropping them prevents confusion during preview.
 */
function remapProjectForPreview(project: BuiltInProject, dummy: CreditSchema): any {
  const clone = deepCloneMutable(project) as any;
  const video = clone.videos?.[0];
  if (!video) return clone;

  const pools = collectDummyPools(dummy);
  if (pools.roleIds.length === 0) return clone;

  const roleMap = new Map<string, string>();
  let roleCursor = 0;
  const mapRole = (srcId: unknown): string => {
    const key = String(srcId ?? '');
    if (!key) return pools.roleIds[0];
    const existing = roleMap.get(key);
    if (existing) return existing;
    const assigned = pools.roleIds[roleCursor++ % pools.roleIds.length];
    roleMap.set(key, assigned);
    return assigned;
  };

  const entryMap = new Map<string, string>();
  let entryCursor = 0;
  const mapEntry = (srcId: unknown): string => {
    const key = String(srcId ?? '');
    if (!key || pools.entryIds.length === 0) return key;
    const existing = entryMap.get(key);
    if (existing) return existing;
    const assigned = pools.entryIds[entryCursor++ % pools.entryIds.length];
    entryMap.set(key, assigned);
    return assigned;
  };

  for (const seq of video.sequences ?? []) {
    if (seq.targetEntryId) seq.targetEntryId = mapEntry(seq.targetEntryId);
    if (Array.isArray(seq.renderManifest)) {
      for (const item of seq.renderManifest) {
        if (item.itemType === 'role' && item.targetId) {
          item.targetId = mapRole(item.targetId);
        }
      }
    }
    const textEls = seq.sequenceOverrides?.textElements;
    if (Array.isArray(textEls)) {
      for (const el of textEls) {
        if (el.roleId) el.roleId = mapRole(el.roleId);
      }
    }

    // Preview rescue: older script-seeded built-ins were persisted with
    // `isSelectiveScroll: true` and an empty `renderManifest`. In the editor
    // that's a valid "waiting for the user to drag items in" state — the
    // shared SequencePreview correctly shows the empty-state dropzone. In this
    // gallery preview it's a dead panel. Flip such scrolls to non-selective so
    // the renderer falls back to the full credit schema, giving us a natural
    // scroll of the dummy departments/roles/entries. Card / split-screen
    // sequences aren't affected — their content comes from
    // `sequenceOverrides.textElements`, not `renderManifest`.
    // Mongoose initialises renderManifest to [] on new documents even when the recipe
    // never sets it. An empty manifest in gallery preview should fall back to full-schema
    // rendering, not the editor's empty-manifest dropzone.
    if (
      (seq.type === 'scroll' || seq.type === 'split-screen') &&
      Array.isArray(seq.renderManifest) &&
      seq.renderManifest.length === 0
    ) {
      seq.isSelectiveScroll = false;
      seq.renderManifest = undefined;
    }
  }

  // Overrides key by role/dept/entry IDs from the original credit — they
  // wouldn't match anything in the dummy schema anyway. Drop them so the
  // preview reflects the template's base styling cleanly.
  video.departmentOverrides = [];
  video.roleOverrides = [];
  video.entryOverrides = [];

  return clone;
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
