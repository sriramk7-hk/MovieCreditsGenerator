'use client';

import { useState } from 'react';
import { useProjectStore } from '../../../store/projectStore';
import { api } from '../../../lib/api';
import type { AIHTMLConfig } from '@shared/types/project.types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000/api/v1';

interface GenerateOptions {
  projectId: string;
  videoId: string;
  sequenceId: string;
  prompt: string;
}

interface RefineOptions {
  projectId: string;
  videoId: string;
  sequenceId: string;
  message: string;
}

interface UseAISceneGenerationResult {
  isGenerating: boolean;
  error: string | null;
  generate: (opts: GenerateOptions) => Promise<void>;
  isRefining: boolean;
  refineError: string | null;
  refine: (opts: RefineOptions) => Promise<void>;
}

async function flushVideo(
  project: ReturnType<typeof useProjectStore.getState>['project'],
  videoId: string,
  projectId: string,
) {
  const activeVideo = project?.videos?.find(v => (v._id || v.id) === videoId);
  if (!activeVideo) return;
  await api.projects.updateVideo(projectId, videoId, {
    baseTemplateId: activeVideo.baseTemplateId,
    templateModifications: activeVideo.templateModifications,
    departmentOverrides: activeVideo.departmentOverrides,
    roleOverrides: activeVideo.roleOverrides,
    entryOverrides: activeVideo.entryOverrides,
    freeElements: activeVideo.freeElements,
    sequences: activeVideo.sequences,
    layerOrder: activeVideo.layerOrder,
  });
}

export function useAISceneGeneration(): UseAISceneGenerationResult {
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRefining, setIsRefining] = useState(false);
  const [refineError, setRefineError] = useState<string | null>(null);
  const { updateSequence, project } = useProjectStore();

  async function generate({ projectId, videoId, sequenceId, prompt }: GenerateOptions): Promise<void> {
    setIsGenerating(true);
    setError(null);
    try {
      await flushVideo(project, videoId, projectId);

      const res = await fetch(`${API_BASE}/ai-scene/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ projectId, videoId, sequenceId, prompt }),
      });

      const data = await res.json();

      if (!res.ok) {
        const msg = res.status === 429
          ? 'AI credits exhausted for this month. Upgrade your plan to generate more scenes.'
          : (data?.error?.message as string) ?? 'Generation failed. Please try again.';
        setError(msg);
        return;
      }

      const htmlConfig: AIHTMLConfig = { ...data.htmlConfig, chatHistory: [] };
      updateSequence(sequenceId, { htmlConfig });
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setIsGenerating(false);
    }
  }

  async function refine({ projectId, videoId, sequenceId, message }: RefineOptions): Promise<void> {
    setIsRefining(true);
    setRefineError(null);
    try {
      // Optimistic: add user message to local store immediately
      const currentSeq = project?.videos
        ?.find(v => (v._id || v.id) === videoId)
        ?.sequences?.find((s: any) => s.id === sequenceId);
      if (currentSeq?.htmlConfig) {
        const optimisticHistory = [
          ...(currentSeq.htmlConfig.chatHistory ?? []),
          { role: 'user' as const, text: message },
        ];
        updateSequence(sequenceId, {
          htmlConfig: { ...currentSeq.htmlConfig, chatHistory: optimisticHistory },
        });
      }

      await flushVideo(project, videoId, projectId);

      const res = await fetch(`${API_BASE}/ai-scene/refine`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ projectId, videoId, sequenceId, message }),
      });

      const data = await res.json();

      if (!res.ok) {
        // Roll back the optimistic user message on error
        if (currentSeq?.htmlConfig) {
          updateSequence(sequenceId, { htmlConfig: currentSeq.htmlConfig });
        }
        const msg = res.status === 429
          ? 'AI credits exhausted for this month. Upgrade your plan to generate more scenes.'
          : (data?.error?.message as string) ?? 'Refinement failed. Please try again.';
        setRefineError(msg);
        return;
      }

      const htmlConfig: AIHTMLConfig = data.htmlConfig;
      updateSequence(sequenceId, { htmlConfig });
    } catch {
      setRefineError('Network error. Please check your connection and try again.');
    } finally {
      setIsRefining(false);
    }
  }

  return { isGenerating, error, generate, isRefining, refineError, refine };
}
