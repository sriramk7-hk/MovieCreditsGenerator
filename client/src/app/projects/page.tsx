'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { connectSocket, disconnectSocket, joinJobRoom, onJobProgress, onJobCompleted, onJobFailed } from '@/lib/socket';
import { FileDropzone } from '@/components/upload/FileDropzone';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';

export default function ProjectsDashboard() {
  const router = useRouter();
  const [projects, setProjects] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Upload State
  const [isUploading, setIsUploading] = useState(false);
  const [parseJobId, setParseJobId] = useState<string | null>(null);
  const [parseStatus, setParseStatus] = useState<'idle' | 'parsing' | 'done'>('idle');
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');

  const fetchProjects = useCallback(async () => {
    try {
      const data = await api.projects.list();
      console.log("PROJECTS", data);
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

  const handleJobStarted = useCallback((creditId: string, jobId: string) => {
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

    const offCompleted = onJobCompleted(async () => {
      setProgress(100);
      setProgressMessage('Parsing complete! Setting up workspace...');
      offProgress();
      offCompleted();
      offFailed();

      try {
        // Create project automatically for the parsed list
        const res = await api.projects.create({
          projectName: 'New Project', // Can be refined later
          creditId
        });

        const project = (res as any).data;
        const video = project?.videos?.[0];

        setTimeout(() => {
          disconnectSocket();
          router.push(`/editor/${project._id}/${video._id}`);
        }, 800);
      } catch (err) {
        console.error('Failed to create project', err);
        setParseStatus('idle');
      }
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

  const handleMockLoaded = useCallback(async (creditId: string) => {
    try {
      const res = await api.projects.create({
        projectName: 'Mock Project',
        creditId
      });
      const project = (res as any).data;
      const video = project.videos[0];
      router.push(`/editor/${project._id}/${video._id}`);
    } catch (err) {
      console.error('Failed to create mock project', err);
    }
  }, [router]);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-canvas)', padding: '40px 0' }}>
      <div style={{ maxWidth: 1000, margin: '0 auto', padding: '0 24px' }}>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 40 }}>
          <h1 style={{ fontSize: 32, fontWeight: 700, color: 'var(--text-primary)' }}>Workspace</h1>
          <Button onClick={() => setIsUploading(!isUploading)} variant="gold">
            {isUploading ? 'Cancel' : 'New Project'}
          </Button>
        </div>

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
            <p>No projects found. Create one to get started.</p>
          </div>
        ) : (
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

                  {/* Plus button to add more deliverables can go here */}
                  <Button variant="ghost" style={{ width: '100%', borderStyle: 'dashed', borderWidth: 1, borderColor: 'var(--border-subtle)' }}>
                    + Add Video Deliverable
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
