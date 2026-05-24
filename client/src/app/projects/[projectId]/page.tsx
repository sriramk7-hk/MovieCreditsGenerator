'use client';

import React, { useState, useEffect, useCallback, use } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useSession } from '@/lib/auth-client';
import { WorkspaceSideNav } from '@/components/workspace/WorkspaceSideNav';
import { DeliverableThumbnail } from '@/components/workspace/DeliverableThumbnail';
import { DeliverableActionSheet } from '@/components/workspace/DeliverableActionSheet';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { InlineEdit } from '@/components/ui/inline-edit';
import { getPlanConfig } from '@shared/config/plans.config';
import type { ProjectSchema, VideoDeliverable, RenderRecord } from '@shared/types/project.types';

// ── Helpers ──────────────────────────────────────────────────────────────────

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

function formatDuration(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatSize(gb: number): string {
  if (gb < 0.001) return '<1 MB';
  if (gb < 1) return `${(gb * 1024).toFixed(0)} MB`;
  return `${gb.toFixed(1)} GB`;
}

function resLabel(w?: number): string {
  if (!w) return '';
  if (w >= 3840) return '4K';
  if (w >= 2560) return '2.5K';
  return '1080p';
}

function codecDisplay(codec?: string): string {
  if (!codec) return '';
  const map: Record<string, string> = { h264: 'H.264', h265: 'H.265', prores422: 'ProRes 422', prores4444: 'ProRes 4444' };
  return map[codec] ?? codec.toUpperCase();
}

function lastRenderOf(video: VideoDeliverable): RenderRecord | undefined {
  if (!video.renders?.length) return undefined;
  return [...video.renders].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
}

function allRendersFromProject(project: ProjectSchema): RenderRecord[] {
  return project.videos.flatMap((v) => v.renders ?? []);
}

// ── Status indicator ──────────────────────────────────────────────────────────

function StatusDot({ status }: { status: VideoDeliverable['renderStatus'] }) {
  const colors: Record<string, string> = {
    rendering: '#60a5fa',
    completed: '#4ade80',
    failed: '#f87171',
    pending: '#6b7280',
    archived: '#6b7280',
  };
  const labels: Record<string, string> = {
    rendering: 'rendering',
    completed: 'ready',
    failed: 'failed',
    pending: 'pending',
    archived: 'archived',
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{ width: 7, height: 7, borderRadius: '50%', background: colors[status] ?? '#6b7280', flexShrink: 0 }} />
      <span style={{ fontSize: 13, color: colors[status] ?? 'var(--text-secondary)' }}>
        {labels[status] ?? status}
      </span>
    </div>
  );
}

// ── Stat Card ─────────────────────────────────────────────────────────────────

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div style={{
      flex: 1, minWidth: 160,
      background: 'var(--bg-card)',
      border: '1px solid var(--border-subtle)',
      borderRadius: 'var(--r-lg)',
      padding: '20px 24px',
    }}>
      <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.1em', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 8 }}>
        {label}
      </p>
      <p style={{ fontSize: 32, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1, marginBottom: 4 }}>
        {value}
      </p>
      {sub && (
        <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{sub}</p>
      )}
    </div>
  );
}

// ── Deliverable Row ───────────────────────────────────────────────────────────

