'use client';

import { useMemo } from 'react';
import type { TemplateObject } from '../types/template.types';
import { useProjectStore } from '../store/projectStore';
import { mergeTemplate } from '@shared/utils/mergeTemplate';

/**
 * React hook — wraps the shared pure mergeTemplate in useMemo.
 * Recomputes only when the base template or active video's modifications change.
 */
export function useMergedTemplate(baseTemplate: TemplateObject | null): TemplateObject | null {
  const { project, activeVideoId } = useProjectStore();
  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);
  const mods = activeVideo?.templateModifications || {};

  return useMemo(() => {
    if (!baseTemplate) return null;
    return mergeTemplate(baseTemplate, mods);
  }, [mods, baseTemplate]);
}
