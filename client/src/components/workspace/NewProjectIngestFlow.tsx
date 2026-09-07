'use client';

import React, { useCallback, useState } from 'react';
import { X } from 'lucide-react';
import { sendGAEvent } from '@next/third-parties/google';
import { api } from '@/lib/api';
import {
  connectSocket,
  disconnectSocket,
  joinJobRoom,
  onJobProgress,
  onJobCompleted,
  onJobFailed,
} from '@/lib/socket';
import type { ParseResult } from '@shared/types/job.types';
import { FileDropzone } from '@/components/upload/FileDropzone';
import { DirectorBriefPanel } from '@/components/upload/DirectorBriefPanel';
import { Button } from '@/components/ui/button';
import { ParseProgress } from '@/components/projects/ParseProgress';
import { ReviewStep } from '@/components/projects/ReviewStep';

// State machine for the ingest flow. Extracted from `projects/page.tsx` so
// both `/projects` and `/templates` can share the same upload → parse → review
// → confirm loop without duplicating socket + fetch wiring.
//
// `applying-template` is the terminal state when a preSelectedTemplate carries
// a `sourceProjectId` (i.e. the user came from the /templates gallery). After
// confirmIngest creates the project + video, we invoke `applySmartTemplate` so
// the new video inherits the built-in Project's actual composition — not just
// its styling — before handing off to the editor.
type FlowState =
  | { mode: 'upload' }
  | { mode: 'parsing'; jobId: string; fileName: string; progress: number; message: string }
  | { mode: 'review'; parseResult: ParseResult }
  | { mode: 'applying-template' };

export interface PreSelectedTemplate {
  _id: string;
  name: string;
  applyPrompt?: string;
  // Built-in Project's `_id`. When present the ingest flow runs smart apply
  // after confirm — otherwise it just tags `baseTemplateId` and hands off.
  sourceProjectId?: string;
}

interface NewProjectIngestFlowProps {
  /**
   * When present the ingest completes with `baseTemplateId` set on the created
   * video (server also augments the director agent's brief with the template's
   * `applyPrompt`). When absent the server falls back to `findOne({isBuiltIn:true})`.
   */
  preSelectedTemplate?: PreSelectedTemplate;
  /**
   * User bailed out (Cancel button, or × on the pre-selected chip). Parent
   * decides what to do — return to gallery, workspace grid, etc.
   */
  onCancel(): void;
  /** Confirm succeeded; parent typically navigates to the editor. */
  onCreated(projectId: string, videoId: string): void;
}