function DeliverableRow({
  project,
  video,
  isSelected,
  onClick,
  onRenameVideo,
}: {
  project: ProjectSchema;
  video: VideoDeliverable;
  isSelected: boolean;
  onClick: () => void;
  onRenameVideo: (videoId: string, newName: string) => Promise<void>;
}) {
  const last = lastRenderOf(video);
  const renders = video.renders ?? [];
  const updatedAt = last?.createdAt ?? (project as any).updatedAt ?? '';

  const formatParts: string[] = [];
  if (last) {
    const r = resLabel(last.width);
    if (r) formatParts.push(r);
    if (last.width && last.height) formatParts.push(`${last.width}×${last.height}`);
    const c = codecDisplay(last.codec);
    if (c) formatParts.push(c);
    if (last.fps) formatParts.push(`${last.fps}fps`);
  }

  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 16,
        padding: '14px 20px',
        background: isSelected ? 'var(--bg-elevated)' : 'transparent',
        borderBottom: '1px solid var(--border-subtle)',
        cursor: 'pointer',
        transition: 'background 0.15s',
      }}
      onMouseEnter={(e) => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = 'var(--bg-elevated)'; }}
      onMouseLeave={(e) => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
    >
      {/* Thumbnail */}
      <DeliverableThumbnail
        projectName={project.projectName}
        durationSeconds={last?.durationSeconds}
        isRendering={video.renderStatus === 'rendering'}
        size="md"
      />

      {/* Name */}
      <div style={{ flex: 2, minWidth: 0 }} onClick={(e) => e.stopPropagation()}>
        <InlineEdit
          value={video.videoName}
          onSave={(name) => onRenameVideo((video._id ?? video.id) as string, name)}
          style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', display: 'flex', width: '100%' }}
          inputStyle={{ fontSize: 14, fontWeight: 600 }}
        />
        <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: 0 }}>
          {updatedAt ? `Updated ${timeAgo(updatedAt)}` : 'Not yet rendered'}
        </p>
      </div>

      {/* Format */}
      <div style={{ flex: 1.5, minWidth: 0 }}>
        <p style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 2 }}>
          Format
        </p>
        <p style={{ fontSize: 13, color: 'var(--text-primary)', fontFamily: 'monospace', margin: 0 }}>
          {formatParts.length > 0 ? formatParts.join(' · ') : '—'}
        </p>
      </div>

      {/* Renders */}
      <div style={{ width: 80, textAlign: 'center' }}>
        <p style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 2 }}>
          Renders
        </p>
        <p style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.1, margin: 0 }}>
          {renders.length}
        </p>
      </div>

      {/* Status */}
      <div style={{ width: 120 }}>
        <p style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 4 }}>
          Status
        </p>
        <StatusDot status={video.renderStatus} />
      </div>

      {/* Open button */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          onClick={(e) => { e.stopPropagation(); onClick(); }}
          style={{
            padding: '6px 14px',
            background: 'transparent',
            border: '1px solid var(--border-subtle)',
            borderRadius: 20,
            color: 'var(--text-primary)',
            fontSize: 12, cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          OPEN →
        </button>
        <span style={{ color: 'var(--text-secondary)', fontSize: 16 }}>›</span>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function ProjectDetailsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const router = useRouter();
  const { data: session } = useSession();

  const [project, setProject] = useState<ProjectSchema | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);

  const fetchProject = useCallback(async () => {
    try {
      const data = await api.projects.get(projectId) as any;
      setProject((data.project ?? data.data?.project ?? data) as ProjectSchema);
    } catch (e) {
      console.error('Failed to fetch project', e);
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  const handleRenameProject = useCallback(async (newName: string) => {
    await api.projects.rename(projectId, newName);
    setProject((prev) => prev ? { ...prev, projectName: newName } : prev);
  }, [projectId]);

  const handleRenameVideo = useCallback(async (videoId: string, newName: string) => {
    await api.projects.updateVideo(projectId, videoId, { videoName: newName });
    setProject((prev) => prev ? {
      ...prev,
      videos: prev.videos.map((v) =>
        (v._id ?? v.id) === videoId ? { ...v, videoName: newName } : v,
      ),
    } : prev);
  }, [projectId]);

  useEffect(() => { fetchProject(); }, [fetchProject]);

  if (isLoading) {
    return (
      <div style={{ display: 'flex', height: '100vh', background: 'var(--bg-canvas)' }}>
        <WorkspaceSideNav />
        <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <p style={{ color: 'var(--text-secondary)' }}>Loading project...</p>
        </main>
      </div>
    );
  }

  if (!project) {
    return (
      <div style={{ display: 'flex', height: '100vh', background: 'var(--bg-canvas)' }}>
        <WorkspaceSideNav />
        <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <p style={{ color: 'var(--text-secondary)' }}>Project not found.</p>
        </main>
      </div>
    );
  }

  const credit = (project as any).creditId as any;
  const allRenders = allRendersFromProject(project);
  const totalRenders = allRenders.length;
  const activeVideos = project.videos.filter((v) => v.renderStatus !== 'archived');
  const archivedVideos = project.videos.filter((v) => v.renderStatus === 'archived');

  // Most recent render across all videos
  const latestRender = allRenders.length > 0
    ? allRenders.reduce((a, b) => new Date(b.createdAt) > new Date(a.createdAt) ? b : a)
    : null;

  const storageUsedGb: number = (session?.user as any)?.storageUsedGb ?? 0;
  const plan = (session?.user as any)?.plan ?? 'free';
  const planConfig = getPlanConfig(plan);

  const selectedVideo = selectedVideoId
    ? project.videos.find((v) => (v._id ?? v.id) === selectedVideoId) ?? null
    : null;

  const departmentCount: number = credit?.departments?.length ?? 0;
  const totalEntries: number = credit?.totalEntries ?? 0;

  // Runtime from latest render
  const runtimeSecs = latestRender?.durationSeconds;

  // Last edit
  const lastEditStr = (project as any).updatedAt ? timeAgo((project as any).updatedAt) : '—';
  const lastRenderStr = latestRender ? timeAgo(latestRender.createdAt) : '—';

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--bg-canvas)', overflow: 'hidden' }}>
      <WorkspaceSideNav />

      {/* Main content */}
      <main style={{ flex: 1, overflowY: 'auto', padding: '40px 0' }}>
        <div style={{ maxWidth: selectedVideo ? '100%' : 1100, margin: '0 auto', padding: '0 32px' }}>

          {/* Breadcrumb */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 24, fontSize: 13, color: 'var(--text-secondary)' }}>
            <button onClick={() => router.push('/projects')} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 13, padding: 0 }}>
              Workspace
            </button>
            <span>›</span>
            <span style={{ color: 'var(--text-primary)' }}>{project.projectName}</span>
          </div>

          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: 36, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em', margin: 0 }}>
                <InlineEdit
                  value={project.projectName}
                  onSave={handleRenameProject}
                  inputStyle={{ fontSize: 36, fontWeight: 700, letterSpacing: '-0.02em' }}
                />
              </h1>
              {totalEntries > 0 && (
                <span style={{
                  padding: '4px 12px',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 20,
                  fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)',
                  letterSpacing: '0.04em',
                }}>
                  {totalEntries} NAMES
                </span>
              )}
              {runtimeSecs != null && (
                <span style={{
                  padding: '4px 12px',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 20,
                  fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)',
                  letterSpacing: '0.04em',
                }}>
                  {formatDuration(runtimeSecs)} RUNTIME
                </span>
              )}
            </div>

            <div style={{ display: 'flex', gap: 10, flexShrink: 0, marginTop: 4 }}>
              <Button variant="outline" style={{ fontSize: 13 }} disabled title="Coming soon">
                ✦ Re-parse Source
              </Button>
              <Button
                variant="gold"
                onClick={async () => {
                  const baseTemplateId = project.videos[0]
                    ? (typeof project.videos[0].baseTemplateId === 'string'
                        ? project.videos[0].baseTemplateId
                        : (project.videos[0].baseTemplateId as any)?._id ?? '')
                    : '';
                  if (!baseTemplateId) return;
                  await api.projects.addVideo(String(project._id ?? project.id), {
                    videoName: 'New Deliverable',
                    baseTemplateId,
                  });
                  fetchProject();
                }}
              >
                + New Deliverable
              </Button>
            </div>
          </div>

          {/* Meta line */}
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 32 }}>
            {(project as any).createdAt ? `Created ${new Date((project as any).createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}
            {departmentCount > 0 ? ` · ${departmentCount} department${departmentCount !== 1 ? 's' : ''}` : ''}
            {` · last edit ${lastEditStr}`}
            {latestRender ? ` · last render ${lastRenderStr}` : ''}
          </p>

          {/* Stats grid */}
          <div style={{ display: 'flex', gap: 16, marginBottom: 40, flexWrap: 'wrap' }}>
            <StatCard
              label="Deliverables"
              value={String(project.videos.length)}
              sub={[
                activeVideos.length > 0 ? `${activeVideos.length} active` : '',
                archivedVideos.length > 0 ? `${archivedVideos.length} archived` : '',
              ].filter(Boolean).join(' · ') || undefined}
            />
            <StatCard
              label="Total Renders"
              value={String(totalRenders)}
              sub={totalRenders > 0 ? 'across all formats' : undefined}
            />
            <StatCard
              label="Storage"
              value={formatSize(storageUsedGb)}
              sub={`of ${formatSize((planConfig as any).storageLimitGb ?? 2)} plan`}
            />
            <StatCard
              label="Last Render"
              value={latestRender?.durationSeconds != null ? formatDuration(latestRender.durationSeconds) : '—'}
              sub={latestRender ? `${latestRender.label ?? ''} · ${lastRenderStr}`.replace(/^·\s*/, '').trim() || undefined : undefined}
            />
          </div>

          {/* Deliverables table */}
          <div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.1em', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                  Video Deliverables
                </span>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Sorted by recent activity
                </span>
              </div>

              <div style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--r-lg)',
                overflow: 'hidden',
              }}>
                {project.videos.length === 0 ? (
                  <p style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: 14 }}>
                    No deliverables yet. Click <strong style={{ color: 'var(--text-primary)' }}>+ New Deliverable</strong> to add one.
                  </p>
                ) : (
                  [...project.videos]
                    .sort((a, b) => {
                      const at = lastRenderOf(a)?.createdAt ?? '0';
                      const bt = lastRenderOf(b)?.createdAt ?? '0';
                      return new Date(bt).getTime() - new Date(at).getTime();
                    })
                    .map((video) => {
                      const vid = (video._id ?? video.id) as string;
                      return (
                        <DeliverableRow
                          key={vid}
                          project={project}
                          video={video}
                          isSelected={selectedVideoId === vid}
                          onClick={() => setSelectedVideoId(selectedVideoId === vid ? null : vid)}
                          onRenameVideo={handleRenameVideo}
                        />
                      );
                    })
                )}

                {/* Add row */}
                <button
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    width: '100%', padding: '16px 20px',
                    background: 'transparent',
                    border: 'none',
                    borderTop: '1px dashed var(--border-subtle)',
                    color: 'var(--text-secondary)',
                    fontSize: 13, cursor: 'pointer',
                  }}
                  onClick={async () => {
                    const baseTemplateId = project.videos[0]
                      ? (typeof project.videos[0].baseTemplateId === 'string'
                          ? project.videos[0].baseTemplateId
                          : (project.videos[0].baseTemplateId as any)?._id ?? '')
                      : '';
                    if (!baseTemplateId) return;
                    await api.projects.addVideo(String(project._id ?? project.id), {
                      videoName: 'New Deliverable',
                      baseTemplateId,
                    });
                    fetchProject();
                  }}
                >
                  + Add Video Deliverable
                </button>
              </div>
            </div>

          </div>
        </div>
      </main>

      {/* Right-side sheet drawer */}
      <Sheet open={!!selectedVideoId} onOpenChange={(open) => { if (!open) setSelectedVideoId(null); }}>
        <SheetContent>
          {selectedVideo && (
            <DeliverableActionSheet
              project={project}
              video={selectedVideo}
              onClose={() => setSelectedVideoId(null)}
              onProjectRefresh={fetchProject}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
