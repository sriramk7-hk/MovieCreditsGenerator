'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { TemplateObject } from '@/types/template.types';

interface ProjectItem {
  _id: string;
  projectName: string;
  updatedAt?: string;
  videos?: Array<{ _id?: string; id?: string }>;
}

export interface AddToExistingProjectDialogProps {
  template: TemplateObject | null;
  // Built-in Project's `_id`. When present, after `addVideo` succeeds we run
  // smart apply so the new video inherits the built-in's actual composition
  // (sequences, manifest, layerOrder) — not just its styling.
  sourceProjectId?: string | null;
  open: boolean;
  onClose(): void;
}

type Status = 'idle' | 'creating-video' | 'applying-template' | 'error';

/**
 * Adds a new video deliverable to a chosen existing project, using the
 * previously-selected template as `baseTemplateId`. When `sourceProjectId` is
 * provided (always true when opened from the /templates gallery), immediately
 * runs `applySmartTemplate` on the new video so its composition mirrors the
 * built-in Project — same result as clicking the template in the editor's
 * TemplateFinder.
 *
 * On success, navigates to the editor for the newly-created video. Smart apply
 * failure is non-fatal — the video already exists with the template's styling,
 * so we log and continue.
 */
export function AddToExistingProjectDialog({
  template,
  sourceProjectId,
  open,
  onClose,
}: AddToExistingProjectDialogProps) {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [videoName, setVideoName] = useState('New Video');
  const [status, setStatus] = useState<Status>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setSelectedProjectId(null);
    setQuery('');
    setVideoName('New Video');
    setStatus('idle');
    setErrorMsg(null);
    api.projects
      .list()
      .then((data) => {
        const list = ((data as any).projects ?? []) as ProjectItem[];
        setProjects(list);
      })
      .catch((e) => setErrorMsg(e?.message ?? 'Failed to load projects'))
      .finally(() => setLoading(false));
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => p.projectName.toLowerCase().includes(q));
  }, [projects, query]);

  const handleSubmit = async () => {
    if (!template || !selectedProjectId || !videoName.trim()) return;
    setStatus('creating-video');
    setErrorMsg(null);
    try {
      const result = await api.projects.addVideo(selectedProjectId, {
        videoName: videoName.trim(),
        baseTemplateId: String(template._id ?? template.id),
      });
      // Server returns { project } — the newly-added video is the last one.
      const project = (result as any).project ?? (result as any).data?.project;
      const videos = (project?.videos ?? []) as Array<{ _id?: string; id?: string }>;
      const newVideo = videos[videos.length - 1];
      const newVideoId = newVideo?._id ?? newVideo?.id;
      if (!newVideoId) throw new Error('Could not determine new video id from server response');

      // Smart apply — inherit the built-in's actual composition, not just its
      // styling. Failure is non-fatal (video already exists with baseTemplateId),
      // so we log and still navigate.
      if (sourceProjectId) {
        setStatus('applying-template');
        try {
          await api.projects.applySmartTemplate(selectedProjectId, newVideoId, sourceProjectId);
        } catch (err) {
          console.error('[AddToExistingProjectDialog] smart apply failed — continuing with base styling:', err);
        }
      }

      onClose();
      router.push(`/editor/${selectedProjectId}/${newVideoId}`);
    } catch (e: any) {
      setStatus('error');
      setErrorMsg(e?.message ?? 'Failed to add video');
    }
  };

  const isBusy = status === 'creating-video' || status === 'applying-template';

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-[560px] !p-0 overflow-hidden">
        <DialogHeader className="!px-6 !py-4 border-b border-[var(--border-subtle)] !space-y-0">
          <div className="flex flex-col !gap-1">
            <DialogTitle>Add to Existing Project</DialogTitle>
            <DialogDescription>
              Creates a new video deliverable inside a project you already own,
              using {template?.name ? <b>{template.name}</b> : 'the selected template'} as its base.
            </DialogDescription>
          </div>
        </DialogHeader>
        <DialogBody className="!px-6 !py-5 !space-y-4">
          {/* Search */}
          <div style={{ position: 'relative' }}>
            <Search
              className="absolute top-1/2 -translate-y-1/2 text-cinema-text-muted pointer-events-none"
              style={{ left: 12, width: 14, height: 14 }}
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your projects..."
              className="!pl-9"
              disabled={loading || isBusy}
            />
          </div>

          {/* Project list */}
          <div
            style={{
              maxHeight: 260,
              overflowY: 'auto',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--r-md)',
              background: 'var(--bg-elevated)',
            }}
          >
            {loading ? (
              <div style={{ padding: 20, fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
                Loading projects…
              </div>
            ) : filtered.length === 0 ? (
              <div style={{ padding: 20, fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
                {projects.length === 0 ? 'You have no projects yet.' : 'No projects match your search.'}
              </div>
            ) : (
              filtered.map((p) => {
                const isSelected = selectedProjectId === p._id;
                return (
                  <button
                    key={p._id}
                    onClick={() => setSelectedProjectId(p._id)}
                    disabled={isBusy}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      width: '100%',
                      padding: '10px 12px',
                      background: isSelected ? 'var(--gold-glow)' : 'transparent',
                      border: 'none',
                      borderBottom: '1px solid var(--border-subtle)',
                      cursor: 'pointer', textAlign: 'left',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: 13, fontWeight: 500,
                          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}
                      >
                        {p.projectName}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                        {(p.videos?.length ?? 0)} video{(p.videos?.length ?? 0) === 1 ? '' : 's'}
                      </div>
                    </div>
                    {isSelected && (
                      <span style={{
                        fontSize: 10, color: 'var(--gold-30)', fontWeight: 600,
                        letterSpacing: '0.08em', textTransform: 'uppercase',
                      }}>
                        Selected
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Video name */}
          <div className="!space-y-1.5">
            <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Video name</label>
            <Input
              value={videoName}
              onChange={(e) => setVideoName(e.target.value)}
              placeholder="e.g. Trailer Cut"
              disabled={isBusy}
              className="!px-3"
            />
          </div>

          {errorMsg && (
            <div className="text-xs" style={{ color: 'var(--danger, #f87171)' }}>{errorMsg}</div>
          )}

          <div className="flex justify-end !gap-2 !pt-2">
            <Button variant="ghost" size="sm" onClick={onClose} disabled={isBusy}>
              Cancel
            </Button>
            <Button
              variant="gold"
              size="sm"
              onClick={handleSubmit}
              disabled={!selectedProjectId || !videoName.trim() || isBusy}
            >
              {status === 'creating-video'
                ? 'Creating video…'
                : status === 'applying-template'
                  ? 'Applying template…'
                  : 'Add video'}
            </Button>
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
