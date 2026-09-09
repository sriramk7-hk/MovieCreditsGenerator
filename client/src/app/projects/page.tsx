'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { WorkspaceSideNav } from '@/components/workspace/WorkspaceSideNav';
import { ProjectCard } from '@/components/projects/ProjectCard';
import { NewProjectIngestFlow } from '@/components/workspace/NewProjectIngestFlow';
import { UpgradeConfirmationBanner } from '@/components/workspace/UpgradeConfirmationBanner';

// Two page modes: the workspace grid, or the ingest flow. The ingest flow's
// own upload/parse/review sub-states live inside `<NewProjectIngestFlow>`.
type PageMode = 'workspace' | 'ingest';

export default function ProjectsDashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const showUpgradeConfirm = searchParams.get('upgraded') === 'true';
  const [projects, setProjects] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [mode, setMode] = useState<PageMode>('workspace');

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

  const handleCancel = useCallback(() => {
    setMode('workspace');
    fetchProjects();
  }, [fetchProjects]);

  const handleCreated = useCallback(
    (projectId: string, videoId: string) => {
      router.push(`/editor/${projectId}/${videoId}`);
    },
    [router],
  );

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--bg-canvas)', overflow: 'hidden' }}>
      <WorkspaceSideNav />

      <main style={{ flex: 1, overflowY: 'auto', padding: '40px 0' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 32px' }}>

          {showUpgradeConfirm && (
            <UpgradeConfirmationBanner
              onDone={() => router.replace('/projects')}
            />
          )}

          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 40 }}>
            <h1 style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)' }}>Workspace</h1>
            {mode === 'workspace' ? (
              <Button variant="gold" onClick={() => setMode('ingest')}>
                + New Project
              </Button>
            ) : (
              <Button variant="secondary" onClick={handleCancel}>
                Cancel
              </Button>
            )}
          </div>

          {/* Ingest flow */}
          {mode === 'ingest' && (
            <NewProjectIngestFlow
              onCancel={handleCancel}
              onCreated={handleCreated}
            />
          )}

          {/* Project grid */}
          {isLoading ? (
            <p style={{ color: 'var(--text-secondary)' }}>Loading projects...</p>
          ) : projects.length === 0 && mode === 'workspace' ? (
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
