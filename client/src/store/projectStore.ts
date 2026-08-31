import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { subscribeWithSelector } from 'zustand/middleware';
import type { CardTextElement, FreeElement, ProjectSchema, VideoDeliverable, ElementOverride, VideoSequence, ManifestItem } from '@shared/types/project.types';
import type { TemplateObject } from '@shared/types/template.types';
import { normalizeVideoTimeline } from '@shared/utils/timelineNormalize';
import { mergeTemplate } from '@shared/utils/mergeTemplate';
import { LAYOUT_PRESETS } from '@shared/layout-presets/registry';
import type { LayoutPresetId } from '@shared/layout-presets/types';
import { useCreditsStore } from './creditsStore';
import { useTemplateStore } from './templateStore';
import { api } from '@/lib/api';

// ── Undo / Redo history (module-level, cleared on video switch) ───────────────
const _undo: string[] = [];
const _redo: string[] = [];
const HISTORY_LIMIT = 30;

function snap(video: any): void {
  if (!video) return;
  try {
    _undo.push(JSON.stringify(video));
    if (_undo.length > HISTORY_LIMIT) _undo.shift();
    _redo.length = 0;
  } catch { /* ignore serialization errors */ }
}

// ── layerOrder helpers (nested rows: string[][]) ──────────────────────────────

function layerOrderHasId(rows: string[][] | undefined | null, id: string): boolean {
  if (!rows) return false;
  for (const row of rows) if (row.includes(id)) return true;
  return false;
}

function stripIdFromRows(rows: string[][]): string[][] {
  const next: string[][] = [];
  for (const row of rows) {
    const filtered = row.filter(Boolean);
    if (filtered.length) next.push(filtered);
  }
  return next;
}

