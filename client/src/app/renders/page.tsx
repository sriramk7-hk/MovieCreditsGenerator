'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Activity, ExternalLink, MoreHorizontal } from 'lucide-react';
import { api } from '@/lib/api';
import { useSession } from '@/lib/auth-client';
import { WorkspaceSideNav } from '@/components/workspace/WorkspaceSideNav';
import { Button } from '@/components/ui/button';
import {
  connectSocket,
  joinJobRoom,
  onJobProgress,
  onJobCompleted,
  onJobFailed,
} from '@/lib/socket';
import type { ProjectSchema, VideoDeliverable, RenderRecord } from '@shared/types/project.types';

// ── Helpers ───────────────────────────────────────────────────────────────────

function resLabel(w?: number): string {
  if (!w) return '';
  if (w >= 3840) return '4K';
  if (w >= 2560) return '2.5K';
  if (w >= 2048) return '2K';
  return '1080p';
}

function formatSize(gb: number): string {
  if (gb < 0.001) return '<1 MB';
  if (gb < 1) return `${(gb * 1024).toFixed(0)} MB`;
  return `${gb.toFixed(1)} GB`;
}

function fmtClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}s`;
}

function latestRender(renders?: RenderRecord[]): RenderRecord | undefined {
  if (!renders?.length) return undefined;
  return [...renders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )[0];
}

function buildFormat(render?: RenderRecord): string {
  if (!render?.width || !render?.height) return '';
  const rl = resLabel(render.width);
  const dims = `${render.width}×${render.height}`;
  return rl ? `${rl} · ${dims}` : dims;
}

// ── Row types ─────────────────────────────────────────────────────────────────

interface RenderRow {
  key: string;
  projectId: string;
  videoId: string;
  projectName: string;
  deliverableName: string;
  format: string;
  status: VideoDeliverable['renderStatus'];
  jobId?: string;
  sizeGb?: number;
  url?: string;
  totalFrames?: number;
}

interface LiveState {
  progress: number;
  message: string;
  startedAt: number;
}

// ── Row component ─────────────────────────────────────────────────────────────

function RenderTableRow({
  row,
  live,
  now,
  onMenu,
}: {
  row: RenderRow;
  live?: LiveState;
  now: number;
  onMenu: () => void;
}) {
  const pct = live?.progress ?? (row.status === 'completed' ? 100 : 0);

  // ETA
  let etaDisplay = '—';
  let etaColor = 'var(--text-secondary)';
  if (row.status === 'completed') {
    etaDisplay = 'done';
    etaColor = '#4ade80';
  } else if (row.status === 'failed') {
    etaDisplay = 'failed';
    etaColor = '#f87171';
  } else if (row.status === 'pending') {
    etaDisplay = 'queued';
  } else if (row.status === 'rendering') {
    const startedAt = live?.startedAt;
    if (startedAt && pct > 1) {
      const elapsed = (now - startedAt) / 1000;
      const remaining = (elapsed * (100 - pct)) / pct;
      etaDisplay = fmtClock(remaining);
      etaColor = 'var(--text-primary)';
    }
  }

  // Progress bar gradient
  const barFill =
    row.status === 'completed'
      ? '#4ade80'
      : row.status === 'failed'
        ? '#f87171'
        : undefined; // use gradient CSS for active

  const showBar = row.status !== 'pending';

  // Frame count label (X/Y when totalFrames known, else XX%)
  let progressLabel: string | null = null;
  if (row.status === 'rendering') {
    if (row.totalFrames) {
      progressLabel = `${Math.round((pct / 100) * row.totalFrames)}/${row.totalFrames}`;
    } else {
      progressLabel = `${Math.round(pct)}%`;
    }
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '2fr 1.3fr 2.8fr 110px 120px 36px',
        gap: 16,
        padding: '13px 20px',
        borderBottom: '1px solid var(--border-subtle)',
        alignItems: 'center',
        transition: 'background 0.12s',
        cursor: 'default',
      }}
      onMouseEnter={(e) =>
        ((e.currentTarget as HTMLElement).style.background = 'var(--bg-elevated)')
      }
      onMouseLeave={(e) =>
        ((e.currentTarget as HTMLElement).style.background = 'transparent')
      }
    >
      {/* PROJECT · DELIVERABLE */}
      <div style={{ minWidth: 0 }}>
        <p
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--text-primary)',
            margin: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {row.projectName}
        </p>
        <p
          style={{
            fontSize: 11,
            color: 'var(--text-secondary)',
            margin: '2px 0 0',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {row.deliverableName}
        </p>
      </div>

      {/* FORMAT */}
      <div>
        <span
          style={{
            fontSize: 12,
            fontFamily: 'monospace',
            color: row.format ? 'var(--text-primary)' : 'var(--text-muted)',
          }}
        >
          {row.format || '—'}
        </span>
      </div>

      {/* PROGRESS */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {!showBar ? (
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>—</span>
        ) : (
          <>
            <div
              style={{
                flex: 1,
                height: 5,
                borderRadius: 3,
                background: 'var(--bg-elevated)',
                overflow: 'hidden',
                position: 'relative',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: `${pct}%`,
                  background: barFill ?? 'linear-gradient(90deg, var(--gold-40), var(--gold-20))',
                  borderRadius: 3,
                  transition: 'width 0.6s ease',
                }}
              />
            </div>
            {row.status === 'completed' ? (
              <span style={{ fontSize: 13, color: '#4ade80', flexShrink: 0 }}>✓</span>
            ) : row.status === 'failed' ? (
              <span
                style={{
                  fontSize: 11,
                  color: '#f87171',
                  fontFamily: 'monospace',
                  flexShrink: 0,
                }}
              >
                —
              </span>
            ) : progressLabel ? (
              <span
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                  fontFamily: 'monospace',
                  flexShrink: 0,
                  minWidth: 44,
                }}
              >
                {progressLabel}
              </span>
            ) : null}
          </>
        )}
      </div>

      {/* ETA */}
      <div>
        <span
          style={{
            fontSize: 12,
            fontFamily: 'monospace',
            color: etaColor,
          }}
        >
          {etaDisplay}
        </span>
      </div>

      {/* SIZE + download link */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span
          style={{
            fontSize: 12,
            fontFamily: 'monospace',
            color: 'var(--text-secondary)',
          }}
        >
          {row.sizeGb ? formatSize(row.sizeGb) : '—'}
        </span>
        {row.status === 'completed' && row.url && (
          <a
            href={row.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            style={{
              color: 'var(--text-muted)',
              display: 'inline-flex',
              alignItems: 'center',
              flexShrink: 0,
            }}
          >
            <ExternalLink style={{ width: 12, height: 12 }} />
          </a>
        )}
      </div>

      {/* ··· menu */}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <button
          onClick={onMenu}
          style={{
            background: 'none',
            border: 'none',
            padding: '4px 6px',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            borderRadius: 4,
            lineHeight: 1,
            display: 'flex',
            alignItems: 'center',
          }}
          title="Open deliverable"
        >
          <MoreHorizontal style={{ width: 16, height: 16 }} />
        </button>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function RendersPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [rows, setRows] = useState<RenderRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [liveStates, setLiveStates] = useState<Record<string, LiveState>>({});
  const [now, setNow] = useState(Date.now());

  // Clock tick for ETA countdown
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const fetchRenders = useCallback(async () => {
    try {
      const data = await api.projects.list();
      const projects = (data.projects ?? []) as ProjectSchema[];

      const allRows: RenderRow[] = [];

      for (const project of projects) {
        for (const video of project.videos ?? []) {
          const videoId = (video._id ?? video.id) as string;
          const projectId = (project._id ?? project.id) as string;
          const last = latestRender(video.renders);

          allRows.push({
            key: `${projectId}:${videoId}`,
            projectId,
            videoId,
            projectName: project.projectName,
            deliverableName: video.videoName,
            format: buildFormat(last),
            status: video.renderStatus,
            jobId: video.currentJobId,
            sizeGb: last?.fileSizeGb,
            url: last?.url,
            totalFrames: last?.totalFrames,
          });
        }
      }

      // Sort: rendering → pending → failed → completed
      const order: Record<string, number> = { rendering: 0, pending: 1, failed: 2, completed: 3 };
      allRows.sort((a, b) => (order[a.status] ?? 4) - (order[b.status] ?? 4));

      setRows(allRows);
    } catch (e) {
      console.error('Failed to fetch renders', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchRenders();
  }, [fetchRenders]);

  // Socket subscriptions for active renders
  useEffect(() => {
    const active = rows.filter((r) => r.status === 'rendering' && r.jobId);
    if (!active.length) return;

    connectSocket();
    active.forEach((r) => r.jobId && joinJobRoom(r.jobId));

    const offProgress = onJobProgress((payload) => {
      if (!active.some((r) => r.jobId === payload.jobId)) return;
      setLiveStates((prev) => ({
        ...prev,
        [payload.jobId]: {
          progress: payload.progress,
          message: payload.message,
          startedAt: prev[payload.jobId]?.startedAt ?? Date.now(),
        },
      }));
    });

    const offCompleted = onJobCompleted((payload) => {
      if (!active.some((r) => r.jobId === payload.jobId)) return;
      setLiveStates((prev) => ({
        ...prev,
        [payload.jobId]: { progress: 100, message: 'Complete', startedAt: prev[payload.jobId]?.startedAt ?? Date.now() },
      }));
      setTimeout(() => void fetchRenders(), 1500);
    });

    const offFailed = onJobFailed((payload) => {
      setLiveStates((prev) => ({
        ...prev,
        [payload.jobId]: { progress: 0, message: 'Failed', startedAt: prev[payload.jobId]?.startedAt ?? Date.now() },
      }));
    });

    return () => {
      offProgress();
      offCompleted();
      offFailed();
    };
  }, [rows, fetchRenders]);

  // Stats
  const activeCount = rows.filter((r) => r.status === 'rendering').length;
  const completedCount = rows.filter((r) => r.status === 'completed').length;
  const storageUsedGb: number = (session?.user as any)?.storageUsedGb ?? 0;

  return (
    <div
      style={{ display: 'flex', height: '100vh', background: 'var(--bg-canvas)', overflow: 'hidden' }}
    >
      <WorkspaceSideNav />

      <main style={{ flex: 1, overflowY: 'auto', padding: '40px 0' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 32px' }}>

          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              marginBottom: 36,
            }}
          >
            <div>
              <h1
                style={{
                  fontSize: 36,
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.02em',
                  marginBottom: 6,
                }}
              >
                Renders
              </h1>
              <p
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: '0.1em',
                  color: 'var(--text-secondary)',
                  textTransform: 'uppercase',
                }}
              >
                {activeCount} active&nbsp;&nbsp;·&nbsp;&nbsp;{completedCount} completed&nbsp;&nbsp;·&nbsp;&nbsp;{storageUsedGb.toFixed(1)} GB used
              </p>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <Button variant="outline" style={{ fontSize: 13 }}>
                <Activity style={{ width: 14, height: 14, marginRight: 6 }} />
                Worker status
              </Button>
              <Button variant="gold" onClick={() => router.push('/projects')}>
                + Queue Render
              </Button>
            </div>
          </div>

          {/* Table */}
          {isLoading ? (
            <p style={{ color: 'var(--text-secondary)' }}>Loading renders…</p>
          ) : rows.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--text-secondary)' }}>
              <p>
                No renders yet. Open a project and click{' '}
                <strong style={{ color: 'var(--text-primary)' }}>Export</strong> to start one.
              </p>
            </div>
          ) : (
            <div
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--r-lg)',
                overflow: 'hidden',
              }}
            >
              {/* Column headers */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '2fr 1.3fr 2.8fr 110px 120px 36px',
                  gap: 16,
                  padding: '10px 20px',
                  borderBottom: '1px solid var(--border-subtle)',
                }}
              >
                {['PROJECT · DELIVERABLE', 'FORMAT', 'PROGRESS', 'ETA', 'SIZE', ''].map((col) => (
                  <span
                    key={col}
                    style={{
                      fontSize: 10,
                      fontWeight: 600,
                      letterSpacing: '0.1em',
                      color: 'var(--text-secondary)',
                      textTransform: 'uppercase',
                    }}
                  >
                    {col}
                  </span>
                ))}
              </div>

              {/* Rows */}
              {rows.map((row) => (
                <RenderTableRow
                  key={row.key}
                  row={row}
                  live={row.jobId ? liveStates[row.jobId] : undefined}
                  now={now}
                  onMenu={() =>
                    router.push(`/export/${row.projectId}/${row.videoId}`)
                  }
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
