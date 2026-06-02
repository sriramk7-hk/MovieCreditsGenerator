'use client';

import React from 'react';
import { Button } from '@/components/ui/button';

interface AspectRatioConfig {
  key: '16:9' | '9:16' | '1:1';
  label: string;
  resolution: { width: number; height: number };
  bottomPadding: number;
  columns?: 1 | 2 | 3;
  roleTitlePosition?: 'top' | 'left';
  icon: React.ReactNode;
}

const ASPECT_RATIOS: AspectRatioConfig[] = [
  {
    key: '16:9',
    label: '16:9',
    resolution: { width: 1920, height: 1080 },
    bottomPadding: 1080,
    icon: (
      <svg width="28" height="18" viewBox="0 0 28 18" fill="none">
        <rect x="1" y="1" width="26" height="16" rx="2" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    key: '9:16',
    label: '9:16',
    resolution: { width: 1080, height: 1920 },
    bottomPadding: 1920,
    columns: 1,
    roleTitlePosition: 'top',
    icon: (
      <svg width="14" height="24" viewBox="0 0 14 24" fill="none">
        <rect x="1" y="1" width="12" height="22" rx="2" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    key: '1:1',
    label: '1:1',
    resolution: { width: 1080, height: 1080 },
    bottomPadding: 1080,
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <rect x="1" y="1" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
  },
];

interface AspectRatioSettingsProps {
  currentLayout: { resolution: { width: number; height: number }; [key: string]: any };
  currentSpacing: { [key: string]: any };
  updateTemplateModifications: (mods: any) => void;
}

export function AspectRatioSettings({ currentLayout, currentSpacing, updateTemplateModifications }: AspectRatioSettingsProps) {
  const activeAR: AspectRatioConfig['key'] =
    currentLayout.resolution.height > currentLayout.resolution.width
      ? '9:16'
      : currentLayout.resolution.width === currentLayout.resolution.height
        ? '1:1'
        : '16:9';

  return (
    <>
      <p className="section-label" style={{ marginBottom: 12 }}>Layout Size</p>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        {ASPECT_RATIOS.map(({ key, label, resolution, bottomPadding, columns, roleTitlePosition, icon }) => {
          const active = activeAR === key;
          return (
            <Button
              key={key}
              size="sm"
              style={{ flex: 1, flexDirection: 'column', height: 64, gap: 4, padding: '8px 4px' }}
              variant={active ? 'gold' : 'secondary'}
              onClick={() => updateTemplateModifications({
                layout: {
                  ...currentLayout,
                  resolution,
                  ...(columns !== undefined ? { columns } : {}),
                  ...(roleTitlePosition !== undefined ? { roleTitlePosition } : {}),
                },
                spacing: { ...currentSpacing, bottomPadding },
              })}
            >
              {icon}
              <span style={{ fontSize: 10 }}>{label}</span>
            </Button>
          );
        })}
      </div>
      <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 20, textAlign: 'center' }}>
        {currentLayout.resolution.width} × {currentLayout.resolution.height} px
      </p>
    </>
  );
}
