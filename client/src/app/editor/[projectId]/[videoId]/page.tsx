'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { StylePanel } from '../../../../components/editor/StylePanel';
import { FreeElementsPanel } from '../../../../components/editor/FreeElementsPanel';
import { FreeElementInspector } from '../../../../components/editor/FreeElementInspector';
import { SequenceInspector } from '../../../../components/editor/SequenceInspector';
import { TimelineEditor } from '../../../../components/editor/TimelineEditor';
import { LivePreview } from '../../../../components/editor/LivePreview';
import { DirectorAssistant } from '../../../../components/chat/DirectorAssistant';
import { EditorSideNav } from '../../../../components/editor/EditorSideNav';
import { useCreditsStore } from '../../../../store/creditsStore';
import { useTemplateStore } from '../../../../store/templateStore';
import { useProjectStore } from '../../../../store/projectStore';
import { useLayoutEngine } from '../../../../hooks/useLayoutEngine';
import { useMergedTemplate } from '../../../../hooks/useMergedTemplate';
import { api } from '../../../../lib/api';
import type { CreditSchema } from '@shared/types/credit.types';
import type { TemplateObject } from '@shared/types/template.types';
import type { ProjectSchema } from '@shared/types/project.types';
import { DEFAULT_TEMPLATE } from '@shared/types/template.types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export default function ScopedEditorPage() {
  const params = useParams();
  const router = useRouter();

  // Unwrap params carefully
  const projectId = params?.projectId as string;
  const videoId = params?.videoId as string;

  const { schema, setSchema, isDirty: isCreditsDirty, markClean: markCreditsClean, selectedItem } = useCreditsStore();
  const { project, setProject, setActiveVideoId, activeVideoId, isDirty, markClean, selectedFreeElementId, selectedSequenceId } = useProjectStore();

  const rightPanelScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    rightPanelScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [selectedFreeElementId, selectedItem, selectedSequenceId]);
  const { template, setTemplate, setAvailableTemplates } = useTemplateStore();
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [isMounted, setIsMounted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const isAnythingDirty = isDirty || isCreditsDirty;

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    setElapsed(0);
    setIsPlaying(false);
  }, [videoId]);

  // Compute the current custom template for THIS video
  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);
  const sequences = activeVideo?.sequences ?? [];

  // Create a merged template for the preview and layout engine
  const mergedTemplate = useMergedTemplate(template);
  const layout = useLayoutEngine(
    schema,
    mergedTemplate,
    undefined,
    {
      department: activeVideo?.departmentOverrides || [],
      role: activeVideo?.roleOverrides || [],
      entry: activeVideo?.entryOverrides || [],
    },
    sequences,
  );

  const [isLoading, setIsLoading] = useState(true);

  async function load() {
    if (!projectId || !videoId) return;
    try {
      setIsLoading(true);
      const [projectData, templateData] = await Promise.all([
        api.projects.get(projectId),
        api.templates.list(),
      ]);

      const proj = (projectData as any).project as ProjectSchema;
      setProject(proj);
      setActiveVideoId(videoId);

      const credit = proj.creditId as unknown as CreditSchema;
      setSchema(credit);
      setAvailableTemplates(templateData as unknown as TemplateObject[]);

      const video = proj.videos.find(v => (v._id || v.id) === videoId);

      let initialTemplate: TemplateObject;
      if (video && video.baseTemplateId) {
        const dbTmpl = (templateData as any[]).find(t => t._id === video.baseTemplateId || t.id === video.baseTemplateId);
        initialTemplate = dbTmpl || { ...DEFAULT_TEMPLATE, id: 'default', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      } else {
        const templates = templateData as unknown as TemplateObject[];
        initialTemplate = templates[0] ?? {
          ...DEFAULT_TEMPLATE,
          id: 'default',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }

      setTemplate(initialTemplate);
    } catch (e) {
      console.error('Failed to load project context', e);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (isMounted) load();
  }, [projectId, videoId, isMounted]);

  const handleSave = async () => {
    if (!project || !activeVideoId || !isAnythingDirty) return;
    setSaveStatus('saving');
    try {
      const video = project.videos.find(v => (v._id || v.id) === activeVideoId);
      if (!video) throw new Error("Active video not found");

      const promises = [];

      // Save Project/Video Deliverable changes (styles, overrides)
      if (isDirty) {
        promises.push(api.projects.updateVideo(projectId, activeVideoId, {
          baseTemplateId: video.baseTemplateId,
          templateModifications: video.templateModifications,
          departmentOverrides: video.departmentOverrides,
          roleOverrides: video.roleOverrides,
          entryOverrides: video.entryOverrides,
          freeElements: video.freeElements,
          sequences: video.sequences,
          layerOrder: video.layerOrder,
        }));
      }

      // Save Credit Schema changes (text, reordering)
      if (isCreditsDirty && schema) {
        const creditId = schema._id || schema.id;
        if (creditId) {
          promises.push(api.credits.update(creditId, {
            departments: schema.departments
          }));
        }
      }

      await Promise.all(promises);

      markClean();
      markCreditsClean();
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
    } catch (e) {
      console.error('Save failed', e);
      setSaveStatus('error');
    }
  };

  if (!isMounted || isLoading) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-canvas)', color: 'var(--text-muted)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 24, marginBottom: 16 }}>🎬</div>
          <p style={{ fontFamily: 'Cinzel, serif', letterSpacing: '0.1em' }}>Initializing Production Office...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-canvas)' }}>
      {/* Top Bar */}
      <div style={{
        height: 56, display: 'flex', alignItems: 'center', padding: '0 20px', gap: 16,
        borderBottom: '1px solid var(--border-subtle)',
        position: 'relative',
        flexShrink: 0, zIndex: 30,
      }}>
        <div style={{
          position: 'absolute', inset: 0,
          background: 'var(--bg-overlay)', backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          zIndex: -1, pointerEvents: 'none'
        }} />
        <Link href="/projects" id="back-to-dashboard" style={{ color: 'var(--text-muted)', fontSize: 16, display: 'flex', alignItems: 'center', gap: 6 }}>
          ← <span style={{ fontSize: 13 }}>Workspace</span>
        </Link>
        <div style={{ width: 1, height: 20, background: 'var(--border-subtle)' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
          <span style={{ fontSize: 15, color: 'var(--text-primary)' }}>
            {project?.projectName ?? 'Loading...'}
          </span>
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            / {activeVideo?.videoName ?? '...'}
          </span>
          {isAnythingDirty && <Badge variant="outline">Unsaved changes</Badge>}
        </div>

        {/* Layout Info */}
        {layout && (
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {Math.round(layout.totalDurationSeconds)}s · {layout.totalFrames} frames · {layout.chunkCount} chunk{layout.chunkCount > 1 ? 's' : ''}
            </span>
            {layout.autoSwitchedToMultiColumn && (
              <Badge variant="gold" className="text-[9px]">Auto {layout.columns}-col</Badge>
            )}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8 }}>
          <DirectorAssistant
            projectId={projectId}
            videoId={videoId}
            customTemplate={mergedTemplate}
            customLayout={layout}
            elapsed={elapsed}
            isPlaying={isPlaying}
            setElapsed={setElapsed}
            setIsPlaying={setIsPlaying}
          />
          <Button
            id="save-credits-btn"
            variant="secondary"
            size="sm"
            onClick={handleSave}
            disabled={!isAnythingDirty || saveStatus === 'saving'}
          >
            {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'saved' ? '✓ Saved' : 'Save Video'}
          </Button>
          <Button
            id="export-credits-btn"
            variant="gold"
            size="sm"
            onClick={() => router.push(`/export/${projectId}/${videoId}`)}
          >
            🎬 Export
          </Button>
        </div>
      </div>

      {/* Main Editor Layout */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Left Sidebar (Nav + Content) */}
        <EditorSideNav />

        {/* Center: Live Preview */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 24, gap: 20, overflow: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <p className="section-label">Live Preview ({activeVideo?.videoName})</p>
            <Badge variant="outline" className="text-[9px]">CSS Variables · Instant</Badge>
          </div>
          <LivePreview
            customTemplate={mergedTemplate}
            customLayout={layout}
            elapsed={elapsed}
            isPlaying={isPlaying}
            setElapsed={setElapsed}
            setIsPlaying={setIsPlaying}
            showScrubber={sequences.length === 0 && (activeVideo?.freeElements?.length ?? 0) === 0}
          />

          {/* Sequence Timeline (shown when sequences or free elements exist) */}
          {(sequences.length > 0 || (activeVideo?.freeElements?.length ?? 0) > 0) && (
            <TimelineEditor
              sequences={sequences}
              elapsed={elapsed}
              isPlaying={isPlaying}
              setElapsed={setElapsed}
              setIsPlaying={setIsPlaying}
              totalDuration={layout?.totalDurationSeconds ?? 0}
            />
          )}

          {/* Stats */}
          {/* {layout && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
              {[
                { label: 'Duration', value: `${Math.round(layout.totalDurationSeconds)}s` },
                { label: 'Total Height', value: `${(layout.totalHeightPx / 1000).toFixed(1)}K px` },
                { label: 'Scroll Speed', value: `${Math.round(layout.effectivePps)} px/s` },
                { label: 'Columns', value: `${layout.columns}` },
              ].map(({ label, value }) => (
                <div key={label} style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--r-lg)',
                  padding: '12px 16px',
                  textAlign: 'center',
                }}>
                  <p style={{ fontSize: 18, fontWeight: 600, color: 'var(--gold-20)' }}>{value}</p>
                  <p style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: 4 }}>{label}</p>
                </div>
              ))}
            </div>
          )} */}
        </div>

        {/* Right: Style Panel */}
        <div style={{
          width: 280, flexShrink: 0,
          borderLeft: '1px solid var(--border-subtle)',
          display: 'flex', flexDirection: 'column',
          overflow: 'hidden',
        }}>
          <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-subtle)' }}>
            <p className="section-label">Style Controls</p>
          </div>
          <div ref={rightPanelScrollRef} style={{ flex: 1, overflowY: 'auto', paddingTop: 16 }}>
            {selectedSequenceId
              ? <><SequenceInspector /><StylePanel /></>
              : selectedFreeElementId
                ? <><FreeElementInspector /><StylePanel /></>
                : <StylePanel />
            }
          </div>
        </div>
      </div>
    </div>
  );
}
