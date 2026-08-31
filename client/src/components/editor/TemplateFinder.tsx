'use client';

import React from 'react';
import { useTemplateStore } from '../../store/templateStore';
import { useProjectStore } from '../../store/projectStore';
import { api } from '../../lib/api';
import type { TemplateObject } from '../../types/template.types';
import type { ProjectSchema, VideoDeliverable, ElementOverride } from '@shared/types/project.types';
import { cloneVideoComposition } from '@shared/utils/cloneVideoComposition';
import { Search, CheckCircle2, Sparkles } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface BuiltInProject extends ProjectSchema {
  videos: Array<Omit<VideoDeliverable, 'baseTemplateId'> & { baseTemplateId: TemplateObject }>;
}

export function TemplateFinder() {
  const { setTemplate, syncCssVars, template: activeTemplate } = useTemplateStore();
  const { project, activeVideoId, applyBuiltInToActiveVideo } = useProjectStore();
  const [searchQuery, setSearchQuery] = React.useState('');
  const [builtInProjects, setBuiltInProjects] = React.useState<BuiltInProject[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [applyingId, setApplyingId] = React.useState<string | null>(null);
  const [applyError, setApplyError] = React.useState<string | null>(null);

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

  const handleSelect = async (builtInProject: BuiltInProject) => {
    const srcVideo = builtInProject.videos[0];
    const templateObj = srcVideo?.baseTemplateId;
    if (!templateObj || !project) return;

    const activeVideo = project.videos.find(v => (v._id || v.id) === activeVideoId);
    const hasContent =
      (activeVideo?.sequences?.length ?? 0) > 0 ||
      (activeVideo?.freeElements?.length ?? 0) > 0;
    if (hasContent && !window.confirm('Apply this template? Existing sequences and overlays on this video will be replaced.')) {
      return;
    }

    const templateId = String(templateObj._id || templateObj.id);
    const sourceProjectId = String(builtInProject._id || builtInProject.id || '');
    const projectId = String(project._id || project.id || '');
    if (!sourceProjectId || !projectId || !activeVideoId) return;

    setApplyError(null);
    setApplyingId(sourceProjectId);

    try {
      // Smart apply via server-side AI agent: does deterministic remap + refines.
      const result = await api.projects.applySmartTemplate(projectId, activeVideoId, sourceProjectId);
      const v = result.video as VideoDeliverable | undefined;
      if (!v) throw new Error('Smart apply returned no video');
      applyBuiltInToActiveVideo({
        sequences:             v.sequences,
        freeElements:          v.freeElements,
        layerOrder:            v.layerOrder as string[][] | undefined,
        templateModifications: v.templateModifications,
        baseTemplateId:        templateId,
        departmentOverrides:   v.departmentOverrides as ElementOverride[] | undefined,
        roleOverrides:         v.roleOverrides as ElementOverride[] | undefined,
        entryOverrides:        v.entryOverrides as ElementOverride[] | undefined,
      });
      setTemplate(templateObj);
      syncCssVars(templateObj);
    } catch (err: any) {
      console.error('[TemplateFinder] smart apply failed, falling back to clone:', err);
      setApplyError(err?.message ?? 'Smart apply failed — used basic apply instead.');
      // Fallback: dumb client-side clone (no AI, no override remap).
      const cloned = cloneVideoComposition(
        {
          sequences:             srcVideo.sequences,
          freeElements:          srcVideo.freeElements,
          layerOrder:            srcVideo.layerOrder as any,
          templateModifications: srcVideo.templateModifications,
        },
        { newBaseTemplateId: templateId, regenerateIds: true, resetCreditReferences: true },
      );
      applyBuiltInToActiveVideo({
        sequences:             cloned.sequences,
        freeElements:          cloned.freeElements,
        layerOrder:            cloned.layerOrder as string[][] | undefined,
        templateModifications: cloned.templateModifications,
        baseTemplateId:        templateId,
      });
      setTemplate(templateObj);
      syncCssVars(templateObj);
    } finally {
      setApplyingId(null);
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
        {applyError && (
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

                const isApplying = applyingId === projectId;
                return (
                  <button
                    key={projectId}
                    onClick={() => handleSelect(builtInProject)}
                    disabled={!!applyingId}
                    className={cn(
                      "group relative flex flex-col !space-y-2 !p-4 rounded-xl border transition-all duration-300 text-left active:scale-[0.98] disabled:opacity-60 disabled:cursor-wait",
                      isActive
                        ? "border-gold-30 bg-gold-glow shadow-gold/10"
                        : "border-cinema-border-subtle bg-cinema-card hover:border-cinema-border-strong hover:bg-cinema-elevated"
                    )}
                  >
                    {isApplying && (
                      <div className="absolute inset-0 z-20 rounded-xl bg-cinema-canvas/85 backdrop-blur-sm flex flex-col items-center justify-center gap-2">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-gold-30 animate-pulse" />
                          <div className="w-4 h-4 border-2 border-gold-30 border-t-transparent rounded-full animate-spin" />
                        </div>
                        <p className="text-[10px] text-gold-20 tracking-widest uppercase">Adapting…</p>
                        <p className="text-[9px] text-cinema-text-muted">This can take up to a minute</p>
                      </div>
                    )}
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
    </div>
  );
}
