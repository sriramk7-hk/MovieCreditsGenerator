'use client';

import React from 'react';

interface ParseProgressProps {
  progress: number;
  message: string;
  fileName: string;
}

const STEPS = [
  { label: 'File validated', threshold: 5 },
  { label: 'Text extracted', threshold: 30 },
  { label: 'AI analyzing crew list', threshold: 40 },
  { label: 'Structuring departments', threshold: 85 },
  { label: 'Complete', threshold: 100 },
];

function CircularRing({ progress }: { progress: number }) {
  const r = 72;
  const cx = 90;
  const cy = 90;
  const circumference = 2 * Math.PI * r;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <svg width={180} height={180} style={{ display: 'block', margin: '0 auto' }}>
      <defs>
        <linearGradient id="ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--gold-40, #B8860B)" />
          <stop offset="100%" stopColor="var(--gold-20, #FFD700)" />
        </linearGradient>
      </defs>
      {/* Track */}
      <circle
        cx={cx} cy={cy} r={r}
        fill="none"
        stroke="var(--bg-elevated)"
        strokeWidth={10}
      />
      {/* Progress arc */}
      <circle
        cx={cx} cy={cy} r={r}
        fill="none"
        stroke="url(#ring-grad)"
        strokeWidth={10}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={strokeDashoffset}
        transform={`rotate(-90 ${cx} ${cy})`}
        style={{ transition: 'stroke-dashoffset 0.6s ease' }}
      />
      {/* Percentage label */}
      <text
        x={cx} y={cy - 8}
        textAnchor="middle"
        dominantBaseline="middle"
        style={{ fill: 'var(--text-primary)', fontSize: 28, fontWeight: 700, fontFamily: 'inherit' }}
      >
        {progress}%
      </text>
      <text
        x={cx} y={cy + 18}
        textAnchor="middle"
        dominantBaseline="middle"
        style={{ fill: 'var(--text-secondary)', fontSize: 11, fontFamily: 'inherit' }}
      >
        parsing
      </text>
    </svg>
  );
}

export function ParseProgress({ progress, message, fileName }: ParseProgressProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '40px 32px', gap: 32 }}>
      <CircularRing progress={progress} />

      <div style={{ textAlign: 'center' }}>
        <p style={{ fontSize: 14, color: 'var(--text-primary)', fontWeight: 500, marginBottom: 4 }}>
          {message || 'Processing...'}
        </p>
        <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          {fileName}
        </p>
      </div>

      {/* Step checklist */}
      <div style={{ width: '100%', maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {STEPS.map((step, i) => {
          const done = progress >= step.threshold;
          const active = !done && (i === 0 || progress >= STEPS[i - 1].threshold);
          return (
            <div key={step.label} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{
                width: 22, height: 22, borderRadius: '50%', flexShrink: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 12,
                background: done
                  ? 'var(--gold-glow)'
                  : active
                    ? 'var(--bg-elevated)'
                    : 'var(--bg-elevated)',
                border: done
                  ? '1px solid var(--border-gold, var(--gold-30))'
                  : active
                    ? '1px solid var(--gold-30)'
                    : '1px solid var(--border-subtle)',
                color: done ? 'var(--gold-30)' : 'transparent',
              }}>
                {done ? '✓' : active ? (
                  <span style={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: 'var(--gold-30)',
                    animation: 'pulse 1s ease-in-out infinite',
                  }} />
                ) : null}
              </div>
              <span style={{
                fontSize: 13,
                color: done
                  ? 'var(--text-primary)'
                  : active
                    ? 'var(--gold-30)'
                    : 'var(--text-muted)',
                fontWeight: active ? 500 : 400,
              }}>
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