export function NewProjectIngestFlow({
  preSelectedTemplate,
  onCancel,
  onCreated,
}: NewProjectIngestFlowProps) {
  const [state, setState] = useState<FlowState>({ mode: 'upload' });
  const [directorBrief, setDirectorBrief] = useState('');
  const [referenceFiles, setReferenceFiles] = useState<File[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleJobStarted = useCallback((jobId: string, fileName: string) => {
    setState({ mode: 'parsing', jobId, fileName, progress: 5, message: 'AI is parsing your crew list...' });

    connectSocket();
    joinJobRoom(jobId);

    const offProgress = onJobProgress((data) => {
      if (data.jobId !== jobId) return;
      setState((prev) => {
        if (prev.mode !== 'parsing') return prev;
        return { ...prev, progress: data.progress, message: data.message || prev.message };
      });
    });

    const offCompleted = onJobCompleted(async (data) => {
      if (data.jobId !== jobId) return;
      offProgress();
      offCompleted();
      offFailed();
      disconnectSocket();

      try {
        const result = await api.ingest.getParseResult(jobId);
        if (result.status === 'completed' && result.parseResult) {
          setState({ mode: 'review', parseResult: result.parseResult });
        } else {
          setState({ mode: 'upload' });
          alert('Parsing completed but no result was returned.');
        }
      } catch {
        setState({ mode: 'upload' });
        alert('Failed to fetch parse result. Please try again.');
      }
    });

    const offFailed = onJobFailed((data) => {
      if (data.jobId !== jobId) return;
      offProgress();
      offCompleted();
      offFailed();
      disconnectSocket();
      setState({ mode: 'upload' });
      alert(`Parsing failed: ${data.error || 'Unknown error'}`);
    });
  }, []);

  const handleMockLoaded = useCallback((parseResult: ParseResult) => {
    setState({ mode: 'review', parseResult });
  }, []);

  const handleConfirm = useCallback(
    async (result: ParseResult, projectName: string) => {
      let referenceUrls: string[] = [];
      if (referenceFiles.length > 0) {
        const uploads = await Promise.all(referenceFiles.map((f) => api.ingest.uploadReference(f)));
        referenceUrls = uploads.map((u) => u.url);
      }
      const data = await api.ingest.confirmIngest(
        result,
        projectName,
        directorBrief.trim() || undefined,
        referenceUrls.length > 0 ? referenceUrls : undefined,
        preSelectedTemplate?._id,
      );
      sendGAEvent({
        event: 'parse_confirmed',
        has_director_brief: directorBrief.trim().length > 0,
        credit_count: result.departments.reduce((sum, d) => sum + d.roles.length, 0),
        has_preselected_template: !!preSelectedTemplate,
      });

      // If we have the source built-in Project id, run smart apply so the new
      // video inherits the template's actual composition (sequences,
      // manifest, layerOrder) — not just its styling. Failure is non-fatal;
      // the project already exists with the default full-credits scroll from
      // confirmIngest, so we log and continue.
      if (preSelectedTemplate?.sourceProjectId) {
        setState({ mode: 'applying-template' });
        try {
          await api.projects.applySmartTemplate(
            data.projectId,
            data.videoId,
            preSelectedTemplate.sourceProjectId,
          );
        } catch (err) {
          console.error('[NewProjectIngestFlow] smart apply failed — continuing with base styling:', err);
        }
      }

      onCreated(data.projectId, data.videoId);
    },
    [directorBrief, referenceFiles, preSelectedTemplate, onCreated],
  );

  const handleStartParsing = useCallback(async () => {
    if (!selectedFile) return;
    setUploadError(null);
    setIsUploading(true);
    setUploadProgress(0);
    sendGAEvent({
      event: 'crew_file_upload_started',
      file_type: selectedFile.name.split('.').pop()?.toLowerCase() ?? 'unknown',
      file_size_kb: Math.round(selectedFile.size / 1024),
    });
    try {
      const result = await api.ingest.uploadFile(selectedFile, setUploadProgress);
      handleJobStarted(result.jobId, result.fileName);
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
    }
  }, [selectedFile, handleJobStarted]);

  // Review mode occupies the full parent height — same as the original
  // `projects/page.tsx` review overlay did.
  if (state.mode === 'review') {
    return (
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <ReviewStep parseResult={state.parseResult} onConfirm={handleConfirm} onCancel={onCancel} />
      </div>
    );
  }

  // Smart-apply pass runs right after confirm success when a source built-in
  // Project id is set. Show a dedicated loading state so the user knows why
  // navigation is delayed (can take up to a minute — AI agent call).
  if (state.mode === 'applying-template') {
    return (
      <div
        style={{
          padding: 60,
          background: 'var(--bg-card)',
          borderRadius: 'var(--r-xl)',
          border: '1px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-lg)',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            display: 'inline-block',
            width: 32,
            height: 32,
            borderRadius: '50%',
            border: '3px solid var(--gold-30)',
            borderTopColor: 'transparent',
            animation: 'spin 900ms linear infinite',
            marginBottom: 16,
          }}
        />
        <h2 style={{ fontSize: 18, fontWeight: 600, color: 'var(--text-primary)', margin: 0, marginBottom: 6 }}>
          Applying template composition…
        </h2>
        <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>
          Inheriting sequences and layout from{' '}
          <b style={{ color: 'var(--gold-30)' }}>{preSelectedTemplate?.name}</b>. This can take up to a minute.
        </p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // Upload / parsing mode — inline panel.
  return (
    <div style={{ marginBottom: 40 }}>
      {/* Pre-selected template chip. Dismissible only while in upload mode
          (mid-parse we hide × to avoid orphaning a running job). */}
      {preSelectedTemplate && (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 12px',
            marginBottom: 16,
            borderRadius: 999,
            background: 'var(--gold-glow)',
            border: '1px solid var(--border-gold)',
            fontSize: 12,
            color: 'var(--gold-30)',
          }}
        >
          <span style={{ fontWeight: 500 }}>Template:</span>
          <span>{preSelectedTemplate.name}</span>
          {state.mode === 'upload' && (
            <button
              onClick={onCancel}
              style={{
                background: 'none',
                border: 'none',
                padding: 2,
                marginLeft: 4,
                cursor: 'pointer',
                color: 'var(--gold-30)',
                display: 'flex',
              }}
              title="Clear template pre-selection"
            >
              <X style={{ width: 12, height: 12 }} />
            </button>
          )}
        </div>
      )}

      {/* Step indicator */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, fontSize: 12, color: 'var(--text-muted)' }}>
        {[
          { n: 1, label: 'Upload & brief', active: state.mode === 'upload' },
          { n: 2, label: 'Parse', active: state.mode === 'parsing' },
          { n: 3, label: 'Review', active: false },
          { n: 4, label: "Director's cut", active: false },
        ].map((step, i, arr) => (
          <React.Fragment key={step.n}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{
                width: 20, height: 20, borderRadius: '50%',
                background: step.active ? 'var(--gold-30)' : 'var(--bg-elevated)',
                border: `1px solid ${step.active ? 'var(--gold-30)' : 'var(--border-subtle)'}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 10, fontWeight: 700,
                color: step.active ? 'var(--bg-canvas)' : 'var(--text-muted)',
                flexShrink: 0,
              }}>{step.n}</span>
              <span style={{ color: step.active ? 'var(--text-primary)' : 'var(--text-muted)', fontWeight: step.active ? 600 : 400 }}>
                {step.label}
              </span>
            </div>
            {i < arr.length - 1 && (
              <span style={{ color: 'var(--border-subtle)', fontSize: 14, userSelect: 'none' }}>→</span>
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Panel content */}
      {state.mode === 'parsing' ? (
        <div style={{
          background: 'var(--bg-card)',
          borderRadius: 'var(--r-xl)',
          border: '1px solid var(--border-subtle)',
          overflow: 'hidden',
          boxShadow: 'var(--shadow-lg)',
        }}>
          <ParseProgress
            progress={state.progress}
            message={state.message}
            fileName={state.fileName}
          />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, alignItems: 'start' }}>
            {/* Left: file upload */}
            <div style={{
              background: 'var(--bg-card)',
              borderRadius: 'var(--r-xl)',
              border: '1px solid var(--border-subtle)',
              padding: 32,
              boxShadow: 'var(--shadow-lg)',
            }}>
              <div style={{ marginBottom: 20 }}>
                <h2 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>New Project</h2>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  Drop your crew list, then tell the Director how the credits should feel.
                </p>
              </div>
              <FileDropzone
                selectedFile={selectedFile}
                onFileSelected={setSelectedFile}
                onMockLoaded={handleMockLoaded}
              />
            </div>

            {/* Right: director's brief */}
            <DirectorBriefPanel
              brief={directorBrief}
              onBriefChange={setDirectorBrief}
              referenceFiles={referenceFiles}
              onAddReferenceFile={(file) => setReferenceFiles((prev) => [...prev, file])}
              onRemoveReferenceFile={(idx) => setReferenceFiles((prev) => prev.filter((_, i) => i !== idx))}
            />
          </div>

          {/* Parse & continue */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <Button
              variant="gold"
              onClick={handleStartParsing}
              disabled={!selectedFile || isUploading}
              style={{ gap: 8, minWidth: 180 }}
            >
              {isUploading ? (
                <>Uploading{uploadProgress !== null ? ` ${uploadProgress}%` : '…'}</>
              ) : (
                <><span style={{ fontSize: 13 }}>✦</span> Parse &amp; continue</>
              )}
            </Button>
            {!selectedFile && !isUploading && (
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                Attach a crew list to continue.
              </span>
            )}
            {uploadError && (
              <span style={{ fontSize: 13, color: 'var(--error)' }}>
                ⚠️ {uploadError}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
