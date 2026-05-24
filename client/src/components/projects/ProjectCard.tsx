'use client';

import React from 'react';

interface ProjectCardProps {
  project: {
    _id: string;
    projectName: string;
    videos?: any[];
    creditId?: { totalEntries?: number } | null;
    updatedAt?: string;
  };
  onClick: () => void;
}

function CinemaStrip() {
  const colors = [
    'var(--gold-40)', 'var(--gold-20)', 'var(--gold-30)', 'var(--gold-50)', 'var(--gold-20)',
    'var(--gold-40)', 'var(--gold-30)', 'var(--gold-20)',
  ];
  return (
    <div style={{
      height: 120,
      background: 'var(--bg-elevated)',
      borderRadius: 'var(--r-md) var(--r-md) 0 0',
      position: 'relative',
      overflow: 'hidden',
      display: 'flex',
    }}>
      {/* Sprocket holes */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0,
        display: 'flex', justifyContent: 'space-around', padding: '8px 12px',
      }}>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} style={{
            width: 10, height: 10,
            borderRadius: 2,
            background: 'var(--bg-canvas)',
            border: '1px solid var(--border-subtle)',
          }} />
        ))}
      </div>
      {/* Gold gradient frames */}
      <div style={{ display: 'flex', flex: 1, margin: '28px 8px 20px', gap: 4, alignItems: 'stretch' }}>
        {colors.map((c, i) => (
          <div key={i} style={{
            flex: 1,
            background: c,
            borderRadius: 2,
            opacity: 0.25 + (i % 3) * 0.15,
          }} />
        ))}
      </div>
      {/* Bottom sprocket holes */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        display: 'flex', justifyContent: 'space-around', padding: '8px 12px',
      }}>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} style={{
            width: 10, height: 10,
            borderRadius: 2,
            background: 'var(--bg-canvas)',
            border: '1px solid var(--border-subtle)',
          }} />
        ))}
      </div>
    </div>
  );
}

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

export function ProjectCard({ project, onClick }: ProjectCardProps) {
  const videoCount = project.videos?.length ?? 0;
  const entryCount = project.creditId?.totalEntries ?? 0;
  const hasRendering = project.videos?.some((v) => v.renderStatus === 'rendering');
  const hasCompleted = project.videos?.some((v) => (v.renders?.length ?? 0) > 0);

  return (
    <div
      onClick={onClick}
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--r-lg)',
        cursor: 'pointer',
        overflow: 'hidden',
        transition: 'border-color 0.15s, box-shadow 0.15s',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = 'var(--border-gold, var(--gold-30))';
        e.currentTarget.style.boxShadow = 'var(--shadow-gold, 0 0 0 1px var(--gold-30))';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'var(--border-subtle)';
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      <CinemaStrip />

      <div style={{ padding: '16px 20px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12, gap: 8 }}>
          <h3 style={{
            fontSize: 16, fontWeight: 600, color: 'var(--text-primary)',
            lineHeight: 1.3, flex: 1, overflow: 'hidden',
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
          }}>
            {project.projectName}
          </h3>
          {hasRendering && (
            <span style={{
              flexShrink: 0, fontSize: 10, fontWeight: 600, letterSpacing: '0.08em',
              color: '#60a5fa', background: 'rgba(96,165,250,0.1)',
              border: '1px solid rgba(96,165,250,0.25)',
              borderRadius: 'var(--r-sm)', padding: '2px 8px',
            }}>
              RENDERING
            </span>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', gap: 16 }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              {entryCount > 0 ? `${entryCount} crew members` : 'No credits'}
            </span>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              {videoCount} deliverable{videoCount !== 1 ? 's' : ''}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {project.updatedAt ? timeAgo(project.updatedAt) : ''}
            </span>
            {hasCompleted && (
              <span style={{
                fontSize: 10, fontWeight: 600, letterSpacing: '0.08em',
                color: 'var(--gold-30)', background: 'var(--gold-glow)',
                border: '1px solid var(--border-gold)',
                borderRadius: 'var(--r-sm)', padding: '2px 8px',
              }}>
                EXPORTED
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
