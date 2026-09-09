'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { sendGAEvent } from '@next/third-parties/google';
import type { ProjectSchema, VideoDeliverable, RenderRecord } from '@shared/types/project.types';
import { useRenderJob } from '@/hooks/useRenderJob';
import { api } from '@/lib/api';
import { RenderPreviewModal } from './RenderPreviewModal';
import { Button } from '@/components/ui/button';
import { InlineEdit } from '@/components/ui/inline-edit';

interface Props {
  project: ProjectSchema;
  video: VideoDeliverable;
  onClose: () => void;
  onProjectRefresh: () => void;
}

function formatDuration(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatSize(gb: number | undefined): string {
  if (gb == null) return '—';
  if (gb < 0.001) return `${Math.round(gb * 1024 * 1024)} KB`;
  if (gb < 1) return `${(gb * 1024).toFixed(0)} MB`;
  return `${gb.toFixed(2)} GB`;
}

function codecDisplay(codec?: string): string {
  if (!codec) return '';
  const map: Record<string, string> = { h264: 'H.264', h265: 'H.265', prores422: 'ProRes 422', prores4444: 'ProRes 4444' };
  return map[codec] ?? codec.toUpperCase();
}

function resLabel(w?: number): string {
  if (!w) return '';
  if (w >= 3840) return '4K';
  if (w >= 2560) return '2.5K';
  return '1080p';
}

function StatusBadge({ status }: { status: VideoDeliverable['renderStatus'] }) {
  const map: Record<string, { text: string; bg: string; color: string }> = {
    rendering:  { text: 'RENDERING', bg: 'rgba(59,130,246,0.15)', color: '#60a5fa' },
    completed:  { text: 'READY',     bg: 'rgba(74,222,128,0.15)', color: '#4ade80' },
    failed:     { text: 'FAILED',    bg: 'rgba(239,68,68,0.15)',  color: '#f87171' },
    pending:    { text: 'PENDING',   bg: 'rgba(255,255,255,0.08)', color: 'var(--text-secondary)' },
    archived:   { text: 'ARCHIVED',  bg: 'rgba(255,255,255,0.06)', color: 'var(--text-secondary)' },
  };
  const s = map[status] ?? map.pending;
  return (
    <span style={{
      padding: '2px 8px', borderRadius: 4,
      background: s.bg, color: s.color,
      fontSize: 11, fontWeight: 600, letterSpacing: '0.06em',
      textTransform: 'uppercase', flexShrink: 0,
    }}>
      {s.text}
    </span>
  );
}

function RenderHistoryItem({
  render, version, total, onPlay, onLabelSave,
}: {
  render: RenderRecord; version: number; total: number; onPlay: () => void;
  onLabelSave: (newLabel: string) => Promise<void>;
}) {
  const res = resLabel(render.width);
  const codec = codecDisplay(render.codec);
  const specLine = [res, codec].filter(Boolean).join(' ');
  const displayLabel = render.label || specLine || '—';
  const isFailed = render.status === "failed"

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      padding: '8px 0',
      borderBottom: '1px solid var(--border-subtle)',
    }}>
      {/* Thumbnail */}
      <div style={{
        width: 36, height: 28, borderRadius: 4, flexShrink: 0,
        background: 'linear-gradient(135deg, #1a2a6c 0%, #2563eb 100%)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        border: '1px solid rgba(255,255,255,0.08)',
      }}>
        <span style={{ fontSize: 8, color: 'rgba(255,255,255,0.7)', fontFamily: 'monospace' }}>Dir</span>
      </div>

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
            v{version}
          </span>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: isFailed ? '#de4a4a' : '#4ade80', flexShrink: 0 }} />
          {isFailed ? <span style={{ fontSize: 11, color: '#de4a4a' }}>failed</span> : <span style={{ fontSize: 11, color: '#4ade80' }}>done</span>}
        </div>
        <InlineEdit
          value={displayLabel}
          onSave={onLabelSave}
          style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'flex', maxWidth: '100%' }}
          inputStyle={{ fontSize: 11 }}
        />
      </div>

      {/* Duration + size */}
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        {render.durationSeconds != null && (
          <p style={{ fontSize: 11, color: 'var(--text-primary)', margin: 0, fontFamily: 'monospace' }}>
            {formatDuration(render.durationSeconds)}
          </p>
        )}
        <p style={{ fontSize: 11, color: 'var(--text-secondary)', margin: 0 }}>
          {formatSize(render.fileSizeGb)}
        </p>
      </div>

      {/* Play */}
      {!isFailed && <button
        onClick={onPlay}
        style={{
          width: 28, height: 28, borderRadius: '50%',
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-subtle)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', flexShrink: 0,
          color: 'var(--text-primary)',
        }}
        title="Preview render"
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor">
          <path d="M2 1l7 4-7 4V1z" />
        </svg>
      </button>}
    </div>
  );
}

