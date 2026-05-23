'use client';

import React from 'react';

interface Props {
  projectName: string;
  durationSeconds?: number;
  isRendering?: boolean;
  size?: 'sm' | 'md';
}

function formatDuration(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function DeliverableThumbnail({ projectName, durationSeconds, isRendering, size = 'md' }: Props) {
  const w = size === 'sm' ? 56 : 80;
  const h = size === 'sm' ? 44 : 56;
  const words = projectName.trim().split(/\s+/).slice(0, 2).join(' ');

  return (
    <div style={{
      width: w, height: h,
      background: 'linear-gradient(135deg, #1a2a6c 0%, #2563eb 100%)',
      borderRadius: 6,
      position: 'relative',
      overflow: 'hidden',
      flexShrink: 0,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      border: '1px solid rgba(255,255,255,0.08)',
    }}>
      <span style={{
        fontSize: size === 'sm' ? 7 : 8,
        color: 'rgba(255,255,255,0.5)',
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        fontFamily: 'var(--font-cinzel, Cinzel, serif)',
        marginBottom: 2,
      }}>
        Director
      </span>
      <span style={{
        fontSize: size === 'sm' ? 8 : 9,
        color: 'rgba(255,255,255,0.85)',
        fontWeight: 500,
        textAlign: 'center',
        padding: '0 4px',
        lineHeight: 1.2,
        fontFamily: 'var(--font-cinzel, Cinzel, serif)',
      }}>
        {words}
      </span>

      {durationSeconds != null && (
        <span style={{
          position: 'absolute',
          bottom: 3,
          right: 4,
          fontSize: 8,
          color: 'rgba(255,255,255,0.6)',
          fontFamily: 'monospace',
        }}>
          {formatDuration(durationSeconds)}
        </span>
      )}

      {isRendering && (
        <div style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(0,0,0,0.35)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <div style={{
            width: 6, height: 6,
            borderRadius: '50%',
            background: '#4ade80',
            animation: 'pulse 1.2s ease-in-out infinite',
          }} />
        </div>
      )}
    </div>
  );
}
