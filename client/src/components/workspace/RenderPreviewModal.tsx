'use client';

import React, { useRef, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { RenderRecord } from '@shared/types/project.types';

interface Props {
  render: RenderRecord;
  versionNumber: number;
  deliverableName: string;
  projectId: string;
  videoId: string;
  onClose: () => void;
}

function formatDuration(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatSize(gb: number): string {
  if (gb < 0.001) return `${Math.round(gb * 1024 * 1024)} KB`;
  if (gb < 1) return `${Math.round(gb * 1024)} MB`;
  return `${gb.toFixed(1)} GB`;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function resolutionLabel(w?: number): string {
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

export function RenderPreviewModal({ render, versionNumber, deliverableName, projectId, videoId, onClose }: Props) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(render.durationSeconds ?? 0);
  const [speed, setSpeed] = useState(1);
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
      if (e.key === ' ') { e.preventDefault(); togglePlay(); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function togglePlay() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) { v.play(); setPlaying(true); } else { v.pause(); setPlaying(false); }
  }

  function handleTimeUpdate() {
    setCurrentTime(Math.floor(videoRef.current?.currentTime ?? 0));
  }

  function handleLoadedMetadata() {
    const d = videoRef.current?.duration ?? render.durationSeconds ?? 0;
    setDuration(Math.floor(d));
  }

  function handleSeek(e: React.ChangeEvent<HTMLInputElement>) {
    const t = Number(e.target.value);
    if (videoRef.current) videoRef.current.currentTime = t;
    setCurrentTime(t);
  }

  function handleSpeedClick() {
    const next = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 0.5;
    setSpeed(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
  }

  function handleFullscreen() {
    videoRef.current?.requestFullscreen?.();
  }

  async function handleCopyLink() {
    await navigator.clipboard.writeText(render.url || "");
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  }

  async function handleCopyShare() {
    await navigator.clipboard.writeText(render.url || "");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const resLabel = resolutionLabel(render.width);
  const codecDisp = codecDisplay(render.codec);
  const subHeader = [
    render.createdAt ? `Rendered ${timeAgo(render.createdAt)}` : '',
    formatSize(render.fileSizeGb || 0),
    resLabel && codecDisp ? `${resLabel} ${codecDisp}` : '',
    render.totalFrames ? `${render.totalFrames.toLocaleString()} frames` : '',
    render.fps ? `@ ${render.fps}fps` : '',
  ].filter(Boolean).join(' · ');

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.92)',
        display: 'flex', flexDirection: 'column',
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '12px 20px',
        borderBottom: '1px solid var(--border-subtle)',
        flexShrink: 0,
      }}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ color: 'var(--text-secondary)', flexShrink: 0 }}>
          <rect x="1" y="1" width="6" height="6" rx="1" fill="currentColor" opacity="0.5" />
          <rect x="9" y="1" width="6" height="6" rx="1" fill="currentColor" opacity="0.5" />
          <rect x="1" y="9" width="6" height="6" rx="1" fill="currentColor" opacity="0.5" />
          <rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor" opacity="0.5" />
        </svg>
        <span style={{ color: 'var(--text-primary)', fontWeight: 600, fontSize: 15 }}>
          {deliverableName}
        </span>
        <span style={{ color: 'var(--text-secondary)', fontSize: 15 }}>· v{versionNumber}</span>
        <span style={{
          padding: '2px 8px', borderRadius: 4,
          background: 'rgba(74, 222, 128, 0.15)',
          color: '#4ade80',
          fontSize: 11, fontWeight: 600, letterSpacing: '0.06em',
          textTransform: 'uppercase',
        }}>Ready</span>

        <div style={{ flex: 1 }} />

        <button
          onClick={() => router.push(`/editor/${projectId}/${videoId}`)}
          style={{
            background: 'none', border: '1px solid var(--border-subtle)',
            borderRadius: 6, padding: '5px 12px',
            color: 'var(--text-primary)', fontSize: 13, cursor: 'pointer',
          }}
        >
          Open in Editor
        </button>

        <button
          onClick={onClose}
          style={{
            background: 'none', border: 'none',
            color: 'var(--text-secondary)', fontSize: 20, cursor: 'pointer',
            lineHeight: 1, padding: '2px 6px',
          }}
        >
          ×
        </button>
      </div>

      {/* Sub-header */}
      <div style={{
        padding: '6px 20px',
        fontSize: 12, color: 'var(--text-secondary)',
        borderBottom: '1px solid var(--border-subtle)',
        flexShrink: 0,
      }}>
        {subHeader}
      </div>

      {/* Body */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Video player */}
        <div style={{
          flex: 1, display: 'flex', flexDirection: 'column',
          padding: '20px 0 20px 20px',
          minWidth: 0,
        }}>
          <div style={{
            flex: 1, position: 'relative',
            background: '#000',
            borderRadius: 8,
            overflow: 'hidden',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <video
              ref={videoRef}
              src={render.url}
              style={{ maxWidth: '100%', maxHeight: '100%', display: 'block' }}
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={handleLoadedMetadata}
              onEnded={() => setPlaying(false)}
            />

            {/* Resolution badge */}
            {render.width && render.height && (
              <div style={{
                position: 'absolute', top: 12, right: 12,
                padding: '3px 8px',
                background: 'rgba(0,0,0,0.6)',
                borderRadius: 4,
                fontSize: 11, color: '#fff',
                fontFamily: 'monospace',
              }}>
                {resLabel} · {render.width}×{render.height}
              </div>
            )}

            {/* Play overlay */}
            {!playing && (
              <button
                onClick={togglePlay}
                style={{
                  position: 'absolute',
                  width: 56, height: 56,
                  borderRadius: '50%',
                  background: 'rgba(200,160,30,0.9)',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#000',
                }}
              >
                <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M6 4l12 6-12 6V4z" />
                </svg>
              </button>
            )}
          </div>

          {/* Controls */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '10px 0 0',
          }}>
            <button
              onClick={togglePlay}
              style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', padding: 4 }}
            >
              {playing ? (
                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                  <rect x="3" y="2" width="4" height="12" rx="1" />
                  <rect x="9" y="2" width="4" height="12" rx="1" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                  <path d="M4 2l10 6-10 6V2z" />
                </svg>
              )}
            </button>

            <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontFamily: 'monospace', flexShrink: 0 }}>
              {formatDuration(currentTime)} / {formatDuration(duration)}
            </span>

            <input
              type="range"
              min={0} max={duration} value={currentTime}
              onChange={handleSeek}
              style={{ flex: 1, accentColor: '#c8a21e', height: 4 }}
            />

            <button
              onClick={handleSpeedClick}
              style={{
                background: 'none', border: '1px solid var(--border-subtle)',
                borderRadius: 4, padding: '2px 7px',
                color: 'var(--text-secondary)', fontSize: 11, cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              {speed}×
            </button>

            <span style={{
              padding: '2px 7px',
              border: '1px solid var(--border-subtle)',
              borderRadius: 4,
              fontSize: 11, color: 'var(--text-secondary)',
            }}>
              HD
            </span>

            <button
              onClick={handleFullscreen}
              style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 4 }}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                <path d="M1 1h4v2H3v2H1V1zm8 0h4v4h-2V3h-2V1zM1 9h2v2h2v2H1V9zm10 2h-2v2h4V9h-2v2z" />
              </svg>
            </button>
          </div>
        </div>

        {/* Right panel */}
        <div style={{
          width: 280, flexShrink: 0,
          padding: 20,
          borderLeft: '1px solid var(--border-subtle)',
          overflowY: 'auto',
          display: 'flex', flexDirection: 'column', gap: 24,
        }}>
          {/* Download */}
          <section>
            <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 10 }}>
              Download
            </p>
            <a
              href={render.url}
              download
              style={{
                display: 'block', textAlign: 'center',
                padding: '10px 0',
                background: 'var(--gold-30)',
                color: '#000',
                borderRadius: 8,
                fontSize: 14, fontWeight: 600,
                textDecoration: 'none',
                marginBottom: 10,
              }}
            >
              Download · {formatSize(render.fileSizeGb || 0)}
            </a>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={handleCopyLink}
                style={{
                  flex: 1, padding: '7px 0',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 6,
                  color: 'var(--text-primary)', fontSize: 12, cursor: 'pointer',
                }}
              >
                {linkCopied ? 'Copied!' : 'Copy link'}
              </button>
              <button
                style={{
                  flex: 1, padding: '7px 0',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 6,
                  color: 'var(--text-secondary)', fontSize: 12, cursor: 'not-allowed',
                  opacity: 0.5,
                }}
                disabled
                title="Coming soon"
              >
                Push to Drive
              </button>
            </div>
          </section>

          {/* Metadata */}
          <section>
            <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 10 }}>
              Metadata
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {[
                ['Duration', render.durationSeconds != null ? formatDuration(render.durationSeconds) : '—'],
                ['File size', formatSize(render.fileSizeGb || 0)],
                ['Codec', codecDisp || '—'],
                ['Resolution', render.width && render.height ? `${render.width}×${render.height}` : '—'],
                ['Frame rate', render.fps ? `${render.fps} fps` : '—'],
                ['Total frames', render.totalFrames != null ? render.totalFrames.toLocaleString() : '—'],
                ['Format', render.format ? `.${render.format}` : '—'],
              ].map(([label, value]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{label}</span>
                  <span style={{ fontSize: 12, color: 'var(--text-primary)', fontFamily: 'monospace' }}>{value}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Share */}
          <section>
            <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 10 }}>
              Share
            </p>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                readOnly
                value={render.url}
                style={{
                  flex: 1, padding: '6px 8px',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 6,
                  color: 'var(--text-secondary)', fontSize: 11,
                  overflow: 'hidden', textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              />
              <button
                onClick={handleCopyShare}
                style={{
                  padding: '6px 10px',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 6,
                  color: 'var(--text-primary)', fontSize: 12, cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                {copied ? '✓' : 'Copy'}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
