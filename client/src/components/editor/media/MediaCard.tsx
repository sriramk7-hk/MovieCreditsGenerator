'use client';

import React, { useState } from 'react';
import type { MediaItem } from './useMediaLibrary';

interface MediaCardProps {
  item: MediaItem;
  onDelete?: (id: string) => void;
}

export function MediaCard({ item, onDelete }: MediaCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(false);

  function handleDragStart(e: React.DragEvent) {
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData(
      'application/x-media',
      JSON.stringify({ url: item.url, type: item.type, category: item.category }),
    );
  }

  const isGif = item.mimeType === 'image/gif' || item.type === 'animation';

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => { setIsHovered(false); setPendingDelete(false); }}
      style={{
        position: 'relative',
        borderRadius: 'var(--r-sm)',
        border: '1px solid var(--border-subtle)',
        background: 'var(--bg-elevated)',
        overflow: 'hidden',
        cursor: 'grab',
        aspectRatio: '1',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div style={{ flex: 1, overflow: 'hidden', background: 'rgba(255,255,255,0.03)', position: 'relative' }}>
        <img
          src={item.url}
          alt={item.filename}
          draggable={false}
          style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
          onError={(e) => { (e.target as HTMLImageElement).style.opacity = '0.2'; }}
        />
        {isGif && (
          <span style={{
            position: 'absolute', bottom: 4, right: 4,
            fontSize: 9, padding: '1px 4px', borderRadius: 2,
            background: 'rgba(0,0,0,0.6)', color: 'var(--gold-20)',
            fontWeight: 700, letterSpacing: '0.05em',
          }}>
            GIF
          </span>
        )}
      </div>

      <div style={{
        padding: '4px 6px',
        fontSize: 9,
        color: 'var(--text-muted)',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        borderTop: '1px solid var(--border-subtle)',
      }}>
        {item.filename}
      </div>

      {onDelete && (isHovered || pendingDelete) && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (pendingDelete) {
              onDelete(item._id);
            } else {
              setPendingDelete(true);
            }
          }}
          style={{
            position: 'absolute', top: 4, right: 4,
            padding: pendingDelete ? '2px 6px' : '0',
            minWidth: 18, height: 18,
            borderRadius: pendingDelete ? 'var(--r-xs)' : '50%',
            background: pendingDelete ? 'rgba(224, 80, 80, 0.25)' : 'rgba(0,0,0,0.7)',
            border: pendingDelete ? '1px solid rgba(224, 80, 80, 0.4)' : 'none',
            color: pendingDelete ? 'var(--error)' : 'var(--text-muted)',
            fontSize: pendingDelete ? 9 : 10,
            cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            whiteSpace: 'nowrap',
            transition: 'all 120ms',
          }}
        >
          {pendingDelete ? 'Delete?' : '✕'}
        </button>
      )}
    </div>
  );
}
