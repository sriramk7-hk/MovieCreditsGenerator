import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { subscribeWithSelector } from 'zustand/middleware';
import type { AnimationAsset, FreeElement, ProjectSchema, VideoDeliverable, ElementOverride } from '@shared/types/project.types';
import type { TemplateObject } from '@shared/types/template.types';
import { api } from '@/lib/api';

interface ProjectState {
  project: ProjectSchema | null;
  activeVideoId: string | null;
  isLoading: boolean;
  isDirty: boolean;

  // Actions
  setProject: (project: ProjectSchema) => void;
  setActiveVideoId: (id: string) => void;
  setLoading: (loading: boolean) => void;
  markClean: () => void;
  
  // Video Modifications
  updateTemplateModifications: (mods: Partial<TemplateObject>) => void;
  setBaseTemplate: (templateId: string) => void;
  setElementOverride: (type: 'department' | 'role' | 'entry', targetId: string, overrides: Partial<ElementOverride['overrides']>) => void;
  clearElementOverride: (type: 'department' | 'role' | 'entry', targetId: string) => void;
  setAnimationAsset: (type: 'department' | 'role' | 'entry', targetId: string, patch: Partial<AnimationAsset>) => void;
  clearAnimationAsset: (type: 'department' | 'role' | 'entry', targetId: string) => void;
  addFreeElement: (el: FreeElement) => void;
  updateFreeElement: (id: string, patch: Partial<FreeElement>) => void;
  removeFreeElement: (id: string) => void;
}

export const useProjectStore = create<ProjectState>()(
  subscribeWithSelector(
    immer((set, get) => ({
      project: null,
      activeVideoId: null,
      isLoading: false,
      isDirty: false,

      setProject: (project) =>
        set((state) => {
          state.project = project;
          if (project.videos.length > 0 && !state.activeVideoId) {
            state.activeVideoId = project.videos[0]._id || project.videos[0].id || null;
          }
          state.isDirty = false;
        }),

      setActiveVideoId: (id) =>
        set((state) => {
          state.activeVideoId = id;
        }),

      setLoading: (loading) =>
        set((state) => {
          state.isLoading = loading;
        }),

      markClean: () =>
        set((state) => {
          state.isDirty = false;
        }),

      updateTemplateModifications: (mods) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (video) {
            video.templateModifications = {
              ...(video.templateModifications ?? {}),
              ...mods,
            };
            state.isDirty = true;
          }
        }),

      setBaseTemplate: (templateId) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (video) {
            video.baseTemplateId = templateId;
            video.templateModifications = {}; // Reset mods when changing base template
            state.isDirty = true;
          }
        }),

      setElementOverride: (type, targetId, overrides) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video) return;

          const arrayName = `${type}Overrides` as keyof VideoDeliverable;
          let overridesArray = video[arrayName] as ElementOverride[];
          if (!overridesArray) {
            overridesArray = [];
            (video as any)[arrayName] = overridesArray;
          }

          const existing = overridesArray.find(o => o.targetId === targetId);
          if (existing) {
            existing.overrides = { ...existing.overrides, ...overrides };
          } else {
            overridesArray.push({ targetId, overrides: overrides as any });
          }
          state.isDirty = true;
        }),

      clearElementOverride: (type, targetId) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video) return;

          const arrayName = `${type}Overrides` as keyof VideoDeliverable;
          const overridesArray = video[arrayName] as ElementOverride[];
          if (overridesArray) {
            (video as any)[arrayName] = overridesArray.filter(o => o.targetId !== targetId);
            state.isDirty = true;
          }
        }),

      setAnimationAsset: (type, targetId, patch) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video) return;

          const arrayName = `${type}Overrides` as keyof VideoDeliverable;
          let overridesArray = video[arrayName] as ElementOverride[];
          if (!overridesArray) {
            overridesArray = [];
            (video as any)[arrayName] = overridesArray;
          }

          const existing = overridesArray.find(o => o.targetId === targetId);
          if (existing) {
            existing.animationAsset = { ...(existing.animationAsset ?? { assetUrl: '', animationType: 'rotate', speed: 45, iteration: 'infinite', position: 'left', x: 0, y: 0 }), ...patch };
          } else {
            overridesArray.push({ targetId, overrides: {}, animationAsset: { assetUrl: '', animationType: 'rotate', speed: 45, iteration: 'infinite', position: 'left', x: 0, y: 0, ...patch } });
          }
          state.isDirty = true;
        }),

      clearAnimationAsset: (type, targetId) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video) return;

          const arrayName = `${type}Overrides` as keyof VideoDeliverable;
          const overridesArray = video[arrayName] as ElementOverride[];
          if (overridesArray) {
            const entry = overridesArray.find(o => o.targetId === targetId);
            if (entry) {
              delete (entry as any).animationAsset;
              state.isDirty = true;
            }
          }
        }),

      addFreeElement: (el) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video) return;
          if (!video.freeElements) video.freeElements = [];
          video.freeElements.push(el as any);
          state.isDirty = true;
        }),

      updateFreeElement: (id, patch) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video?.freeElements) return;
          const el = video.freeElements.find(e => e.id === id);
          if (el) {
            Object.assign(el, patch);
            state.isDirty = true;
          }
        }),

      removeFreeElement: (id) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video?.freeElements) return;
          video.freeElements = video.freeElements.filter(e => e.id !== id) as any;
          state.isDirty = true;
        }),
    }))
  )
);
