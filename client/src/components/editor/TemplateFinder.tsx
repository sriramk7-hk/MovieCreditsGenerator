'use client';

import React from 'react';
import { useTemplateStore } from '../../store/templateStore';
import { useCreditsStore } from '../../store/creditsStore';
import { useProjectStore } from '../../store/projectStore';
import { api } from '../../lib/api';
import type { TemplateObject } from '../../types/template.types';
import { Search, Sparkles, CheckCircle2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export function TemplateFinder() {
  const { availableTemplates, setTemplate, syncCssVars, template: activeTemplate } = useTemplateStore();
  const { schema, setSchema } = useCreditsStore();
  const [searchQuery, setSearchQuery] = React.useState('');

  const filteredTemplates = availableTemplates.filter((t) =>
    t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.genre?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const { project, activeVideoId, setBaseTemplate } = useProjectStore();

  const handleSelect = async (template: TemplateObject) => {
    setTemplate(template);
    syncCssVars(template);

    // If we are in a project context, update the project video
    if (project && activeVideoId) {
      setBaseTemplate(template._id || template.id);
    } else if (schema) {
      // Legacy fallback
      try {
        await api.credits.update(schema?._id || schema?.id || '', {
          templateId: template?._id || template?.id,
          templateModifications: {},
        });
        setSchema({ ...schema, templateId: template?._id || template?.id } as any);
      } catch (e) {
        console.error('Failed to update credit template', e);
      }
    }
  };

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

        <div className="grid grid-cols-1 gap-3">
          {filteredTemplates.length > 0 ? (
            filteredTemplates.map((tmpl, ind) => {
              const isActive = String(activeTemplate?._id) === String(tmpl._id);

              return (
                <button
                  key={ind}
                  onClick={() => handleSelect(tmpl)}
                  className={cn(
                    "group relative flex flex-col !space-y-2 !p-4 rounded-xl border transition-all duration-300 text-left active:scale-[0.98]",
                    isActive
                      ? "border-gold-30 bg-gold-glow shadow-gold/10"
                      : "border-cinema-border-subtle bg-cinema-card hover:border-cinema-border-strong hover:bg-cinema-elevated"
                  )}
                >
                  {/* Status Indicator */}
                  <div className="flex items-center justify-between w-full mb-3">
                    <span className={cn(
                      "text-[13px] font-semibold tracking-tight transition-colors",
                      isActive ? "text-gold-20" : "text-cinema-text"
                    )}>
                      {tmpl.name}
                    </span>
                    {isActive ? (
                      <CheckCircle2 className="w-4 h-4 text-gold-30" />
                    ) : (
                      !tmpl.isBuiltIn && <Sparkles className="!w-3.5 !h-3.5 text-gold-50 group-hover:text-gold-30 transition-colors" />
                    )}
                  </div>

                  {/* Mini Preview Window */}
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

                  {/* Active Border Glow */}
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
      </div>
    </div>
  );
}