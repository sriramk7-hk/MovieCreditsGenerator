import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { subscribeWithSelector } from 'zustand/middleware';
import type { CardTextElement, FreeElement, ProjectSchema, VideoDeliverable, ElementOverride, VideoSequence, ManifestItem } from '@shared/types/project.types';
import type { TemplateObject } from '@shared/types/template.types';
import { api } from '@/lib/api';

interface ProjectState {
  project: ProjectSchema | null;
  activeVideoId: string | null;
  isLoading: boolean;
  isDirty: boolean;
  selectedFreeElementId: string | null;
  selectedSequenceId: string | null;
  selectedCardElementId: string | null;

  // Actions
  setProject: (project: ProjectSchema) => void;
  setActiveVideoId: (id: string) => void;
  setLoading: (loading: boolean) => void;
  markClean: () => void;
  setSelectedFreeElement: (id: string | null) => void;
  setSelectedSequenceId: (id: string | null) => void;
  setSelectedCardElementId: (id: string | null) => void;

  // Video Modifications
  updateTemplateModifications: (mods: Partial<TemplateObject>) => void;
  setBaseTemplate: (templateId: string) => void;
  setElementOverride: (type: 'department' | 'role' | 'entry', targetId: string, overrides: Partial<ElementOverride['overrides']>) => void;
  clearElementOverride: (type: 'department' | 'role' | 'entry', targetId: string) => void;
  addFreeElement: (el: FreeElement) => void;
  updateFreeElement: (id: string, patch: Partial<FreeElement>) => void;
  removeFreeElement: (id: string) => void;
  setLayerOrder: (order: string[]) => void;

  // Sequence Management
  addSequence: (seq: VideoSequence, position?: 'front' | 'back') => void;
  updateSequence: (id: string, patch: Partial<VideoSequence>) => void;
  removeSequence: (id: string) => void;
  reorderSequences: (orderedIds: string[]) => void;
  toggleSelectiveScroll: (seqId: string) => void;
  updateSequenceManifest: (seqId: string, manifest: ManifestItem[] | undefined) => void;

  // Card Element Management
  addCardTextElement: (seqId: string, el: CardTextElement) => void;
  updateCardTextElement: (seqId: string, elId: string, patch: Partial<CardTextElement>) => void;
  removeCardTextElement: (seqId: string, elId: string) => void;
  addCardFreeElement: (seqId: string, el: FreeElement) => void;
  updateCardFreeElement: (seqId: string, elId: string, patch: Partial<FreeElement>) => void;
  removeCardFreeElement: (seqId: string, elId: string) => void;

  // Cross-segment element moves
  moveVideoFreeElementToCard: (elId: string, targetSeqId: string) => void;
  moveCardElementToVideo: (
    srcSeqId: string, elId: string, isText: boolean,
    element: CardTextElement | FreeElement,
    cardStartTime: number, cardDuration: number
  ) => void;
}

