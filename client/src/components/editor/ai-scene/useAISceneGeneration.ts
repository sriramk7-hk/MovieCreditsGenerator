'use client';

import { useState } from 'react';
import { useProjectStore } from '../../../store/projectStore';
import { api } from '../../../lib/api';
import type { AIHTMLConfig } from '@shared/types/project.types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000/api/v1';

interface TargetRef {
  kind: 'sequence' | 'overlay';
  id: string;
}

interface GenerateOptions {
  projectId: string;
  videoId: string;
  target: TargetRef;
  prompt: string;
}

interface RefineOptions {
  projectId: string;
  videoId: string;
  target: TargetRef;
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
  const { updateSequence, updateFreeElement, project } = useProjectStore();

  function applyHtmlConfig(target: TargetRef, htmlConfig: AIHTMLConfig) {
    if (target.kind === 'sequence') updateSequence(target.id, { htmlConfig });
    else updateFreeElement(target.id, { htmlConfig });
  }

  function findCurrentItem(videoId: string, target: TargetRef): { htmlConfig?: AIHTMLConfig } | undefined {
    const video = project?.videos?.find(v => (v._id || v.id) === videoId);
    if (!video) return undefined;
    if (target.kind === 'sequence') return video.sequences?.find((s: any) => s.id === target.id);
    return video.freeElements?.find((e: any) => e.id === target.id);
  }

  function buildTargetBody(target: TargetRef) {
    return target.kind === 'sequence' ? { sequenceId: target.id } : { overlayId: target.id };
  }

  async function generate({ projectId, videoId, target, prompt }: GenerateOptions): Promise<void> {
    setIsGenerating(true);
    setError(null);
    try {
      await flushVideo(project, videoId, projectId);

      const res = await fetch(`${API_BASE}/ai-scene/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ projectId, videoId, ...buildTargetBody(target), prompt }),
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
      applyHtmlConfig(target, htmlConfig);
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setIsGenerating(false);
    }
  }

  async function refine({ projectId, videoId, target, message }: RefineOptions): Promise<void> {
    setIsRefining(true);
    setRefineError(null);
    try {
      // Optimistic: add user message to local store immediately
      const currentItem = findCurrentItem(videoId, target);
      if (currentItem?.htmlConfig) {
        const optimisticHistory = [
          ...(currentItem.htmlConfig.chatHistory ?? []),
          { role: 'user' as const, text: message },
        ];
        applyHtmlConfig(target, { ...currentItem.htmlConfig, chatHistory: optimisticHistory });
      }

      await flushVideo(project, videoId, projectId);

      const res = await fetch(`${API_BASE}/ai-scene/refine`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ projectId, videoId, ...buildTargetBody(target), message }),
      });

      const data = await res.json();

      if (!res.ok) {
        // Roll back the optimistic user message on error
        if (currentItem?.htmlConfig) applyHtmlConfig(target, currentItem.htmlConfig);
        const msg = res.status === 429
          ? 'AI credits exhausted for this month. Upgrade your plan to generate more scenes.'
          : (data?.error?.message as string) ?? 'Refinement failed. Please try again.';
        setRefineError(msg);
        return;
      }

      const htmlConfig: AIHTMLConfig = data.htmlConfig;
      applyHtmlConfig(target, htmlConfig);
    } catch {
      setRefineError('Network error. Please check your connection and try again.');
    } finally {
      setIsRefining(false);
    }
  }

  return { isGenerating, error, generate, isRefining, refineError, refine };
}
