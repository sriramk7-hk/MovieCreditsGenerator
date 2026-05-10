'use client';

import React, { useCallback, useRef, useState } from 'react';
import { api } from '../../lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface FileDropzoneProps {
  onJobStarted: (creditId: string, jobId: string, projectId: string, videoId: string) => void;
  onMockLoaded: (projectId: string, videoId: string) => void;
}

export function FileDropzone({ onJobStarted, onMockLoaded }: FileDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoadingMock, setIsLoadingMock] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(async (file: File) => {
    setError(null);
    setUploadProgress(0);
    try {
      const result = await api.ingest.uploadFile(file, setUploadProgress);
      onJobStarted(result.creditId, result.jobId, result.projectId, result.videoId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
      setUploadProgress(null);
    }
  }, [onJobStarted]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const onInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const loadMock = async () => {
    setIsLoadingMock(true);
    setError(null);
    try {
      const result = await api.ingest.loadMock();
      onMockLoaded(result.projectId, result.videoId);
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
        onClick={() => inputRef.current?.click()}
        style={{
          border: `2px dashed ${isDragging ? 'var(--gold-30)' : 'var(--border-default)'}`,
          borderRadius: 'var(--r-xl)',
          padding: '56px 32px',
          textAlign: 'center',
          cursor: 'pointer',
          background: isDragging ? 'var(--gold-glow)' : 'var(--bg-elevated)',
          transition: 'all 220ms cubic-bezier(0.4, 0, 0.2, 1)',
          boxShadow: isDragging ? 'var(--shadow-gold)' : 'none',
        }}
      >
        <input ref={inputRef} type="file" accept=".pdf,.xlsx,.xls,.csv" onChange={onInputChange} style={{ display: 'none' }} />

        {/* Icon */}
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
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
          Supports PDF, Excel (.xlsx), and CSV files
        </p>
        <Badge variant="gold">AI-Powered Parsing</Badge>

        {/* Upload progress */}
        {uploadProgress !== null && (
          <div style={{ marginTop: 20, maxWidth: 300, marginLeft: 'auto', marginRight: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Uploading...</span>
              <span style={{ fontSize: 11, color: 'var(--gold-30)' }}>{uploadProgress}%</span>
            </div>
            <Progress value={uploadProgress} className="[&_[data-slot=progress-track]]:bg-[var(--bg-elevated)] [&_[data-slot=progress-indicator]]:bg-gradient-to-r [&_[data-slot=progress-indicator]]:from-gold-40 [&_[data-slot=progress-indicator]]:to-gold-20" />
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <Alert variant="destructive" style={{ background: 'var(--error-bg)', border: '1px solid rgba(224,80,80,0.25)', borderRadius: 'var(--r-md)' }}>
          <AlertDescription>⚠️ {error}</AlertDescription>
        </Alert>
      )}

      {/* Divider */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
        <span style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>or</span>
        <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
      </div>

      {/* Mock data loader */}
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
