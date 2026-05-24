'use client';

import { useEffect, useState } from 'react';
import type { JobProgressPayload } from '../types/job.types';
import { connectSocket, joinJobRoom, onJobProgress, onJobCompleted, onJobFailed } from '../lib/socket';
import { api } from '../lib/api';

interface RenderJobState {
  progress: number;
  status: 'idle' | 'waiting' | 'active' | 'completed' | 'failed';
  message: string;
  outputUrl?: string;
  error?: string;
}

export function useRenderJob(jobId: string | null): RenderJobState {
  const [state, setState] = useState<RenderJobState>({
    progress: 0,
    status: 'idle',
    message: '',
  });

  useEffect(() => {
    if (!jobId) return;

    // 1. Immediately fetch the current progress so the UI isn't blank
    //    while waiting for the next socket event.
    api.render.getProgress(jobId)
      .then((data) => {
        if (data.status === 'completed') {
          setState({ progress: 100, status: 'completed', message: 'Render complete!', outputUrl: data.outputUrl });
        } else if (data.status === 'failed') {
          setState({ progress: 0, status: 'failed', message: 'Render failed', error: data.message });
        } else if (data.status === 'active' && data.progress > 0) {
          setState({ progress: data.progress, status: 'active', message: data.message });
        }
      })
      .catch(() => { /* best-effort — socket will catch up */ });

    // 2. Subscribe to live updates via Socket.io
    connectSocket();
    joinJobRoom(jobId);

    const offProgress = onJobProgress((payload: JobProgressPayload) => {
      if (payload.jobId !== jobId) return;
      setState((prev) => {
        // Never regress progress
        if (payload.progress < prev.progress && prev.status === 'active') return prev;
        return { progress: payload.progress, status: 'active', message: payload.message };
      });
    });

    const offCompleted = onJobCompleted((payload: JobProgressPayload) => {
      if (payload.jobId !== jobId) return;
      setState({ progress: 100, status: 'completed', message: 'Render complete!', outputUrl: payload.outputUrl });
    });

    const offFailed = onJobFailed((payload: JobProgressPayload) => {
      if (payload.jobId !== jobId) return;
      setState({ progress: 0, status: 'failed', message: 'Render failed', error: payload.error });
    });

    return () => {
      offProgress();
      offCompleted();
      offFailed();
    };
  }, [jobId]);

  return state;
}
