'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { sendGAEvent } from '@next/third-parties/google';
import { api } from '@/lib/api';
import { useSession } from '@/lib/auth-client';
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
import { WorkspaceSideNav } from '@/components/workspace/WorkspaceSideNav';
import { ProjectCard } from '@/components/projects/ProjectCard';
import { ParseProgress } from '@/components/projects/ParseProgress';
import { ReviewStep } from '@/components/projects/ReviewStep';

// ── Page state machine ──────────────────────────────────────────────────────

type PageState =
  | { mode: 'workspace' }
  | { mode: 'new-project' }
  | { mode: 'parsing'; jobId: string; fileName: string; progress: number; message: string }
  | { mode: 'review'; parseResult: ParseResult };

export default function ProjectsDashboard() {
  const router = useRouter();
  const { data: session } = useSession();
  const [projects, setProjects] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [state, setState] = useState<PageState>({ mode: 'workspace' });
  const [directorBrief, setDirectorBrief] = useState('');
  const [referenceFiles, setReferenceFiles] = useState<File[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fetchProjects = useCallback(async () => {
    try {
      const data = await api.projects.list();
      setProjects(data.projects);
    } catch (e) {
      console.error('Failed to fetch projects', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  // ── Upload + parse flow ─────────────────────────────────────────────────────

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

      // Fetch the parse result, then move to review step
      try {
        const result = await api.ingest.getParseResult(jobId);
        if (result.status === 'completed' && result.parseResult) {
          setState({ mode: 'review', parseResult: result.parseResult });
        } else {
          setState({ mode: 'new-project' });
          alert('Parsing completed but no result was returned.');
        }
      } catch {
        setState({ mode: 'new-project' });
        alert('Failed to fetch parse result. Please try again.');
      }
    });

    const offFailed = onJobFailed((data) => {
      if (data.jobId !== jobId) return;
      offProgress();
      offCompleted();
      offFailed();
      disconnectSocket();
      setState({ mode: 'new-project' });
      alert(`Parsing failed: ${data.error || 'Unknown error'}`);
    });
  }, []);

  const handleMockLoaded = useCallback((parseResult: ParseResult) => {
    setState({ mode: 'review', parseResult });
  }, []);

  const handleConfirm = useCallback(async (result: ParseResult, projectName: string) => {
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
    );
    sendGAEvent({ event: 'parse_confirmed', has_director_brief: directorBrief.trim().length > 0, credit_count: result.departments.reduce((sum, d) => sum + d.roles.length, 0) });
    await fetchProjects();
    router.push(`/editor/${data.projectId}/${data.videoId}`);
  }, [router, fetchProjects, directorBrief, referenceFiles]);

  const handleStartParsing = useCallback(async () => {
    if (!selectedFile) return;
    setUploadError(null);
    setIsUploading(true);
    setUploadProgress(0);
    sendGAEvent({ event: 'crew_file_upload_started', file_type: selectedFile.name.split('.').pop()?.toLowerCase() ?? 'unknown', file_size_kb: Math.round(selectedFile.size / 1024) });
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

  const handleCancel = useCallback(() => {
    setState({ mode: 'workspace' });
    setDirectorBrief('');
    setReferenceFiles([]);
    setSelectedFile(null);
    setUploadError(null);
    fetchProjects();
  }, [fetchProjects]);

  const handleNewProject = useCallback(() => {
    setDirectorBrief('');
    setReferenceFiles([]);
    setSelectedFile(null);
    setUploadError(null);
    setState({ mode: 'new-project' });
  }, []);

  // ── Review mode: full-screen overlay ───────────────────────────────────────

  if (state.mode === 'review') {
    return (
      <div style={{ display: 'flex', height: '100vh', background: 'var(--bg-canvas)', overflow: 'hidden' }}>
        <WorkspaceSideNav />
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <ReviewStep
            parseResult={state.parseResult}
            onConfirm={handleConfirm}
            onCancel={handleCancel}
          />
        </div>
      </div>
    );
  }

  // ── Workspace / new-project / parsing ──────────────────────────────────────

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--bg-canvas)', overflow: 'hidden' }}>
      <WorkspaceSideNav />

      <main style={{ flex: 1, overflowY: 'auto', padding: '40px 0' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 32px' }}>

          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 40 }}>
            <h1 style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)' }}>Workspace</h1>
            {state.mode === 'workspace' && (
              <Button variant="gold" onClick={handleNewProject}>
                + New Project
              </Button>
            )}
            {state.mode === 'new-project' && (
              <Button variant="secondary" onClick={handleCancel}>
                Cancel
              </Button>
            )}
          </div>

          {/* New project panel */}
          {(state.mode === 'new-project' || state.mode === 'parsing') && (
            <div style={{ marginBottom: 40 }}>
              {/* Step indicator */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, fontSize: 12, color: 'var(--text-muted)' }}>
                {[
                  { n: 1, label: 'Upload & brief', active: state.mode === 'new-project' },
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
          )}

          {/* Project grid */}
          {isLoading ? (
            <p style={{ color: 'var(--text-secondary)' }}>Loading projects...</p>
          ) : projects.length === 0 && state.mode === 'workspace' ? (
            <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--text-secondary)' }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>🎬</div>
              <p style={{ fontSize: 16, marginBottom: 8 }}>No projects yet.</p>
              <p style={{ fontSize: 13 }}>
                Click <strong style={{ color: 'var(--text-primary)' }}>+ New Project</strong> to get started.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 24 }}>
              {projects.map((project) => (
                <ProjectCard
                  key={project._id}
                  project={project}
                  onClick={() => router.push(`/projects/${project._id}`)}
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
