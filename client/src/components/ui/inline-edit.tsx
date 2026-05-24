'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Pencil } from 'lucide-react';

interface InlineEditProps {
  value: string;
  onSave: (newValue: string) => Promise<void>;
  className?: string;
  style?: React.CSSProperties;
  inputStyle?: React.CSSProperties;
  placeholder?: string;
  disabled?: boolean;
}

export function InlineEdit({
  value,
  onSave,
  className,
  style,
  inputStyle,
  placeholder,
  disabled = false,
}: InlineEditProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep draft in sync if value changes externally while not editing
  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  const activate = useCallback(() => {
    if (disabled) return;
    setDraft(value);
    setEditing(true);
    requestAnimationFrame(() => {
      inputRef.current?.select();
    });
  }, [disabled, value]);

  const commit = useCallback(async () => {
    const trimmed = draft.trim();
    if (!trimmed || trimmed === value) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await onSave(trimmed);
    } finally {
      setSaving(false);
      setEditing(false);
    }
  }, [draft, value, onSave]);

  const cancel = useCallback(() => {
    setDraft(value);
    setEditing(false);
  }, [value]);

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); void commit(); }
          if (e.key === 'Escape') { e.preventDefault(); cancel(); }
        }}
        disabled={saving}
        placeholder={placeholder ?? value}
        autoFocus
        style={{
          background: 'var(--bg-input, var(--bg-elevated))',
          border: '1px solid var(--border-medium, var(--border-default))',
          borderRadius: 'var(--r-sm)',
          color: 'var(--text-primary)',
          outline: 'none',
          padding: '2px 8px',
          width: '100%',
          opacity: saving ? 0.6 : 1,
          ...inputStyle,
        }}
      />
    );
  }

  return (
    <span
      onClick={activate}
      className={`group inline-flex items-center gap-1.5 ${disabled ? '' : 'cursor-text'} ${className ?? ''}`}
      style={style}
      title={disabled ? undefined : 'Click to edit'}
    >
      <span>{value}</span>
      {!disabled && (
        <Pencil
          style={{ width: 12, height: 12, opacity: 0, flexShrink: 0, transition: 'opacity 0.15s' }}
          className="group-hover:!opacity-40"
        />
      )}
    </span>
  );
}
