import type { TemplateObject, LayoutResult } from '@/types/template.types';
import type { CreditSchema } from '@shared/types/credit.types';
import type { ProjectSchema, VideoDeliverable } from '@shared/types/project.types';

// A built-in project as returned by `api.projects.getBuiltIn()` — the first
// video's `baseTemplateId` is populated by the server, and `creditId` is
// populated to the cloned Credit doc.
export interface BuiltInProject extends Omit<ProjectSchema, 'videos' | 'creditId'> {
  videos: (VideoDeliverable & { baseTemplateId: TemplateObject })[];
  creditId?: CreditSchema | string | null;
}

// Preview needs the creditsStore/projectStore populated so LivePreview can
// render against real data. Dummy data must be produced by factories (not
// stored as module constants) — projectStore.setProject runs normalizeVideoTimeline
// inside an immer producer, which mutates video.layerOrder. Once the dummy is
// in state, immer deep-freezes it — so a second mount that reuses the same
// literal would throw "layerOrder is read-only" on the mutating write.

export const DUMMY_VIDEO_ID = 'template-preview-video';

export function buildDummySchema(): CreditSchema {
  return {
    id: 'template-preview-schema',
    departments: [
      { id: 'dp-1', name: 'DIRECTED BY', order: 0, roles: [{ id: 'rl-1', title: 'Director', order: 0, entries: [{ id: 'en-1', name: 'A. Distinguished Director' }] }] },
      { id: 'dp-2', name: 'PRODUCED BY', order: 1, roles: [{ id: 'rl-2', title: 'Producer', order: 0, entries: [{ id: 'en-2', name: 'Executive Producer' }, { id: 'en-3', name: 'Associate Producer' }] }] },
      { id: 'dp-3', name: 'WRITTEN BY', order: 2, roles: [{ id: 'rl-3', title: 'Screenplay', order: 0, entries: [{ id: 'en-4', name: 'Original Screenplay Author' }] }] },
      { id: 'dp-4', name: 'CAST', order: 3, roles: [
        { id: 'rl-4', title: 'Lead Actor', order: 0, entries: [{ id: 'en-5', name: 'Lead Hero Name', characterName: 'The Hero' }] },
        { id: 'rl-5', title: 'Supporting Cast', order: 1, entries: [{ id: 'en-6', name: 'Supporting Actor A' }, { id: 'en-7', name: 'Supporting Actor B' }] },
      ] },
      { id: 'dp-5', name: 'MUSIC', order: 4, roles: [{ id: 'rl-6', title: 'Original Score', order: 0, entries: [{ id: 'en-8', name: 'Composer Name' }] }] },
      { id: 'dp-6', name: 'VISUAL EFFECTS', order: 5, roles: [{ id: 'rl-7', title: 'VFX Supervisor', order: 0, entries: [{ id: 'en-9', name: 'VFX Supervisor Name' }] }] },
    ],
    totalEntries: 9,
    status: 'completed',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function buildDummyProject(): any {
  return {
    _id: 'template-preview-project',
    projectName: 'Template Preview',
    videos: [{
      _id: DUMMY_VIDEO_ID,
      videoName: 'Preview',
      sequences: [{ id: 'seq-preview', type: 'scroll', durationInSeconds: 40 }],
      freeElements: [],
      layerOrder: [],
      departmentOverrides: [],
      roleOverrides: [],
      entryOverrides: [],
      templateModifications: {},
    }],
  };
}

export const DUMMY_LAYOUT: LayoutResult = {
  totalHeightPx: 4000,
  totalDurationSeconds: 40,
  totalFrames: 1200,
  effectivePps: 100,
  columns: 1,
  autoSwitchedToMultiColumn: false,
  chunkCount: 1,
  chunkDurationSeconds: 40,
};

export function templateFromBuiltIn(p: BuiltInProject): TemplateObject | null {
  const raw = p.videos?.[0]?.baseTemplateId as unknown;
  if (!raw || typeof raw === 'string') return null;
  return raw as TemplateObject;
}

// Convert a Mongoose/immer round-trip into a plain, mutable object graph.
// `projectStore.setProject` mutates the passed video during normalization; if
// the incoming payload has any frozen sub-objects we'll blow up on write.
function deepCloneMutable<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

interface DummyIdPools {
  roleIds: string[];
  entryIds: string[];
}
function collectDummyPools(credit: CreditSchema): DummyIdPools {
  const roleIds: string[] = [];
  const entryIds: string[] = [];
  for (const dept of credit.departments ?? []) {
    for (const item of dept.roles ?? []) {
      if ((item as any).itemType === 'text-block') continue;
      const role = item as any;
      const roleId = String(role._id ?? role.id);
      if (roleId) roleIds.push(roleId);
      for (const entry of role.entries ?? []) {
        if ((entry as any).itemType === 'text-block') continue;
        const entryId = String((entry as any)._id ?? (entry as any).id);
        if (entryId) entryIds.push(entryId);
      }
    }
  }
  return { roleIds, entryIds };
}

/**
 * Preview remap — rewrites a built-in Project's video composition so its
 * `renderManifest.targetId` (role items), `sequenceOverrides.textElements.roleId`,
 * and sequence-level `targetEntryId` all reference IDs that exist in the dummy
 * credit schema. Uses positional round-robin fill. Same source id always maps
 * to the same dummy id so a template that repeats a role in multiple manifest
 * slots keeps them coherent. Also clears overrides — they target original IDs
 * and would silently no-op against the dummy schema.
 */
export function remapProjectForPreview(project: BuiltInProject, dummy: CreditSchema): any {
  const clone = deepCloneMutable(project) as any;
  const video = clone.videos?.[0];
  if (!video) return clone;

  const pools = collectDummyPools(dummy);
  if (pools.roleIds.length === 0) return clone;

  const roleMap = new Map<string, string>();
  let roleCursor = 0;
  const mapRole = (srcId: unknown): string => {
    const key = String(srcId ?? '');
    if (!key) return pools.roleIds[0];
    const existing = roleMap.get(key);
    if (existing) return existing;
    const assigned = pools.roleIds[roleCursor++ % pools.roleIds.length];
    roleMap.set(key, assigned);
    return assigned;
  };

  const entryMap = new Map<string, string>();
  let entryCursor = 0;
  const mapEntry = (srcId: unknown): string => {
    const key = String(srcId ?? '');
    if (!key || pools.entryIds.length === 0) return key;
    const existing = entryMap.get(key);
    if (existing) return existing;
    const assigned = pools.entryIds[entryCursor++ % pools.entryIds.length];
    entryMap.set(key, assigned);
    return assigned;
  };

  for (const seq of video.sequences ?? []) {
    if (seq.targetEntryId) seq.targetEntryId = mapEntry(seq.targetEntryId);
    if (Array.isArray(seq.renderManifest)) {
      for (const item of seq.renderManifest) {
        if (item.itemType === 'role' && item.targetId) {
          item.targetId = mapRole(item.targetId);
        }
      }
    }
    const textEls = seq.sequenceOverrides?.textElements;
    if (Array.isArray(textEls)) {
      for (const el of textEls) {
        if (el.roleId) el.roleId = mapRole(el.roleId);
      }
    }

    // Preview rescue: older script-seeded built-ins were persisted with
    // isSelectiveScroll: true and an empty renderManifest. In the editor
    // that's a valid "waiting for the user to drag items in" state. In a
    // preview it's a dead panel. Flip such scrolls to non-selective so the
    // renderer falls back to the full credit schema.
    if (
      (seq.type === 'scroll' || seq.type === 'split-screen') &&
      Array.isArray(seq.renderManifest) &&
      seq.renderManifest.length === 0
    ) {
      seq.isSelectiveScroll = false;
      seq.renderManifest = undefined;
    }
  }

  video.departmentOverrides = [];
  video.roleOverrides = [];
  video.entryOverrides = [];

  return clone;
}
