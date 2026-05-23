'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useSession } from '@/lib/auth-client';
import { connectSocket, disconnectSocket, joinJobRoom, onJobProgress, onJobCompleted, onJobFailed } from '@/lib/socket';
import { FileDropzone } from '@/components/upload/FileDropzone';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { WorkspaceSideNav } from '@/components/workspace/WorkspaceSideNav';
import { getPlanConfig } from '@shared/config/plans.config';

export default function ProjectsDashboard() {
  const router = useRouter();
  const { data: session } = useSession();
  const [projects, setProjects] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [quotaError, setQuotaError] = useState('');

  // Upload State
  const [isUploading, setIsUploading] = useState(false);
  const [parseJobId, setParseJobId] = useState<string | null>(null);
  const [parseStatus, setParseStatus] = useState<'idle' | 'parsing' | 'done'>('idle');
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');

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

  const handleJobStarted = useCallback((creditId: string, jobId: string, projectId: string, videoId: string) => {
    void creditId;
    setParseJobId(jobId);
    setParseStatus('parsing');
    setProgress(5);
    setProgressMessage('AI is parsing your crew list...');

    connectSocket();
    joinJobRoom(jobId);

    const offProgress = onJobProgress((data) => {
      setProgress(data.progress);
      if (data.message) setProgressMessage(data.message);
    });

    const offCompleted = onJobCompleted(() => {
      setProgress(100);
      setProgressMessage('Parsing complete! Setting up workspace...');
      offProgress();
      offCompleted();
      offFailed();

      setTimeout(() => {
        disconnectSocket();
        router.push(`/editor/${projectId}/${videoId}`);
      }, 800);
    });

    const offFailed = onJobFailed((data) => {
      setParseStatus('idle');
      alert(`Parsing failed: ${data.error || 'Unknown error'}`);
      offProgress();
      offCompleted();
      offFailed();
      disconnectSocket();
    });
  }, [router]);

  const handleMockLoaded = useCallback((projectId: string, videoId: string) => {
    router.push(`/editor/${projectId}/${videoId}`);
  }, [router]);

  function handleNewProject() {
    const plan = (session?.user as any)?.plan ?? 'free';
    const limit = getPlanConfig(plan).maxProjects;
    if (projects.length >= limit) {
      setQuotaError(
        `You've reached the ${limit}-project limit on your ${plan === 'free' ? 'Free' : plan === 'basic' ? 'Basic' : 'Pro'} plan. Upgrade to Pro for unlimited projects.`,
      );
      return;
    }
    setQuotaError('');
    setIsUploading(true);
  }

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--bg-canvas)', overflow: 'hidden' }}>
      {/* Side Nav */}
      <WorkspaceSideNav />

      {/* Main content */}
      <main style={{ flex: 1, overflowY: 'auto', padding: '40px 0' }}>
        <div style={{ maxWidth: 1000, margin: '0 auto', padding: '0 32px' }}>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: quotaError ? 16 : 40 }}>
            <h1 style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)' }}>Workspace</h1>
            <Button
              onClick={() => {
                if (isUploading) { setIsUploading(false); setQuotaError(''); }
                else handleNewProject();
              }}
              variant="gold"
            >
              {isUploading ? 'Cancel' : 'New Project'}
            </Button>
          </div>

          {quotaError && (
            <div style={{
              marginBottom: 24,
              padding: '12px 16px',
              borderRadius: 'var(--r-md)',
              background: 'var(--error-bg)',
              border: '1px solid var(--error)',
              color: 'var(--error)',
              fontSize: 13,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
            }}>
              <span>{quotaError}</span>
              <button
                onClick={() => setQuotaError('')}
                style={{ background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer', fontSize: 16, lineHeight: 1 }}
              >
                ×
              </button>
            </div>
          )}

          {isUploading && (
            <div style={{
              background: 'var(--bg-card)',
              borderRadius: 'var(--r-xl)',
              border: '1px solid var(--border-subtle)',
              padding: 40,
              marginBottom: 40,
              boxShadow: 'var(--shadow-lg)'
            }}>
              {parseStatus === 'parsing' ? (
                <div style={{ textAlign: 'center', padding: '40px 0' }}>
                  <div style={{ fontSize: 48, marginBottom: 20 }}>🧠</div>
                  <p style={{ fontFamily: 'Cinzel, serif', fontSize: 20, color: 'var(--text-primary)', marginBottom: 12 }}>
                    {progressMessage} <span style={{ color: 'var(--gold-30)', fontSize: 16 }}>({progress}%)</span>
                  </p>
                  <div style={{ maxWidth: 400, margin: '0 auto' }}>
                    <Progress value={progress} className="[&_[data-slot=progress-track]]:bg-[var(--bg-elevated)] [&_[data-slot=progress-indicator]]:bg-gradient-to-r [&_[data-slot=progress-indicator]]:from-gold-40 [&_[data-slot=progress-indicator]]:to-gold-20" />
                  </div>
                </div>
              ) : (
                <FileDropzone onJobStarted={handleJobStarted} onMockLoaded={handleMockLoaded} />
              )}
            </div>
          )}

          {isLoading ? (
            <p style={{ color: 'var(--text-secondary)' }}>Loading projects...</p>
          ) : projects.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-secondary)' }}>
              <p>No projects yet. Click <strong style={{ color: 'var(--text-primary)' }}>New Project</strong> to get started.</p>
            </div>
          ) : !isUploading ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 24 }}>
              {projects.map((project) => (
                <div key={project._id} style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--r-lg)',
                  padding: 24,
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                    <h3 style={{ fontSize: 18, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {project.projectName}
                    </h3>
                    <Badge variant="outline">{project.creditId?.totalEntries || 0} names</Badge>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>Deliverables:</p>
                    {project.videos.map((video: any) => (
                      <Button
                        key={video._id}
                        variant="outline"
                        onClick={() => router.push(`/editor/${project._id}/${video._id}`)}
                        style={{ justifyContent: 'space-between', width: '100%' }}
                      >
                        <span>🎬 {video.videoName}</span>
                        <span style={{ color: 'var(--text-secondary)' }}>Edit ➔</span>
                      </Button>
                    ))}

                    <Button variant="ghost" style={{ width: '100%', borderStyle: 'dashed', borderWidth: 1, borderColor: 'var(--border-subtle)' }}>
                      + Add Video Deliverable
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : <></>}
        </div>
      </main>
    </div>
  );
}
