import type { CSSProperties } from 'react';

// Shared style tokens used across the manifest editor components.
// Kept here so individual components stay focused on structure.

export const sectionStyle: CSSProperties = {
  padding: '12px 16px',
  borderBottom: '1px solid var(--border-subtle)',
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
};

export const labelStyle: CSSProperties = {
  fontSize: 10,
  fontWeight: 600,
  color: 'var(--text-muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
};

export const itemCardStyle: CSSProperties = {
  padding: '5px 8px',
  borderRadius: 'var(--r-sm)',
  background: 'var(--bg-input)',
  border: '1px solid var(--border-gold)',
  fontSize: 11,
};

export const ghostButtonStyle: CSSProperties = {
  fontSize: 10,
  padding: '1px 5px',
  cursor: 'pointer',
  background: 'transparent',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--r-sm)',
  color: 'var(--text-muted)',
};

export const dragHandleStyle: CSSProperties = {
  cursor: 'grab',
  userSelect: 'none',
  fontSize: 12,
  color: 'var(--text-muted)',
  flexShrink: 0,
  padding: '0 4px',
};

export const groupContainerStyle: CSSProperties = {
  position: 'relative',
  padding: '6px 8px 8px',
  borderRadius: 'var(--r-sm)',
  border: '1px dashed var(--gold-20)',
  background: 'rgba(212, 175, 55, 0.04)',
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
};

export const groupHeaderStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  fontSize: 9,
  fontWeight: 700,
  letterSpacing: '0.12em',
  color: 'var(--gold-20)',
  textTransform: 'uppercase',
};

export const insertionLineStyle: CSSProperties = {
  height: 2,
  background: 'var(--gold-20)',
  borderRadius: 1,
  margin: '2px 0',
};

export const groupHighlightOutline = '2px solid var(--gold-20)';
