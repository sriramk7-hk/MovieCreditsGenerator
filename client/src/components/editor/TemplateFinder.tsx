'use client';

import React from 'react';
import { useTemplateStore } from '../../store/templateStore';
import { useProjectStore } from '../../store/projectStore';
import { api } from '../../lib/api';
import type { TemplateObject } from '../../types/template.types';
import type { ProjectSchema } from '@shared/types/project.types';
import { Search, CheckCircle2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface BuiltInProject extends ProjectSchema {
  videos: Array<{
    baseTemplateId: TemplateObject;
    [key: string]: unknown;
  }>;
}

export function TemplateFinder() {
  const { setTemplate, syncCssVars, template: activeTemplate } = useTemplateStore();
  const { project, setProject } = useProjectStore();
  const [searchQuery, setSearchQuery] = React.useState('');
  const [builtInProjects, setBuiltInProjects] = React.useState<BuiltInProject[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [applying, setApplying] = React.useState<string | null>(null);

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
    const templateObj = builtInProject.videos[0]?.baseTemplateId;
    if (!templateObj) return;

    setTemplate(templateObj);
    syncCssVars(templateObj);

    if (!project) return;

    const projectId = project._id || project.id;
    if (!projectId) return;

    setApplying(builtInProject._id || builtInProject.id || '');
    try {
      const result = await api.projects.addVideo(projectId, {
        videoName: builtInProject.projectName,
        baseTemplateId: templateObj._id || templateObj.id,
      });
      setProject(result.project as ProjectSchema);
    } catch (e) {
      console.error('Failed to add video deliverable', e);
    } finally {
      setApplying(null);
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
                const isApplying = applying === projectId;

                return (
                  <button
                    key={projectId}
                    onClick={() => handleSelect(builtInProject)}
                    disabled={isApplying}
                    className={cn(
                      "group relative flex flex-col !space-y-2 !p-4 rounded-xl border transition-all duration-300 text-left active:scale-[0.98] disabled:opacity-60 disabled:cursor-wait",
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
                      {isApplying ? (
                        <div className="w-4 h-4 border-2 border-gold-30 border-t-transparent rounded-full animate-spin" />
                      ) : isActive ? (
                        <CheckCircle2 className="w-4 h-4 text-gold-30" />
                      ) : null}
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
