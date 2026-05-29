'use client';

import React, { useRef } from 'react';

interface DirectorBriefPanelProps {
  brief: string;
  onBriefChange: (brief: string) => void;
  referenceFiles: File[];
  onAddReferenceFile: (file: File) => void;
  onRemoveReferenceFile: (index: number) => void;
}

const QUICK_STARTS = [
  {
    icon: '✦',
    label: 'Epic & dramatic',
    text: 'Epic and dramatic — intense, high-contrast titles. Bold white type on deep black, strong serif fonts, powerful entry animations. Built for action blockbusters and genre films.',
  },
  {
    icon: '☽',
    label: 'Quiet & intimate',
    text: 'Quiet and intimate — soft, understated elegance. Muted tones, delicate serif typography, slow fade-ins. Perfect for indie dramas, arthouse, and personal films.',
  },
  {
    icon: '⚡',
    label: 'Fast modern broadcast',
    text: 'Fast modern broadcast — clean, minimal, professional. Sans-serif fonts, swift animations, broadcast-safe colors. Contemporary and corporate.',
  },
  {
    icon: '🎬',
    label: 'Classic Hollywood',
    text: 'Classic Hollywood — timeless prestige cinema. Deep black backgrounds, warm gold role titles, big serif names. Reverent and timeless, like the end of a prestige drama.',
  },
];

export function DirectorBriefPanel({
  brief,
  onBriefChange,
  referenceFiles,
  onAddReferenceFile,
  onRemoveReferenceFile,
}: DirectorBriefPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onAddReferenceFile(file);
      e.target.value = '';
    }
  };

  return (
    <div style={{
      background: 'var(--bg-card)',
      borderRadius: 'var(--r-xl)',
      border: '1px solid var(--border-subtle)',
      padding: 28,
      display: 'flex',
      flexDirection: 'column',
      gap: 20,
      height: '100%',
      boxSizing: 'border-box',
    }}>
      {/* Header */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span style={{ fontSize: 18 }}>🎬</span>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            Director&apos;s brief
          </h3>
        </div>
        <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
          Describe the mood, pacing and look. The Director&apos;s Assistant uses this to choose your template, colors and timing.
        </p>
      </div>

      {/* Text area */}
      <textarea
        value={brief}
        onChange={(e) => onBriefChange(e.target.value)}
        placeholder="Slow, elegant cinematic crawl on deep black. Warm gold role titles, big serif names. Reverent and timeless — like the end of a prestige drama."
        rows={5}
        style={{
          width: '100%',
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--r-md)',
          padding: '12px 14px',
          fontSize: 13,
          color: 'var(--text-primary)',
          lineHeight: 1.6,
          resize: 'none',
          outline: 'none',
          boxSizing: 'border-box',
          fontFamily: 'inherit',
          transition: 'border-color 0.15s',
        }}
        onFocus={(e) => { e.currentTarget.style.borderColor = 'var(--border-gold, var(--gold-30))'; }}
        onBlur={(e) => { e.currentTarget.style.borderColor = 'var(--border-subtle)'; }}
      />

      {/* Visual references */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.12em' }}>
            Visual References
            {referenceFiles.length > 0 && (
              <span style={{ marginLeft: 6, color: 'var(--gold-30)' }}>{referenceFiles.length} attached</span>
            )}
          </span>
          <button
            onClick={() => fileInputRef.current?.click()}
            style={{
              display: 'flex', alignItems: 'center', gap: 5,
              background: 'var(--gold-glow)',
              border: '1px solid var(--border-gold, var(--gold-30))',
              borderRadius: 'var(--r-md)',
              padding: '5px 10px',
              fontSize: 11, fontWeight: 600,
              color: 'var(--gold-30)',
              cursor: 'pointer',
              transition: 'background 0.15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,200,80,0.12)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'var(--gold-glow)'; }}
          >
            <span style={{ fontSize: 13 }}>+</span>
            Add reference
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
        </div>

        {referenceFiles.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 8 }}>
            {referenceFiles.map((file, idx) => (
              <ReferenceCard
                key={`${file.name}-${idx}`}
                file={file}
                onRemove={() => onRemoveReferenceFile(idx)}
              />
            ))}
          </div>
        )}

        <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: 0, lineHeight: 1.4 }}>
          The Director uses these to match palette, type &amp; pacing · images
        </p>
      </div>

      {/* Quick starts */}
      <div>
        <p style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 10 }}>
          Quick Starts
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {QUICK_STARTS.map((qs) => (
            <button
              key={qs.label}
              onClick={() => onBriefChange(qs.text)}
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--r-md)',
                padding: '9px 12px',
                textAlign: 'left',
                cursor: 'pointer',
                transition: 'border-color 0.15s, background 0.15s',
                display: 'flex', alignItems: 'center', gap: 7,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'var(--border-default)';
                e.currentTarget.style.background = 'var(--bg-hover, var(--bg-card))';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'var(--border-subtle)';
                e.currentTarget.style.background = 'var(--bg-elevated)';
              }}
            >
              <span style={{ fontSize: 14 }}>{qs.icon}</span>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>{qs.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function ReferenceCard({ file, onRemove }: { file: File; onRemove: () => void }) {
  const previewUrl = React.useMemo(() => URL.createObjectURL(file), [file]);

  React.useEffect(() => {
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      background: 'var(--bg-elevated)',
      border: '1px solid var(--border-subtle)',
      borderRadius: 'var(--r-md)',
      padding: '8px 10px',
    }}>
      {/* Thumbnail */}
      <div style={{
        width: 40, height: 40, flexShrink: 0,
        borderRadius: 6,
        overflow: 'hidden',
        background: 'var(--bg-canvas)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={previewUrl}
          alt={file.name}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </div>

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-primary)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {file.name}
        </p>
        <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: 0 }}>
          Reference image
        </p>
      </div>

      {/* Remove */}
      <button
        onClick={onRemove}
        style={{
          flexShrink: 0, background: 'none', border: 'none',
          cursor: 'pointer', color: 'var(--text-muted)',
          fontSize: 16, lineHeight: 1, padding: '2px 4px',
          borderRadius: 'var(--r-sm)',
          opacity: 0.6,
          transition: 'opacity 0.15s, color 0.15s',
        }}
        onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.color = 'var(--error)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.opacity = '0.6'; e.currentTarget.style.color = 'var(--text-muted)'; }}
        title="Remove reference"
      >
        ×
      </button>
    </div>
  );
}