export const useProjectStore = create<ProjectState>()(
  subscribeWithSelector(
    immer((set, get) => ({
      project: null,
      activeVideoId: null,
      isLoading: false,
      isDirty: false,
      selectedFreeElementId: null,
      selectedSequenceId: null,
      selectedCardElementId: null,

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

      setSelectedFreeElement: (id) =>
        set((state) => {
          state.selectedFreeElementId = id;
        }),

      setSelectedSequenceId: (id) =>
        set((state) => {
          state.selectedSequenceId = id;
        }),

      setSelectedCardElementId: (id) =>
        set((state) => {
          state.selectedCardElementId = id;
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

      addFreeElement: (el) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video) return;
          if (!video.freeElements) video.freeElements = [];
          video.freeElements.push(el as any);
          // Maintain layerOrder — new elements default to below sequences
          if (!video.layerOrder) {
            video.layerOrder = ['sequences', ...video.freeElements.map((e: any) => e.id)];
          } else if (!video.layerOrder.includes(el.id)) {
            video.layerOrder.push(el.id);
          }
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
          if (video.layerOrder) video.layerOrder = video.layerOrder.filter(entry => entry !== id);
          state.isDirty = true;
        }),

      setLayerOrder: (order) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video) return;
          video.layerOrder = order;
          state.isDirty = true;
        }),

      addSequence: (seq, position = 'back') =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video) return;
          if (!video.sequences) video.sequences = [];
          if (position === 'front') {
            video.sequences.unshift(seq as any);
          } else {
            video.sequences.push(seq as any);
          }
          state.isDirty = true;
        }),

      updateSequence: (id, patch) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video?.sequences) return;
          const seq = video.sequences.find(s => s.id === id);
          if (seq) {
            Object.assign(seq, patch);
            state.isDirty = true;
          }
        }),

      removeSequence: (id) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video?.sequences) return;
          video.sequences = video.sequences.filter(s => s.id !== id) as any;
          state.isDirty = true;
        }),

      reorderSequences: (orderedIds) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video?.sequences) return;
          const map = new Map(video.sequences.map(s => [s.id, s]));
          video.sequences = orderedIds.map(id => map.get(id)).filter(Boolean) as any;
          state.isDirty = true;
        }),

      toggleSelectiveScroll: (seqId) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          const seq = video?.sequences?.find(s => s.id === seqId);
          if (seq) { seq.isSelectiveScroll = !seq.isSelectiveScroll; state.isDirty = true; }
        }),

      updateSequenceManifest: (seqId, manifest) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          const seq = video?.sequences?.find(s => s.id === seqId);
          if (seq) { seq.renderManifest = manifest as any; state.isDirty = true; }
        }),

      addCardTextElement: (seqId, el) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          const seq = video?.sequences?.find(s => s.id === seqId);
          if (!seq) return;
          if (!seq.sequenceOverrides) seq.sequenceOverrides = {};
          if (!seq.sequenceOverrides.textElements) seq.sequenceOverrides.textElements = [];
          seq.sequenceOverrides.textElements.push(el as any);
          state.isDirty = true;
        }),

      updateCardTextElement: (seqId, elId, patch) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          const seq = video?.sequences?.find(s => s.id === seqId);
          const el = seq?.sequenceOverrides?.textElements?.find((e: any) => e.id === elId);
          if (el) { Object.assign(el, patch); state.isDirty = true; }
        }),

      removeCardTextElement: (seqId, elId) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          const seq = video?.sequences?.find(s => s.id === seqId);
          if (!seq?.sequenceOverrides?.textElements) return;
          seq.sequenceOverrides.textElements = seq.sequenceOverrides.textElements.filter((e: any) => e.id !== elId);
          state.isDirty = true;
        }),

      addCardFreeElement: (seqId, el) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          const seq = video?.sequences?.find(s => s.id === seqId);
          if (!seq) return;
          if (!seq.sequenceOverrides) seq.sequenceOverrides = {};
          if (!seq.sequenceOverrides.freeElements) seq.sequenceOverrides.freeElements = [];
          seq.sequenceOverrides.freeElements.push(el as any);
          state.isDirty = true;
        }),

      updateCardFreeElement: (seqId, elId, patch) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          const seq = video?.sequences?.find(s => s.id === seqId);
          const el = seq?.sequenceOverrides?.freeElements?.find((e: any) => e.id === elId);
          if (el) { Object.assign(el, patch); state.isDirty = true; }
        }),

      removeCardFreeElement: (seqId, elId) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          const seq = video?.sequences?.find(s => s.id === seqId);
          if (!seq?.sequenceOverrides?.freeElements) return;
          seq.sequenceOverrides.freeElements = seq.sequenceOverrides.freeElements.filter((e: any) => e.id !== elId);
          state.isDirty = true;
        }),

      moveVideoFreeElementToCard: (elId, targetSeqId) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video) return;
          const el = video.freeElements?.find((e: any) => e.id === elId);
          if (!el) return;
          const seq = video.sequences?.find(s => s.id === targetSeqId);
          if (!seq) return;
          // Remove from video level
          video.freeElements = video.freeElements!.filter((e: any) => e.id !== elId) as any;
          if (video.layerOrder) video.layerOrder = video.layerOrder.filter(entry => entry !== elId);
          // Strip timeline-only fields, add to card
          const { startTime: _st, durationInSeconds: _dur, ...cardEl } = el as any;
          if (!seq.sequenceOverrides) seq.sequenceOverrides = {};
          if (!seq.sequenceOverrides.freeElements) seq.sequenceOverrides.freeElements = [];
          seq.sequenceOverrides.freeElements.push(cardEl);
          state.isDirty = true;
        }),

      moveCardElementToVideo: (srcSeqId, elId, isText, element, cardStartTime, cardDuration) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video) return;
          const seq = video.sequences?.find(s => s.id === srcSeqId);
          if (!seq) return;

          let newFreeEl: FreeElement;

          if (isText) {
            // Remove from card text elements
            if (seq.sequenceOverrides?.textElements) {
              seq.sequenceOverrides.textElements = seq.sequenceOverrides.textElements.filter((e: any) => e.id !== elId);
            }
            // Convert CardTextElement → FreeElement
            const te = element as CardTextElement;
            const { color, fontSize, fontWeight, fontFamily, fontStyle,
                    textDecoration, textDecorationStyle, textDecorationColor,
                    textDecorationThickness, underlineOffset, letterSpacing,
                    textTransform, textAlign, isHighlighted,
                    textShadowOffsetX, textShadowOffsetY, textShadowBlur, textShadowColor } = te as any;
            newFreeEl = {
              id: te.id, type: 'text', text: te.text,
              x: te.x, y: te.y, width: te.width,
              fontConfig: {
                color, fontSize, fontWeight, fontFamily, fontStyle,
                textDecoration, textDecorationStyle, textDecorationColor,
                textDecorationThickness, underlineOffset, letterSpacing,
                textTransform, textAlign, isHighlighted,
                textShadowOffsetX, textShadowOffsetY, textShadowBlur, textShadowColor,
              },
              fixed: false,
              startTime: cardStartTime,
              durationInSeconds: cardDuration,
            };
          } else {
            // Remove from card free elements
            if (seq.sequenceOverrides?.freeElements) {
              seq.sequenceOverrides.freeElements = seq.sequenceOverrides.freeElements.filter((e: any) => e.id !== elId);
            }
            // Clone with timing derived from card position
            newFreeEl = { ...(element as FreeElement), startTime: cardStartTime, durationInSeconds: cardDuration };
          }

          if (!video.freeElements) video.freeElements = [];
          video.freeElements.push(newFreeEl as any);
          // Add to layerOrder below sequences
          if (!video.layerOrder) {
            video.layerOrder = ['sequences', ...video.freeElements.map((e: any) => e.id)];
          } else if (!video.layerOrder.includes(newFreeEl.id)) {
            video.layerOrder.push(newFreeEl.id);
          }
          state.isDirty = true;
        }),
    }))
  )
);
