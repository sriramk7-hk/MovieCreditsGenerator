'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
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
    const data = await api.ingest.confirmIngest(result, projectName);
    await fetchProjects();
    router.push(`/editor/${data.projectId}/${data.videoId}`);
  }, [router, fetchProjects]);

  const handleCancel = useCallback(() => {
    setState({ mode: 'workspace' });
    fetchProjects();
  }, [fetchProjects]);

  const handleNewProject = useCallback(() => {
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
              <Button variant="secondary" onClick={() => setState({ mode: 'workspace' })}>
                Cancel
              </Button>
            )}
          </div>

          {/* New project panel */}
          {(state.mode === 'new-project' || state.mode === 'parsing') && (
            <div style={{
              background: 'var(--bg-card)',
              borderRadius: 'var(--r-xl)',
              border: '1px solid var(--border-subtle)',
              marginBottom: 40,
              overflow: 'hidden',
              boxShadow: 'var(--shadow-lg)',
            }}>
              {state.mode === 'parsing' ? (
                <ParseProgress
                  progress={state.progress}
                  message={state.message}
                  fileName={state.fileName}
                />
              ) : (
                <div style={{ padding: 40 }}>
                  <FileDropzone
                    onJobStarted={handleJobStarted}
                    onMockLoaded={handleMockLoaded}
                  />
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
