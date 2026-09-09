'use client';

import React from 'react';
import { useTemplateStore } from '../../store/templateStore';
import { useProjectStore } from '../../store/projectStore';
import { api } from '../../lib/api';
import type { ProjectSchema } from '@shared/types/project.types';
import { cloneVideoComposition } from '@shared/utils/cloneVideoComposition';
import { Search, CheckCircle2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { TemplatePreviewModal } from './TemplatePreviewModal';
import type { BuiltInProject } from '@/lib/templatePreview';

export function TemplateFinder() {
  const { setTemplate, syncCssVars, template: activeTemplate } = useTemplateStore();
  const { project, activeVideoId, applyBuiltInToActiveVideo } = useProjectStore();
  const [searchQuery, setSearchQuery] = React.useState('');
  const [builtInProjects, setBuiltInProjects] = React.useState<BuiltInProject[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [previewingProject, setPreviewingProject] = React.useState<BuiltInProject | null>(null);
  const [applying, setApplying] = React.useState(false);
  const [applyError, setApplyError] = React.useState<string | null>(null);
  // Snapshot of the real editor context taken when the preview modal is opened.
  // The modal swaps the projectStore's project/activeVideoId to a dummy for preview
  // rendering; without this snapshot we'd read the dummy ids at apply time and POST
  // them to the server (404) and mutate the dummy on the fallback client-side path.
  const [snapshot, setSnapshot] = React.useState<{ project: ProjectSchema; videoId: string } | null>(null);
  // Tells the preview modal to skip its projectStore restore on close. Used on the
  // apply paths (success + fallback) so the fresh post-apply state we push into the
  // store isn't overwritten by the modal cleanup restoring the pre-apply snapshot.
  // Reset to false in openPreview so the next Cancel still restores normally.
  const [suppressModalRestore, setSuppressModalRestore] = React.useState(false);

  React.useEffect(() => {
    setIsLoading(true);
    api.projects.getBuiltIn()
      .then((data) => setBuiltInProjects((data.projects ?? []) as BuiltInProject[]))
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

  const filteredProjects = builtInProjects.filter((p) => {
    const tmpl = p.videos[0]?.baseTemplateId;
    if (!tmpl) return false;
    return (
      p.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tmpl.genre?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const activeVideo = project?.videos.find(v => (v._id || v.id) === activeVideoId);
  // While the preview modal is open the reactive `project` is the dummy — read
  // from the snapshot instead so this reflects the real editor state.
  const snapshotActiveVideo = snapshot?.project?.videos?.find(v => (v._id || v.id) === snapshot.videoId);
  const contentSourceVideo = snapshot ? snapshotActiveVideo : activeVideo;
  const activeVideoHasContent =
    (contentSourceVideo?.sequences?.length ?? 0) > 0 ||
    (contentSourceVideo?.freeElements?.length ?? 0) > 0;

  const openPreview = (bip: BuiltInProject) => {
    if (!project || !activeVideoId) return;
    setSuppressModalRestore(false);
    setSnapshot({ project, videoId: activeVideoId });
    setPreviewingProject(bip);
  };

  const closePreview = () => {
    if (applying) return;
    setPreviewingProject(null);
    setSnapshot(null);
    setApplyError(null);
  };

  const handleApplyFromModal = async () => {
    const builtInProject = previewingProject;
    // Read the REAL editor context from the snapshot taken at preview-open time.
    // `project`/`activeVideoId` from the store are the dummy while the modal is open.
    const snap = snapshot;
    if (!builtInProject || !snap) return;

    const srcVideo = builtInProject.videos[0];
    const templateObj = srcVideo?.baseTemplateId;
    if (!templateObj) return;

    const templateId = String(templateObj._id || templateObj.id);
    const sourceProjectId = String(builtInProject._id || builtInProject.id || '');
    const realProjectId = String(snap.project._id || snap.project.id || '');
    const realVideoId = snap.videoId;
    if (!sourceProjectId || !realProjectId || !realVideoId) return;

    setApplyError(null);
    setApplying(true);

    try {
      // Smart apply via server-side AI agent: does deterministic remap + refines.
      // Persists the result on the server, so we can just refetch the project.
      await api.projects.applySmartTemplate(realProjectId, realVideoId, sourceProjectId);

      // Pull server-authoritative state — same mechanism the editor page uses on
      // mount (page.tsx `load()`). This is safer than trying to reconcile the
      // response with the dummy currently in the store.
      const fresh = ((await api.projects.get(realProjectId)) as { project: ProjectSchema }).project;

      // Push the fresh project into the store, then close the modal with restore
      // suppressed so the cleanup can't overwrite it with the pre-apply snapshot.
      useProjectStore.setState({ project: fresh, activeVideoId: realVideoId });
      setTemplate(templateObj);
      syncCssVars(templateObj);
      setSuppressModalRestore(true);
      setPreviewingProject(null);
      setSnapshot(null);
    } catch (err: any) {
      console.error('[TemplateFinder] smart apply failed, falling back to clone:', err);
      setApplyError(err?.message ?? 'Smart apply failed — used basic apply instead.');
      // Fallback: dumb client-side clone (no AI, no override remap). The server
      // wasn't updated, so we apply locally: restore the real project into the
      // store, mutate the real video, then close with restore suppressed so the
      // mutation survives the modal cleanup.
      const cloned = cloneVideoComposition(
        {
          sequences:             srcVideo.sequences,
          freeElements:          srcVideo.freeElements,
          layerOrder:            srcVideo.layerOrder as any,
          templateModifications: srcVideo.templateModifications,
        },
        { newBaseTemplateId: templateId, regenerateIds: true, resetCreditReferences: true },
      );
      useProjectStore.setState({ project: snap.project, activeVideoId: realVideoId });
      applyBuiltInToActiveVideo({
        sequences:             cloned.sequences,
        freeElements:          cloned.freeElements,
        layerOrder:            cloned.layerOrder as string[][] | undefined,
        templateModifications: cloned.templateModifications,
        baseTemplateId:        templateId,
      });
      setTemplate(templateObj);
      syncCssVars(templateObj);
      setSuppressModalRestore(true);
      setPreviewingProject(null);
      setSnapshot(null);
    } finally {
      setApplying(false);
    }
  };

  const activeTemplateId = String(activeTemplate?._id || activeTemplate?.id || '');

  return (
    <div className="flex flex-col h-full bg-cinema-canvas">
      {/* Header with Search */}
      <div className="!p-4 border-b border-cinema-border-subtle bg-cinema-surface/50">
        <div className="relative group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cinema-text-muted group-focus-within:text-gold-30 transition-colors" />
          <Input
            placeholder="Search templates..."
            className="!pl-9 h-10 text-xs bg-cinema-elevated border-cinema-border-default focus-visible:ring-gold-30/30 transition-all"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Grid List */}
      <div className="flex-1 overflow-y-auto !p-4 !space-y-3 custom-scrollbar">
        {applyError && !previewingProject && (
          <div className="mb-3 !p-3 rounded-md border border-amber-500/40 bg-amber-500/10 text-[11px] text-amber-200">
            {applyError}
          </div>
        )}
        <h3 className="section-label mb-4 !px-1">Studio Library</h3>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center !py-12 space-y-3 opacity-50">
            <div className="w-6 h-6 border-2 border-gold-30 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs text-cinema-text-muted">Loading templates...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {filteredProjects.length > 0 ? (
              filteredProjects.map((builtInProject) => {
                const tmpl = builtInProject.videos[0]?.baseTemplateId;
                if (!tmpl) return null;
                const projectId = builtInProject._id || builtInProject.id || '';
                const isActive = activeTemplateId === String(tmpl._id || tmpl.id);

                return (
                  <button
                    key={projectId}
                    onClick={() => openPreview(builtInProject)}
                    className={cn(
                      "group relative flex flex-col !space-y-2 !p-4 rounded-xl border transition-all duration-300 text-left active:scale-[0.98]",
                      isActive
                        ? "border-gold-30 bg-gold-glow shadow-gold/10"
                        : "border-cinema-border-subtle bg-cinema-card hover:border-cinema-border-strong hover:bg-cinema-elevated"
                    )}
                  >
                    {/* Name + status */}
                    <div className="flex items-center justify-between w-full mb-3">
                      <span className={cn(
                        "text-[13px] font-semibold tracking-tight transition-colors",
                        isActive ? "text-gold-20" : "text-cinema-text"
                      )}>
                        {builtInProject.projectName}
                      </span>
                      {isActive && <CheckCircle2 className="w-4 h-4 text-gold-30" />}
                    </div>

                    {/* Mini Preview */}
                    <div
                      className="w-full !h-16 rounded-lg border border-cinema-border-dim mb-3 flex items-center justify-center overflow-hidden relative shadow-inner"
                      style={{ background: tmpl.colors.background }}
                    >
                      <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/film-grain.png')]" />
                      <div className="flex flex-col gap-1 items-center scale-90 relative z-10">
                        <div style={{
                          color: tmpl.colors.departmentHeader,
                          fontSize: 9,
                          fontWeight: 800,
                          letterSpacing: '0.1em'
                        }}>
                          DIRECTOR
                        </div>
                        <div style={{
                          color: tmpl.colors.entryName,
                          fontSize: 11,
                          fontFamily: 'serif',
                          fontStyle: 'italic'
                        }}>
                          Steven Spielberg
                        </div>
                      </div>
                    </div>

                    {/* Metadata Tags */}
                    <div className="flex items-center gap-3">
                      {tmpl.genre && (
                        <span className="text-[9px] font-bold uppercase tracking-widest text-gold-20 bg-gold-glow-strong !px-2 !py-0.5 rounded-sm">
                          {tmpl.genre}
                        </span>
                      )}
                      <span className="text-[10px] text-cinema-text-muted font-medium">
                        {tmpl.layout.columns} COL · {tmpl.layout.fps} FPS
                      </span>
                    </div>

                    {/* Active glow */}
                    {isActive && (
                      <div className="absolute inset-0 rounded-xl border border-gold-30/50 animate-pulse-gold pointer-events-none" />
                    )}
                  </button>
                );
              })
            ) : (
              <div className="flex flex-col items-center justify-center !py-12 space-y-3 opacity-50">
                <Search className="!w-8 !h-8 text-cinema-text-muted" />
                <p className="text-xs text-cinema-text-muted">No cinematic matches found</p>
              </div>
            )}
          </div>
        )}
      </div>

      <TemplatePreviewModal
        builtInProject={previewingProject}
        open={!!previewingProject}
        hasContent={activeVideoHasContent}
        applying={applying}
        applyError={applyError}
        suppressRestoreOnClose={suppressModalRestore}
        onClose={closePreview}
        onApply={handleApplyFromModal}
      />
    </div>
  );
}