function removeIdFromRows(rows: string[][], id: string): string[][] {
  const next: string[][] = [];
  for (const row of rows) {
    const filtered = row.filter(x => x !== id);
    if (filtered.length) next.push(filtered);
  }
  return next;
}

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

  // Undo / Redo
  undo: () => void;
  redo: () => void;

  // Video Modifications
  updateTemplateModifications: (mods: Partial<TemplateObject>) => void;
  setBaseTemplate: (templateId: string) => void;
  applyBuiltInToActiveVideo: (payload: {
    sequences?: VideoSequence[];
    freeElements?: FreeElement[];
    layerOrder?: string[][];
    templateModifications?: Partial<TemplateObject>;
    baseTemplateId?: string;
    // When provided (smart apply from server), these replace the video's overrides.
    // When omitted (dumb client-side clone fallback), overrides are wiped.
    departmentOverrides?: ElementOverride[];
    roleOverrides?: ElementOverride[];
    entryOverrides?: ElementOverride[];
  }) => void;
  applyLayoutPresetToActiveVideo: (presetId: LayoutPresetId) => void;
  setElementOverride: (type: 'department' | 'role' | 'entry', targetId: string, overrides: Partial<ElementOverride['overrides']>) => void;
  clearElementOverride: (type: 'department' | 'role' | 'entry', targetId: string) => void;
  // `placement`:
  //   'top'    (default) — new element goes to layerOrder[0] (top of stack, above everything)
  //   'bottom' — new element goes to layerOrder[end] (bottom of stack, behind everything).
  //             Used for backdrop layers so they sit under sequences by default.
  addFreeElement: (el: FreeElement, placement?: 'top' | 'bottom') => void;
  updateFreeElement: (id: string, patch: Partial<FreeElement>) => void;
  removeFreeElement: (id: string) => void;
  duplicateFreeElement: (id: string) => void;
  setLayerOrder: (rows: string[][]) => void;

  // Sequence Management
  addSequence: (seq: VideoSequence, position?: 'front' | 'back') => void;
  updateSequence: (id: string, patch: Partial<VideoSequence>) => void;
  removeSequence: (id: string) => void;
  duplicateSequence: (id: string) => void;
  reorderSequences: (orderedIds: string[]) => void;
  setSequenceStartTime: (id: string, startTime: number) => void;
  moveInLayerOrder: (id: string, targetRowIdx: number, mode: 'insert-before' | 'insert-after' | 'merge') => void;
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

  // Project-level
  setDirectorsBrief: (text: string) => void;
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
          for (const v of project.videos ?? []) {
            normalizeVideoTimeline(v as any);
          }
          state.project = project;
          if (project.videos.length > 0 && !state.activeVideoId) {
            state.activeVideoId = project.videos[0]._id || project.videos[0].id || null;
          }
          state.isDirty = false;
          // Clear history when project reloads
          _undo.length = 0;
          _redo.length = 0;
        }),

      setActiveVideoId: (id) =>
        set((state) => {
          state.activeVideoId = id;
          // Clear history when switching videos
          _undo.length = 0;
          _redo.length = 0;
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

      // ── Undo / Redo ─────────────────────────────────────────────────────────

      undo: () => {
        const snapshot = _undo.pop();
        if (!snapshot) return;
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const videoIdx = state.project.videos.findIndex(v => (v._id || v.id) === state.activeVideoId);
          if (videoIdx === -1) return;
          try {
            const currentSnap = JSON.stringify(state.project.videos[videoIdx]);
            _redo.push(currentSnap);
            if (_redo.length > HISTORY_LIMIT) _redo.shift();
            state.project.videos[videoIdx] = JSON.parse(snapshot);
            state.isDirty = true;
          } catch { /* ignore */ }
        });
      },

      redo: () => {
        const snapshot = _redo.pop();
        if (!snapshot) return;
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const videoIdx = state.project.videos.findIndex(v => (v._id || v.id) === state.activeVideoId);
          if (videoIdx === -1) return;
          try {
            const currentSnap = JSON.stringify(state.project.videos[videoIdx]);
            _undo.push(currentSnap);
            if (_undo.length > HISTORY_LIMIT) _undo.shift();
            state.project.videos[videoIdx] = JSON.parse(snapshot);
            state.isDirty = true;
          } catch { /* ignore */ }
        });
      },

      // ── Video Modifications ──────────────────────────────────────────────────

      updateTemplateModifications: (mods) => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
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
        });
      },

      setBaseTemplate: (templateId) => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (video) {
            video.baseTemplateId = templateId;
            video.templateModifications = {};
            state.isDirty = true;
          }
        });
      },

      applyBuiltInToActiveVideo: (payload) => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video) return;
          if (payload.baseTemplateId !== undefined) video.baseTemplateId = payload.baseTemplateId;
          video.templateModifications = payload.templateModifications ?? {};
          video.sequences = (payload.sequences ?? []) as any;
          video.freeElements = (payload.freeElements ?? []) as any;
          video.layerOrder = (payload.layerOrder ?? []) as any;
          video.departmentOverrides = (payload.departmentOverrides ?? []) as any;
          video.roleOverrides = (payload.roleOverrides ?? []) as any;
          video.entryOverrides = (payload.entryOverrides ?? []) as any;
          normalizeVideoTimeline(video as any);
          state.isDirty = true;
        });
      },

      applyLayoutPresetToActiveVideo: (presetId) => {
        const spec = LAYOUT_PRESETS[presetId];
        if (!spec) {
          console.warn(`[applyLayoutPresetToActiveVideo] unknown preset: ${presetId}`);
          return;
        }
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (!video) return;

        // Resolve inputs to the recipe. Base template comes from templateStore
        // (already loaded by the editor page); credit schema from creditsStore.
        // Merging here means recipes always see the effective template values.
        const baseTemplate = useTemplateStore.getState().template;
        const credit = useCreditsStore.getState().schema;
        if (!baseTemplate) {
          console.warn('[applyLayoutPresetToActiveVideo] no active template — cannot apply preset');
          return;
        }
        const currentTemplate = mergeTemplate(
          baseTemplate,
          (video.templateModifications ?? {}) as Partial<TemplateObject>,
        );

        const output = spec.recipe({
          credit,
          currentVideo: {
            sequences: video.sequences,
            freeElements: video.freeElements,
            layerOrder: video.layerOrder,
            templateModifications: video.templateModifications,
            baseTemplateId: video.baseTemplateId,
          },
          currentTemplate,
        });

        snap(video);
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const v = state.project.videos.find(x => (x._id || x.id) === state.activeVideoId);
          if (!v) return;
          v.templateModifications = output.templateModifications;
          v.sequences = output.sequences as any;
          v.layerOrder = output.layerOrder as any;
          // A preset re-authors the composition from the credit schema — stale
          // overrides would target roles the new manifest may not reference.
          v.departmentOverrides = [];
          v.roleOverrides = [];
          v.entryOverrides = [];
          v.freeElements = v.freeElements ?? [];
          v.appliedLayoutPresetId = presetId;
          normalizeVideoTimeline(v as any);
          state.isDirty = true;
        });
      },

      setElementOverride: (type, targetId, overrides) => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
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
        });
      },

      clearElementOverride: (type, targetId) => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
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
        });
      },

      addFreeElement: (el, placement = 'top') => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video) return;
          if (!video.freeElements) video.freeElements = [];
          if (el.type === 'ai-html') {
            el.width = el.width ?? 1920;
            el.height = el.height ?? 1080;
            el.x = el.x ?? 0;
            el.y = el.y ?? 0;
            if (el.fixed === undefined) el.fixed = true;
            if (!el.htmlConfig) el.htmlConfig = { html: '', prompt: '' };
          }
          if (el.type === 'backdrop' || el.type === 'border') {
            // Fullscreen decorative layers always pinned to canvas.
            el.width = el.width ?? 1920;
            el.height = el.height ?? 1080;
            el.x = el.x ?? 0;
            el.y = el.y ?? 0;
            if (el.fixed === undefined) el.fixed = true;
            if (el.opacity === undefined) el.opacity = 1;
          }
          video.freeElements.push(el as any);
          if (!video.layerOrder) video.layerOrder = [];
          if (!layerOrderHasId(video.layerOrder as any, el.id)) {
            if (placement === 'bottom') {
              (video.layerOrder as string[][]).push([el.id]);
            } else {
              (video.layerOrder as string[][]).unshift([el.id]);
            }
          }
          state.isDirty = true;
        });
      },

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

      removeFreeElement: (id) => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video?.freeElements) return;
          video.freeElements = video.freeElements.filter(e => e.id !== id) as any;
          if (video.layerOrder) video.layerOrder = removeIdFromRows(video.layerOrder as any, id);
          state.isDirty = true;
        });
      },

      duplicateFreeElement: (id) => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video?.freeElements) return;
          const el = video.freeElements.find(e => e.id === id);
          if (!el) return;
          const newEl = { ...el, id: crypto.randomUUID(), x: (el.x ?? 0) + 20, y: (el.y ?? 0) + 20 };
          video.freeElements.push(newEl as any);
          if (!video.layerOrder) video.layerOrder = [];
          (video.layerOrder as string[][]).unshift([newEl.id]);
          state.isDirty = true;
        });
      },

      setLayerOrder: (rows) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video) return;
          video.layerOrder = stripIdFromRows(rows);
          state.isDirty = true;
        }),

      addSequence: (seq, position = 'back') => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video) return;
          if (!video.sequences) video.sequences = [];
          if (typeof seq.startTime !== 'number') {
            let endOfTimeline = 0;
            for (const s of video.sequences) {
              const end = (typeof s.startTime === 'number' ? s.startTime : 0) + s.durationInSeconds;
              if (end > endOfTimeline) endOfTimeline = end;
            }
            seq.startTime = position === 'front' ? 0 : endOfTimeline;
          }
          if (position === 'front') {
            video.sequences.unshift(seq as any);
          } else {
            video.sequences.push(seq as any);
          }
          if (!video.layerOrder) video.layerOrder = [];
          if (!layerOrderHasId(video.layerOrder as any, seq.id)) {
            if (position === 'front') (video.layerOrder as string[][]).unshift([seq.id]);
            else (video.layerOrder as string[][]).push([seq.id]);
          }
          state.isDirty = true;
        });
      },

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

      removeSequence: (id) => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        // sequences must stay non-empty — the render pipeline no longer supports
        // the legacy "no sequences" path. Silently refuse the last-sequence delete.
        if (!video?.sequences || video.sequences.length <= 1) return;
        snap(video);
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video?.sequences || video.sequences.length <= 1) return;
          video.sequences = video.sequences.filter(s => s.id !== id) as any;
          if (video.layerOrder) video.layerOrder = removeIdFromRows(video.layerOrder as any, id);
          state.isDirty = true;
        });
      },

      duplicateSequence: (id) => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video?.sequences) return;
          const seq = video.sequences.find(s => s.id === id);
          if (!seq) return;
          let endOfTimeline = 0;
          for (const s of video.sequences) {
            const end = (typeof s.startTime === 'number' ? s.startTime : 0) + s.durationInSeconds;
            if (end > endOfTimeline) endOfTimeline = end;
          }
          const newSeq = { ...seq, id: crypto.randomUUID(), startTime: endOfTimeline };
          video.sequences.push(newSeq as any);
          if (!video.layerOrder) video.layerOrder = [];
          (video.layerOrder as string[][]).push([newSeq.id]);
          state.isDirty = true;
        });
      },

      reorderSequences: (orderedIds) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video?.sequences) return;
          const map = new Map(video.sequences.map(s => [s.id, s]));
          video.sequences = orderedIds.map(id => map.get(id)).filter(Boolean) as any;
          state.isDirty = true;
        }),

      setSequenceStartTime: (id, startTime) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          const seq = video?.sequences?.find(s => s.id === id);
          if (seq) { seq.startTime = Math.max(0, startTime); state.isDirty = true; }
        }),

      moveInLayerOrder: (id, targetRowIdx, mode) => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video?.layerOrder) return;
          const rows = video.layerOrder as string[][];
          const srcRowIdx = rows.findIndex(r => r.includes(id));
          if (srcRowIdx < 0) return;

          // If merging into the source row itself, no-op.
          if (mode === 'merge' && srcRowIdx === targetRowIdx) return;

          // Remove id from its source row, drop the row if it becomes empty.
          const srcRow = rows[srcRowIdx].filter(x => x !== id);
          if (srcRow.length) rows[srcRowIdx] = srcRow;
          else rows.splice(srcRowIdx, 1);

          // Adjust targetRowIdx if we removed a row before it.
          let adjTarget = targetRowIdx;
          if (srcRow.length === 0 && srcRowIdx < adjTarget) adjTarget -= 1;

          if (mode === 'merge') {
            const clamped = Math.max(0, Math.min(rows.length - 1, adjTarget));
            rows[clamped].push(id);
          } else if (mode === 'insert-before') {
            const clamped = Math.max(0, Math.min(rows.length, adjTarget));
            rows.splice(clamped, 0, [id]);
          } else {
            // insert-after
            const clamped = Math.max(0, Math.min(rows.length, adjTarget + 1));
            rows.splice(clamped, 0, [id]);
          }
          video.layerOrder = rows;
          state.isDirty = true;
        });
      },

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

      addCardTextElement: (seqId, el) => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          const seq = video?.sequences?.find(s => s.id === seqId);
          if (!seq) return;
          if (!seq.sequenceOverrides) seq.sequenceOverrides = {};
          if (!seq.sequenceOverrides.textElements) seq.sequenceOverrides.textElements = [];
          seq.sequenceOverrides.textElements.push(el as any);
          state.isDirty = true;
        });
      },

      updateCardTextElement: (seqId, elId, patch) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          const seq = video?.sequences?.find(s => s.id === seqId);
          const el = seq?.sequenceOverrides?.textElements?.find((e: any) => e.id === elId);
          if (el) { Object.assign(el, patch); state.isDirty = true; }
        }),

      removeCardTextElement: (seqId, elId) => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          const seq = video?.sequences?.find(s => s.id === seqId);
          if (!seq?.sequenceOverrides?.textElements) return;
          seq.sequenceOverrides.textElements = seq.sequenceOverrides.textElements.filter((e: any) => e.id !== elId);
          state.isDirty = true;
        });
      },

      addCardFreeElement: (seqId, el) => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          const seq = video?.sequences?.find(s => s.id === seqId);
          if (!seq) return;
          if (!seq.sequenceOverrides) seq.sequenceOverrides = {};
          if (!seq.sequenceOverrides.freeElements) seq.sequenceOverrides.freeElements = [];
          seq.sequenceOverrides.freeElements.push(el as any);
          state.isDirty = true;
        });
      },

      updateCardFreeElement: (seqId, elId, patch) =>
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          const seq = video?.sequences?.find(s => s.id === seqId);
          const el = seq?.sequenceOverrides?.freeElements?.find((e: any) => e.id === elId);
          if (el) { Object.assign(el, patch); state.isDirty = true; }
        }),

      removeCardFreeElement: (seqId, elId) => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          const seq = video?.sequences?.find(s => s.id === seqId);
          if (!seq?.sequenceOverrides?.freeElements) return;
          seq.sequenceOverrides.freeElements = seq.sequenceOverrides.freeElements.filter((e: any) => e.id !== elId);
          state.isDirty = true;
        });
      },

      moveVideoFreeElementToCard: (elId, targetSeqId) => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video) return;
          const el = video.freeElements?.find((e: any) => e.id === elId);
          if (!el) return;
          const seq = video.sequences?.find(s => s.id === targetSeqId);
          if (!seq) return;
          video.freeElements = video.freeElements!.filter((e: any) => e.id !== elId) as any;
          if (video.layerOrder) video.layerOrder = removeIdFromRows(video.layerOrder as any, elId);
          const { startTime: _st, durationInSeconds: _dur, ...cardEl } = el as any;
          if (!seq.sequenceOverrides) seq.sequenceOverrides = {};
          if (!seq.sequenceOverrides.freeElements) seq.sequenceOverrides.freeElements = [];
          seq.sequenceOverrides.freeElements.push(cardEl);
          state.isDirty = true;
        });
      },

      moveCardElementToVideo: (srcSeqId, elId, isText, element, cardStartTime, cardDuration) => {
        const curr = get();
        const video = curr.project?.videos.find(v => (v._id || v.id) === curr.activeVideoId);
        if (video) snap(video);
        set((state) => {
          if (!state.project || !state.activeVideoId) return;
          const video = state.project.videos.find(v => (v._id || v.id) === state.activeVideoId);
          if (!video) return;
          const seq = video.sequences?.find(s => s.id === srcSeqId);
          if (!seq) return;

          let newFreeEl: FreeElement;

          if (isText) {
            if (seq.sequenceOverrides?.textElements) {
              seq.sequenceOverrides.textElements = seq.sequenceOverrides.textElements.filter((e: any) => e.id !== elId);
            }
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
            if (seq.sequenceOverrides?.freeElements) {
              seq.sequenceOverrides.freeElements = seq.sequenceOverrides.freeElements.filter((e: any) => e.id !== elId);
            }
            newFreeEl = { ...(element as FreeElement), startTime: cardStartTime, durationInSeconds: cardDuration };
          }

          if (!video.freeElements) video.freeElements = [];
          video.freeElements.push(newFreeEl as any);
          if (!video.layerOrder) video.layerOrder = [];
          if (!layerOrderHasId(video.layerOrder as any, newFreeEl.id)) {
            (video.layerOrder as string[][]).unshift([newFreeEl.id]);
          }
          state.isDirty = true;
        });
      },

      setDirectorsBrief: (text) =>
        set((state) => {
          if (!state.project) return;
          state.project.directorBrief = text;
        }),
    }))
  )
);