export function DeliverableActionSheet({ project, video, onClose, onProjectRefresh }: Props) {
  const router = useRouter();

  // Local renders state for optimistic label updates
  const [localRenders, setLocalRenders] = useState<RenderRecord[]>(
    (video.renders ?? []).slice().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    ),
  );

  useEffect(() => {
    setLocalRenders(
      (video.renders ?? []).slice().sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    );
  }, [video.renders]);

  const renders = localRenders;
  const lastRender = renders[0];

  const jobState = useRenderJob(
    video.renderStatus === 'rendering' ? (video.currentJobId ?? null) : null
  );

  // useRenderJob only tracks socket-driven progress in a hook-local state — the
  // sheet's visible status still reads from video.renderStatus on the prop. When
  // the job finishes (or fails), pull fresh server state so the badge, LIVE
  // overlay, and Render History reflect the new record without a manual reload.
  useEffect(() => {
    if (jobState.status === 'completed' || jobState.status === 'failed') {
      onProjectRefresh();
    }
  }, [jobState.status, onProjectRefresh]);

  const [previewRender, setPreviewRender] = useState<{ render: RenderRecord; version: number } | null>(null);
  const [archiving, setArchiving] = useState(false);

  const projectId = String(project._id ?? project.id);
  const videoId = String(video._id ?? video.id);

  const specParts: string[] = [];
  if (lastRender) {
    const r = resLabel(lastRender.width);
    if (r) specParts.push(r);
    if (lastRender.width && lastRender.height) specParts.push(`${lastRender.width}×${lastRender.height}`);
    const c = codecDisplay(lastRender.codec);
    if (c) specParts.push(c);
    if (lastRender.durationSeconds != null) specParts.push(formatDuration(lastRender.durationSeconds));
    if (lastRender.totalFrames) specParts.push(`${lastRender.totalFrames.toLocaleString()} frames`);
  }

  async function handleRenameVideo(newName: string) {
    await api.projects.updateVideo(projectId, videoId, { videoName: newName });
    onProjectRefresh();
  }

  async function handleUpdateRenderLabel(renderId: string, newLabel: string) {
    await api.render.updateLabel(projectId, videoId, renderId, newLabel);
    setLocalRenders((prev) =>
      prev.map((r) => (r._id === renderId ? { ...r, label: newLabel } : r)),
    );
  }

  async function handleDuplicate() {
    const baseTemplateId = typeof video.baseTemplateId === 'string'
      ? video.baseTemplateId
      : (video.baseTemplateId as any)?._id ?? (video.baseTemplateId as any)?.id ?? '';
    await api.projects.addVideo(projectId, {
      videoName: `${video.videoName} (copy)`,
      baseTemplateId,
    });
    onProjectRefresh();
  }

  async function handleArchive() {
    setArchiving(true);
    await api.projects.updateVideo(projectId, videoId, {
      renderStatus: video.renderStatus === 'archived' ? 'pending' : 'archived',
    });
    onProjectRefresh();
    setArchiving(false);
  }

  function handleDownloadLatest() {
    if (!lastRender) return;
    sendGAEvent({ event: 'video_downloaded', codec: lastRender.codec ?? 'unknown', resolution: resLabel(lastRender.width) || 'unknown' });
    const a = document.createElement('a');
    a.href = lastRender.url || "";
    a.download = `${video.videoName}_v${renders.length}.${lastRender.format}`;
    a.click();
  }

  return (
    <>
      <div style={{
        display: 'flex', flexDirection: 'column',
        height: '100%',
      }}>
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '16px 20px 0',
          flexShrink: 0,
        }}>
          <div>
            <p style={{ fontSize: 10, letterSpacing: '0.1em', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 4 }}>
              Deliverable
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <InlineEdit
                value={video.videoName}
                onSave={handleRenameVideo}
                style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', display: 'flex' }}
                inputStyle={{ fontSize: 18, fontWeight: 700 }}
              />
              <StatusBadge status={video.renderStatus} />
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: 20, cursor: 'pointer', padding: '4px 8px', lineHeight: 1 }}
          >
            ×
          </button>
        </div>

        {/* Spec line */}
        {specParts.length > 0 && (
          <p style={{ padding: '6px 20px 0', fontSize: 12, color: 'var(--text-secondary)', margin: 0 }}>
            {specParts.join(' · ')}
          </p>
        )}

        {/* Preview area */}
        <div style={{ padding: '16px 20px 0', flexShrink: 0 }}>
          <div style={{
            width: '100%', height: 180,
            background: 'linear-gradient(135deg, #1a2a6c 0%, #1e3a8a 100%)',
            borderRadius: 8,
            position: 'relative',
            overflow: 'hidden',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: '1px solid rgba(255,255,255,0.06)',
          }}>
            <div style={{ textAlign: 'center' }}>
              <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.1em', marginBottom: 6, fontFamily: 'Cinzel, serif' }}>
                Director
              </p>
              <p style={{ fontSize: 20, color: 'rgba(255,255,255,0.8)', fontFamily: 'Cinzel, serif', fontWeight: 500 }}>
                {project.projectName.slice(0, 20)}
              </p>
            </div>

            {video.renderStatus === 'rendering' && (
              <div style={{
                position: 'absolute',
                top: 10, left: 10,
                padding: '3px 8px',
                background: 'rgba(0,0,0,0.6)',
                borderRadius: 4,
                display: 'flex', alignItems: 'center', gap: 5,
              }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#4ade80', display: 'inline-block', animation: 'pulse 1s infinite' }} />
                <span style={{ fontSize: 11, color: '#fff', fontWeight: 600 }}>
                  LIVE {jobState.progress}%
                </span>
              </div>
            )}
          </div>

          {video.renderStatus === 'rendering' && jobState.status !== 'idle' && (
            <div style={{ marginTop: 8 }}>
              <div style={{ height: 3, background: 'var(--bg-elevated)', borderRadius: 2, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${jobState.progress}%`, background: '#4ade80', borderRadius: 2, transition: 'width 0.5s ease' }} />
              </div>
              {jobState.message && (
                <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>{jobState.message}</p>
              )}
            </div>
          )}
        </div>

        {/* Primary actions */}
        <div style={{ padding: '16px 20px 0', display: 'flex', gap: 10, flexShrink: 0 }}>
          <Button
            variant="gold"
            style={{ flex: 1 }}
            onClick={() => router.push(`/editor/${projectId}/${videoId}`)}
          >
            ✏️ Open Editor
          </Button>
          <Button
            variant="outline"
            style={{ flex: 1 }}
            onClick={() => router.push(`/export/${projectId}/${videoId}`)}
          >
            ⚡ Queue Render
          </Button>
        </div>

        {/* Secondary actions */}
        <div style={{
          padding: '12px 20px 0',
          display: 'flex', gap: 8,
          flexShrink: 0,
        }}>
          {[
            { label: 'Export', icon: '↓', onClick: handleDownloadLatest, disabled: !lastRender, title: lastRender ? 'Download latest render' : 'No renders yet' },
            { label: 'Duplicate', icon: '⧉', onClick: handleDuplicate, disabled: false, title: 'Duplicate deliverable' },
            { label: video.renderStatus === 'archived' ? 'Restore' : 'Archive', icon: '⊘', onClick: handleArchive, disabled: archiving, title: video.renderStatus === 'archived' ? 'Restore deliverable' : 'Archive deliverable' },
          ].map((action) => (
            <button
              key={action.label}
              onClick={action.onClick}
              disabled={action.disabled}
              title={action.title}
              style={{
                flex: 1, padding: '8px 0',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 8,
                color: action.label === 'Archive' || action.label === 'Restore'
                  ? 'var(--error)' : 'var(--text-primary)',
                fontSize: 12, cursor: action.disabled ? 'not-allowed' : 'pointer',
                opacity: action.disabled ? 0.4 : 1,
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
              }}
            >
              <span style={{ fontSize: 16 }}>{action.icon}</span>
              <span>{action.label}</span>
            </button>
          ))}
        </div>

        {/* Render History */}
        <div style={{ padding: '20px 20px 0', flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
              Render History · {renders.length}
            </span>
          </div>

          {renders.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', textAlign: 'center', padding: '24px 0' }}>
              No renders yet
            </p>
          ) : (
            renders.map((render, idx) => {
              const version = renders.length - idx;
              return (
                <RenderHistoryItem
                  key={render._id}
                  render={render}
                  version={version}
                  total={renders.length}
                  onPlay={() => setPreviewRender({ render, version })}
                  onLabelSave={(label) => handleUpdateRenderLabel(render._id, label)}
                />
              );
            })
          )}

          {/* Active render placeholder if rendering and no new record yet */}
          {video.renderStatus === 'rendering' && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '8px 0',
              borderBottom: '1px solid var(--border-subtle)',
              opacity: 0.7,
            }}>
              <div style={{
                width: 36, height: 28, borderRadius: 4, flexShrink: 0,
                background: 'linear-gradient(135deg, #1a2a6c 0%, #2563eb 100%)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: '1px solid rgba(59,130,246,0.4)',
              }}>
                <span style={{ fontSize: 8, color: '#60a5fa', fontFamily: 'monospace' }}>Dir</span>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                    v{renders.length + 1}
                  </span>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#60a5fa', flexShrink: 0 }} />
                  <span style={{ fontSize: 11, color: '#60a5fa' }}>rendering</span>
                </div>
                <p style={{ fontSize: 11, color: 'var(--text-secondary)', margin: 0 }}>
                  {jobState.progress}% · {jobState.message || 'processing...'}
                </p>
              </div>
              <span style={{ fontSize: 11, color: 'var(--text-secondary)', flexShrink: 0 }}>—</span>
            </div>
          )}
        </div>

        <div style={{ height: 24 }} />
      </div>

      {previewRender && (
        <RenderPreviewModal
          render={previewRender.render}
          versionNumber={previewRender.version}
          deliverableName={video.videoName}
          projectId={projectId}
          videoId={videoId}
          onClose={() => setPreviewRender(null)}
        />
      )}
    </>
  );
}
