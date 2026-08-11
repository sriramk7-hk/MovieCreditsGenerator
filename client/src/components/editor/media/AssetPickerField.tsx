'use client';

import React, { useState } from 'react';
import { AssetPickerDialog } from './AssetPickerDialog';

interface AssetPickerFieldProps {
  value?: string;
  onChange: (url: string) => void;
  label?: string;
  /** When set, opens the picker dialog with this category chip pre-selected. */
  preferCategory?: string;
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <span style={{
      fontSize: 10, fontWeight: 600, color: 'var(--text-muted)',
      textTransform: 'uppercase', letterSpacing: '0.08em',
    }}>
      {children}
    </span>
  );
}

export function AssetPickerField({ value, onChange, label, preferCategory }: AssetPickerFieldProps) {
  const [open, setOpen] = useState(false);
  const hasValue = !!value;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {label && <FieldLabel>{label}</FieldLabel>}

      <div style={{ display: 'flex', gap: 8, alignItems: 'stretch' }}>
        {/* Thumbnail preview */}
        <button
          type="button"
          onClick={() => setOpen(true)}
          title={hasValue ? 'Change asset' : 'Choose asset'}
          style={{
            width: 56, height: 56, flexShrink: 0,
            borderRadius: 'var(--r-sm)',
            border: `1px solid ${hasValue ? 'var(--border-gold)' : 'var(--border-subtle)'}`,
            background: 'var(--bg-elevated)',
            overflow: 'hidden', cursor: 'pointer', padding: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          {hasValue ? (
            <img
              src={value}
              alt=""
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              onError={(e) => { (e.target as HTMLImageElement).style.opacity = '0.2'; }}
            />
          ) : (
            <span style={{ fontSize: 18, color: 'var(--text-muted)' }}>+</span>
          )}
        </button>

        {/* Actions column */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
          <button
            type="button"
            onClick={() => setOpen(true)}
            style={{
              padding: '5px 10px', fontSize: 11, borderRadius: 'var(--r-sm)',
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-elevated)',
              color: 'var(--text-primary)', cursor: 'pointer', textAlign: 'left',
            }}
          >
            {hasValue ? 'Change asset…' : 'Choose asset…'}
          </button>
          {hasValue && (
            <button
              type="button"
              onClick={() => onChange('')}
              style={{
                padding: '4px 10px', fontSize: 10, borderRadius: 'var(--r-sm)',
                border: '1px solid var(--border-subtle)',
                background: 'transparent', color: 'var(--text-muted)',
                cursor: 'pointer', textAlign: 'left',
              }}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <AssetPickerDialog
        open={open}
        onOpenChange={setOpen}
        onSelect={onChange}
        preferCategory={preferCategory}
      />
    </div>
  );
}
