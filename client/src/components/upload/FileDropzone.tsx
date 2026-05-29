'use client';

import React, { useCallback, useRef, useState } from 'react';
import { api } from '../../lib/api';
import type { ParseResult } from '@shared/types/job.types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface FileDropzoneProps {
  selectedFile: File | null;
  onFileSelected: (file: File | null) => void;
  onMockLoaded: (parseResult: ParseResult) => void;
}

function getFileIcon(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase();
  if (ext === 'pdf') return '📄';
  if (ext === 'xlsx' || ext === 'xls') return '📊';
  if (ext === 'csv') return '📋';
  return '📁';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileDropzone({ selectedFile, onFileSelected, onMockLoaded }: FileDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoadingMock, setIsLoadingMock] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback((file: File) => {
    setError(null);
    const ext = '.' + (file.name.split('.').pop()?.toLowerCase() ?? '');
    const allowed = ['.pdf', '.xlsx', '.xls', '.csv'];
    if (!allowed.includes(ext)) {
      setError(`Unsupported file type: ${ext}. Allowed: PDF, Excel, CSV`);
      return;
    }
    onFileSelected(file);
  }, [onFileSelected]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const onInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = '';
  }, [handleFile]);

  const loadMock = async () => {
    setIsLoadingMock(true);
    setError(null);
    try {
      const result = await api.ingest.loadMock();
      onMockLoaded(result.parseResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load mock data');
    } finally {
      setIsLoadingMock(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Drop Zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        onClick={() => { if (!selectedFile) inputRef.current?.click(); }}
        style={{
          border: `2px dashed ${selectedFile ? 'var(--gold-30)' : isDragging ? 'var(--gold-30)' : 'var(--border-default)'}`,
          borderRadius: 'var(--r-xl)',
          padding: selectedFile ? '20px 24px' : '56px 32px',
          textAlign: 'center',
          cursor: selectedFile ? 'default' : 'pointer',
          background: selectedFile ? 'var(--gold-glow)' : isDragging ? 'var(--gold-glow)' : 'var(--bg-elevated)',
          transition: 'all 220ms cubic-bezier(0.4, 0, 0.2, 1)',
          boxShadow: (selectedFile || isDragging) ? 'var(--shadow-gold)' : 'none',
        }}
      >
        <input ref={inputRef} type="file" accept=".pdf,.xlsx,.xls,.csv" onChange={onInputChange} style={{ display: 'none' }} />

        {selectedFile ? (
          /* File selected state */
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{
              width: 48, height: 48, borderRadius: 10, flexShrink: 0,
              background: 'rgba(255,200,80,0.12)',
              border: '1px solid var(--border-gold, var(--gold-30))',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 24,
            }}>
              {getFileIcon(selectedFile.name)}
            </div>
            <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
              <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {selectedFile.name}
              </p>
              <p style={{ fontSize: 12, color: 'var(--gold-30)', margin: '2px 0 0' }}>
                {formatFileSize(selectedFile.size)} &middot; Ready to parse
              </p>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button
                onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}
                style={{
                  background: 'none', border: '1px solid var(--border-default)',
                  borderRadius: 'var(--r-sm)',
                  padding: '4px 8px', fontSize: 11, fontWeight: 500,
                  color: 'var(--text-secondary)', cursor: 'pointer',
                  transition: 'border-color 0.15s, color 0.15s',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--border-gold)'; e.currentTarget.style.color = 'var(--gold-30)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-default)'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
                title="Replace file"
              >
                Replace
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onFileSelected(null); }}
                style={{
                  background: 'none', border: 'none',
                  cursor: 'pointer', color: 'var(--text-muted)',
                  fontSize: 18, lineHeight: 1, padding: '2px 6px',
                  borderRadius: 'var(--r-sm)',
                  opacity: 0.6,
                  transition: 'opacity 0.15s, color 0.15s',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.color = 'var(--error)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.opacity = '0.6'; e.currentTarget.style.color = 'var(--text-muted)'; }}
                title="Remove file"
              >
                ×
              </button>
            </div>
          </div>
        ) : (
          /* Default empty state */
          <>
            <div style={{
              width: 64, height: 64, borderRadius: '50%',
              background: 'var(--gold-glow)',
              border: '1px solid var(--border-gold)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 20px',
              fontSize: 28,
              transition: 'all 220ms cubic-bezier(0.4, 0, 0.2, 1)',
              transform: isDragging ? 'scale(1.1)' : 'scale(1)',
            }}>
              🎬
            </div>
            <p style={{ fontSize: 18, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>
              Drop your crew list here
            </p>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>
              PDF, Excel (.xlsx), or CSV · up to 10MB
            </p>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
              (click to load the sample dataset)
            </p>
            <Badge variant="gold">AI-powered parsing · departments, roles &amp; names extracted automatically</Badge>
          </>
        )}
      </div>

      {error && (
        <Alert variant="destructive" style={{ background: 'var(--error-bg)', border: '1px solid rgba(224,80,80,0.25)', borderRadius: 'var(--r-md)' }}>
          <AlertDescription>⚠️ {error}</AlertDescription>
        </Alert>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
        <span style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>or</span>
        <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
      </div>

      <Button
        id="load-mock-btn"
        variant="secondary"
        onClick={loadMock}
        disabled={isLoadingMock}
        style={{ justifyContent: 'center', gap: 10, width: '100%' }}
      >
        {isLoadingMock ? (
          <span style={{ fontSize: 12 }}>Loading...</span>
        ) : (
          <>
            <span>🎭</span>
            <span>Load Sample: <em>&quot;The Seventh Gate&quot;</em> (60 crew members)</span>
          </>
        )}
      </Button>
    </div>
  );
}
