'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import type { JobProgressPayload } from '../types/job.types';
import { connectSocket, joinJobRoom, onJobProgress, onJobCompleted, onJobFailed } from '../lib/socket';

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

  const unsubscribers = useRef<Array<() => void>>([]);

  useEffect(() => {
    if (!jobId) return;

    connectSocket();
    joinJobRoom(jobId);

    const offProgress = onJobProgress((payload: JobProgressPayload) => {
      if (payload.jobId !== jobId) return;
      setState({ progress: payload.progress, status: 'active', message: payload.message });
    });

    const offCompleted = onJobCompleted((payload: JobProgressPayload) => {
      if (payload.jobId !== jobId) return;
      setState({
        progress: 100,
        status: 'completed',
        message: 'Render complete!',
        outputUrl: payload.outputUrl,
      });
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
