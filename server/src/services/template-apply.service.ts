import type {
  VideoDeliverable,
  VideoSequence,
  FreeElement,
  ManifestItem,
  ElementOverride,
} from '@shared/types/project.types';
import type { CreditSchema, Department, Role, CreditEntry } from '@shared/types/credit.types';
import type { TemplateObject } from '@shared/types/template.types';

// ── Types ────────────────────────────────────────────────────────────────────

export interface RemapNotes {
  droppedDepartmentOverrides: string[]; // names of departments in source that don't exist in user credit
  droppedRoleOverrides:       string[]; // role names (with dept context) dropped
  droppedEntryOverrides:      string[]; // entry names dropped
  droppedManifestRoles:       string[]; // manifest items dropped because source role name has no match
  positionalFills:            string[]; // structural slots (rowGroup/rowVariant) filled positionally
  matchedRoles:               number;
  matchedEntries:             number;
  matchedDepartments:         number;
  extraUserRoles:             string[]; // roles the user has that the template didn't reference — hint for agent
}

export interface RemappedVideo
  extends Pick<
    VideoDeliverable,
    'sequences' | 'freeElements' | 'layerOrder' | 'templateModifications' |
    'departmentOverrides' | 'roleOverrides' | 'entryOverrides'
  > {
  baseTemplateId?: VideoDeliverable['baseTemplateId'];
}

export interface PreRemapResult {
  video: RemappedVideo;
  notes: RemapNotes;
}

// ── ID helpers ───────────────────────────────────────────────────────────────

function newId(): string {
  const g = globalThis as { crypto?: { randomUUID?: () => string } };
  if (g.crypto?.randomUUID) return g.crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function normKey(s: string | undefined | null): string {
  return (s ?? '').trim().toLowerCase();
}

// ── Credit-schema indexes ────────────────────────────────────────────────────

interface CreditIndex {
  // For source-side lookups: id → { name, deptName? }
  deptById:  Map<string, { name: string }>;
  roleById:  Map<string, { title: string; deptName: string }>;
  entryById: Map<string, { name: string; roleName: string; deptName: string }>;

  // For user-side lookups: name → id (with dept scoping for roles/entries)
  deptByName:  Map<string, string>;
  roleByKey:   Map<string, string>; // key = `${deptNameNorm}::${roleTitleNorm}` (fallback to just roleTitleNorm)
  entryByKey:  Map<string, string>; // key = `${deptNameNorm}::${roleTitleNorm}::${entryNameNorm}` (fallback: entryNameNorm)

  // Ordered list of user role IDs in credit-schema order — used for positional
  // slot filling when a template manifest item has no name match but is part of
  // a structural rowGroup / rowVariant slot that must not be dropped.
  orderedRoleIds: string[];

  // Flat name lists for the agent briefing
  allDeptNames:  string[];
  allRoleNames:  string[];
  allEntryNames: string[];
}

function indexCredit(credit: CreditSchema | null | undefined): CreditIndex {
  const idx: CreditIndex = {
    deptById:       new Map(),
    roleById:       new Map(),
    entryById:      new Map(),
    deptByName:     new Map(),
    roleByKey:      new Map(),
    entryByKey:     new Map(),
    orderedRoleIds: [],
    allDeptNames:   [],
    allRoleNames:   [],
    allEntryNames:  [],
  };
  if (!credit?.departments) return idx;

  for (const dept of credit.departments as Department[]) {
    const deptId = String(dept._id ?? dept.id);
    idx.deptById.set(deptId, { name: dept.name });
    idx.deptByName.set(normKey(dept.name), deptId);
    idx.allDeptNames.push(dept.name);

    for (const item of dept.roles ?? []) {
      const role = item as Role;
      if ((role as any).itemType === 'text-block') continue;
      const roleId = String(role._id ?? role.id);
      idx.roleById.set(roleId, { title: role.title, deptName: dept.name });
      idx.roleByKey.set(`${normKey(dept.name)}::${normKey(role.title)}`, roleId);
      // Also index by title alone as a fallback if dept differs
      if (!idx.roleByKey.has(normKey(role.title))) {
        idx.roleByKey.set(normKey(role.title), roleId);
      }
      idx.orderedRoleIds.push(roleId);
      idx.allRoleNames.push(`${dept.name} / ${role.title}`);

      for (const entryItem of role.entries ?? []) {
        const entry = entryItem as CreditEntry;
        if ((entry as any).itemType === 'text-block') continue;
        const entryId = String(entry._id ?? entry.id);
        idx.entryById.set(entryId, { name: entry.name, roleName: role.title, deptName: dept.name });
        idx.entryByKey.set(
          `${normKey(dept.name)}::${normKey(role.title)}::${normKey(entry.name)}`,
          entryId,
        );
        if (!idx.entryByKey.has(normKey(entry.name))) {
          idx.entryByKey.set(normKey(entry.name), entryId);
        }
        idx.allEntryNames.push(entry.name);
      }
    }
  }
  return idx;
}

// ── Override remapping ───────────────────────────────────────────────────────

function remapDepartmentOverrides(
  source: ElementOverride[] | undefined,
  srcIdx: CreditIndex,
  userIdx: CreditIndex,
  notes: RemapNotes,
): ElementOverride[] {
  if (!source?.length) return [];
  const out: ElementOverride[] = [];
  for (const ov of source) {
    const srcDept = srcIdx.deptById.get(String(ov.targetId));
    if (!srcDept) { notes.droppedDepartmentOverrides.push(`(unknown id ${ov.targetId})`); continue; }
    const userId = userIdx.deptByName.get(normKey(srcDept.name));
    if (!userId) { notes.droppedDepartmentOverrides.push(srcDept.name); continue; }
    out.push({ targetId: userId, overrides: ov.overrides });
    notes.matchedDepartments++;
  }
  return out;
}

function remapRoleOverrides(
  source: ElementOverride[] | undefined,
  srcIdx: CreditIndex,
  userIdx: CreditIndex,
  notes: RemapNotes,
): ElementOverride[] {
  if (!source?.length) return [];
  const out: ElementOverride[] = [];
  for (const ov of source) {
    const srcRole = srcIdx.roleById.get(String(ov.targetId));
    if (!srcRole) { notes.droppedRoleOverrides.push(`(unknown id ${ov.targetId})`); continue; }
    const key = `${normKey(srcRole.deptName)}::${normKey(srcRole.title)}`;
    const userId = userIdx.roleByKey.get(key) ?? userIdx.roleByKey.get(normKey(srcRole.title));
    if (!userId) { notes.droppedRoleOverrides.push(`${srcRole.deptName} / ${srcRole.title}`); continue; }
    out.push({ targetId: userId, overrides: ov.overrides });
    notes.matchedRoles++;
  }
  return out;
}

function remapEntryOverrides(
  source: ElementOverride[] | undefined,
  srcIdx: CreditIndex,
  userIdx: CreditIndex,
  notes: RemapNotes,
): ElementOverride[] {
  if (!source?.length) return [];
  const out: ElementOverride[] = [];
  for (const ov of source) {
    const srcEntry = srcIdx.entryById.get(String(ov.targetId));
    if (!srcEntry) { notes.droppedEntryOverrides.push(`(unknown id ${ov.targetId})`); continue; }
    const fullKey = `${normKey(srcEntry.deptName)}::${normKey(srcEntry.roleName)}::${normKey(srcEntry.name)}`;
    const userId = userIdx.entryByKey.get(fullKey) ?? userIdx.entryByKey.get(normKey(srcEntry.name));
    if (!userId) { notes.droppedEntryOverrides.push(srcEntry.name); continue; }
    out.push({ targetId: userId, overrides: ov.overrides });
    notes.matchedEntries++;
  }
  return out;
}

// ── Sequences: regenerate IDs + remap renderManifest role targetIds ─────────

/**
 * Try to name-match a source manifest role item to a user role. Returns the
 * user role ID if found, undefined otherwise. Does NOT mutate any pool.
 */
function tryNameMatchManifestItem(
  item: ManifestItem,
  srcIdx: CreditIndex,
  userIdx: CreditIndex,
): { userId?: string; srcRoleLabel: string } {
  const srcRole = srcIdx.roleById.get(String(item.targetId));
  if (!srcRole) return { srcRoleLabel: `(unknown id ${item.targetId})` };
  const userId =
    userIdx.roleByKey.get(`${normKey(srcRole.deptName)}::${normKey(srcRole.title)}`)
    ?? userIdx.roleByKey.get(normKey(srcRole.title));
  return { userId, srcRoleLabel: `${srcRole.deptName} / ${srcRole.title}` };
}

/**
 * Whether a manifest item's slot is "structural" and MUST be preserved even
 * without a name match. Slots inside a rowGroup (hero-row grouping) or with a
 * non-'dense' rowVariant (hero, hero-multiscript) carry visual pattern intent
 * that would collapse if the item were dropped.
 */
function isStructuralSlot(item: ManifestItem): boolean {
  return item.rowGroup !== undefined
    || (item.rowVariant !== undefined && item.rowVariant !== 'dense');
}

/**
 * Two-pass sequence regeneration with positional slot fill for structural slots.
 *
 * Pass 1: for every manifest role item across all sequences, try name-match
 *   against source→user credit. Collect assignments per-item; consumed set
 *   tracks which user roles have been claimed.
 *
 * Pass 2: emit the sequences with new IDs + remapped manifests. For any role
 *   item without a name-match, if it's a structural slot (rowGroup / non-dense
 *   rowVariant) pull the next unused user role from the pool to preserve the
 *   template's visual layout. Non-structural unmatched items are dropped.
 *
 * Any user roles never consumed by either pass land in notes.extraUserRoles.
 */
function regenerateSequences(
  seqs: VideoSequence[] | undefined,
  srcIdx: CreditIndex,
  userIdx: CreditIndex,
  idMap: Map<string, string>,
  notes: RemapNotes,
): { sequences: VideoSequence[]; consumedRoleIds: Set<string> } {
  if (!seqs?.length) return { sequences: [], consumedRoleIds: new Set() };

  const consumed = new Set<string>();
  // Pass 1: build assignments map keyed by "seqIndex:itemIndex".
  const assignments = new Map<string, string>();
  seqs.forEach((seq, sIdx) => {
    (seq.renderManifest ?? []).forEach((item, iIdx) => {
      if (item.itemType !== 'role') return;
      const { userId } = tryNameMatchManifestItem(item, srcIdx, userIdx);
      if (userId) {
        assignments.set(`${sIdx}:${iIdx}`, userId);
        consumed.add(userId);
        notes.matchedRoles++;
      }
    });
  });

  // Pool for positional fill = user roles NOT yet consumed by name match,
  // in the user's credit-schema order.
  const pool = userIdx.orderedRoleIds.filter((id) => !consumed.has(id));

  const output = seqs.map((seq, sIdx) => {
    const nextId = newId();
    if (seq.id) idMap.set(seq.id, nextId);

    let nextManifest: ManifestItem[] | undefined;
    if (seq.renderManifest?.length) {
      const items: ManifestItem[] = [];
      seq.renderManifest.forEach((item, iIdx) => {
        if (item.itemType !== 'role') {
          items.push({ ...item, targetId: newId() });
          return;
        }
        const nameMatch = assignments.get(`${sIdx}:${iIdx}`);
        if (nameMatch) {
          items.push({ ...item, targetId: nameMatch });
          return;
        }
        // No name match — positional fill for structural slots only.
        if (isStructuralSlot(item) && pool.length > 0) {
          const fillId = pool.shift()!;
          consumed.add(fillId);
          const srcLabel = srcIdx.roleById.get(String(item.targetId));
          const userLabel = userIdx.roleById.get(fillId);
          notes.positionalFills.push(
            `Slot "${srcLabel?.title ?? item.targetId}"`
            + (item.rowGroup ? ` (rowGroup="${item.rowGroup}")` : '')
            + (item.rowVariant && item.rowVariant !== 'dense' ? ` (rowVariant="${item.rowVariant}")` : '')
            + ` → filled with user role "${userLabel?.title ?? fillId}"`,
          );
          items.push({ ...item, targetId: fillId });
          return;
        }
        // Non-structural + unmatched → drop.
        const { srcRoleLabel } = tryNameMatchManifestItem(item, srcIdx, userIdx);
        notes.droppedManifestRoles.push(srcRoleLabel);
      });
      nextManifest = items.length ? items : undefined;
    }

    const disableSelective =
      seq.isSelectiveScroll && seq.renderManifest?.length && !nextManifest;

    return {
      ...seq,
      id: nextId,
      targetEntryId: undefined,
      renderManifest: nextManifest,
      ...(disableSelective ? { isSelectiveScroll: false } : {}),
    };
  });

  return { sequences: output, consumedRoleIds: consumed };
}

// ── FreeElements + layerOrder ────────────────────────────────────────────────

function regenerateFreeElements(
  els: FreeElement[] | undefined,
  idMap: Map<string, string>,
): FreeElement[] {
  if (!els?.length) return [];
  return els.map((el) => {
    const nextId = newId();
    if (el.id) idMap.set(el.id, nextId);
    return { ...el, id: nextId };
  });
}

function remapLayerOrder(
  layerOrder: VideoDeliverable['layerOrder'] | string[] | undefined,
  idMap: Map<string, string>,
): string[][] {
  if (!layerOrder) return [];
  const remap = (id: string): string => (id === 'sequences' ? id : idMap.get(id) ?? id);
  const first = (layerOrder as unknown[])[0];
  if (Array.isArray(first)) {
    return (layerOrder as string[][]).map((row) => row.map(remap));
  }
  return (layerOrder as string[]).map((id) => [remap(id)]);
}

// ── Public entry ─────────────────────────────────────────────────────────────

/**
 * Deterministic pre-pass for template application.
 *
 * Takes a source built-in project's video (the template) + the user's credit
 * schema, and returns a video ready to write onto the user's project with:
 *   - all IDs regenerated (sequences, freeElements, non-role manifest items)
 *   - role/department/entry overrides remapped by name-matching to the user's credit IDs
 *   - renderManifest 'role' items remapped to the user's role IDs
 *   - layerOrder rewritten to the regenerated IDs
 *   - templateModifications copied verbatim
 * The `notes` return field tells the downstream agent which overrides / manifest
 * items had to be dropped because the source name didn't exist in the user's credit.
 */
export function preRemapTemplate(
  sourceVideo: Pick<
    VideoDeliverable,
    'sequences' | 'freeElements' | 'layerOrder' | 'templateModifications' |
    'departmentOverrides' | 'roleOverrides' | 'entryOverrides'
  > & { baseTemplateId?: VideoDeliverable['baseTemplateId'] },
  sourceCredit: CreditSchema | null | undefined,
  userCredit: CreditSchema | null | undefined,
  opts: { newBaseTemplateId?: string } = {},
): PreRemapResult {
  const srcIdx  = indexCredit(sourceCredit);
  const userIdx = indexCredit(userCredit);

  const notes: RemapNotes = {
    droppedDepartmentOverrides: [],
    droppedRoleOverrides:       [],
    droppedEntryOverrides:      [],
    droppedManifestRoles:       [],
    positionalFills:            [],
    matchedRoles:               0,
    matchedEntries:             0,
    matchedDepartments:         0,
    extraUserRoles:             [],
  };

  const idMap = new Map<string, string>();

  const { sequences, consumedRoleIds } = regenerateSequences(
    sourceVideo.sequences, srcIdx, userIdx, idMap, notes,
  );
  const freeElements = regenerateFreeElements(sourceVideo.freeElements, idMap);
  const layerOrder   = remapLayerOrder(sourceVideo.layerOrder as any, idMap);

  const departmentOverrides = remapDepartmentOverrides(sourceVideo.departmentOverrides, srcIdx, userIdx, notes);
  const roleOverrides       = remapRoleOverrides(sourceVideo.roleOverrides, srcIdx, userIdx, notes);
  const entryOverrides      = remapEntryOverrides(sourceVideo.entryOverrides, srcIdx, userIdx, notes);

  // Copy templateModifications, but regenerate ornament ids like cloneVideoComposition does.
  const rawMods: any = sourceVideo.templateModifications
    ? JSON.parse(JSON.stringify(sourceVideo.templateModifications))
    : {};
  if (Array.isArray(rawMods.ornaments)) {
    rawMods.ornaments = rawMods.ornaments.map((o: any) => ({ ...o, id: newId() }));
  }

  // Hint the agent about user roles that neither name-matched a template slot
  // nor positionally filled a structural slot — these are candidates to append
  // to a fallback scroll so nothing is lost.
  for (const id of userIdx.orderedRoleIds) {
    if (consumedRoleIds.has(id)) continue;
    const info = userIdx.roleById.get(id);
    if (info) notes.extraUserRoles.push(`${info.deptName} / ${info.title}`);
  }

  return {
    video: {
      sequences,
      freeElements,
      layerOrder,
      templateModifications: rawMods,
      departmentOverrides,
      roleOverrides,
      entryOverrides,
      ...(opts.newBaseTemplateId ? { baseTemplateId: opts.newBaseTemplateId } : {}),
    },
    notes,
  };
}

// ── Credit cloning (for save-as-template) ────────────────────────────────────

/**
 * Deep-clone a Credit document into a new one so a built-in project can own
 * its own copy independent of the source user's credit. Returns the new saved
 * document plus an idMap that translates every source dept/role/entry `_id`
 * to the freshly-assigned one.
 *
 * The caller uses the idMap to remap:
 *   - override.targetId values (departmentOverrides / roleOverrides / entryOverrides)
 *   - renderManifest item.targetId values for itemType === 'role'
 * so the built-in project is internally consistent.
 *
 * Kept in this file so save-time cloning and apply-time remapping share the
 * same mental model of credit ↔ override symmetry.
 */
export async function cloneCreditForTemplate(
  sourceCreditDoc: any,
): Promise<{ credit: any; idMap: Map<string, string> }> {
  // Deferred require to avoid a circular import between this service and the
  // model. Also keeps this file test-friendly (helpers above are pure).
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { CreditModel } = require('../models/Credit.model') as { CreditModel: any };

  const src = typeof sourceCreditDoc.toObject === 'function'
    ? sourceCreditDoc.toObject()
    : JSON.parse(JSON.stringify(sourceCreditDoc));

  // Strip IDs at every level so Mongoose generates fresh ObjectIds on save.
  const cleaned: any = {
    departments: (src.departments ?? []).map((d: any) => ({
      name: d.name,
      order: d.order,
      roles: (d.roles ?? []).map((r: any) => ({
        itemType:      r.itemType,
        title:         r.title,
        order:         r.order,
        layoutType:    r.layoutType,
        textContent:   r.textContent,
        styleOverride: r.styleOverride,
        entries: (r.entries ?? []).map((e: any) => ({
          itemType:      e.itemType,
          name:          e.name,
          characterName: e.characterName,
          type:          e.type,
          imageUrl:      e.imageUrl,
          note:          e.note,
          flagged:       e.flagged,
          textContent:   e.textContent,
          styleOverride: e.styleOverride,
        })),
      })),
    })),
    status: src.status ?? 'completed',
    userId: undefined,
  };

  const newCredit = new CreditModel(cleaned);
  await newCredit.save();

  // Walk source + newCredit in parallel to build the idMap. Mongoose assigns
  // ObjectIds in insertion order, so positional traversal is stable.
  const idMap = new Map<string, string>();
  const srcDepts = src.departments ?? [];
  const newDepts = (newCredit.departments ?? []) as any[];
  for (let d = 0; d < srcDepts.length; d++) {
    const srcDept = srcDepts[d];
    const newDept = newDepts[d];
    if (!srcDept || !newDept) continue;
    if (srcDept._id) idMap.set(String(srcDept._id), String(newDept._id));

    const srcRoles = srcDept.roles ?? [];
    const newRoles = newDept.roles ?? [];
    for (let r = 0; r < srcRoles.length; r++) {
      const srcRole = srcRoles[r];
      const newRole = newRoles[r];
      if (!srcRole || !newRole) continue;
      if (srcRole._id) idMap.set(String(srcRole._id), String(newRole._id));

      const srcEntries = srcRole.entries ?? [];
      const newEntries = newRole.entries ?? [];
      for (let e = 0; e < srcEntries.length; e++) {
        const srcEntry = srcEntries[e];
        const newEntry = newEntries[e];
        if (!srcEntry || !newEntry) continue;
        if (srcEntry._id) idMap.set(String(srcEntry._id), String(newEntry._id));
      }
    }
  }

  return { credit: newCredit, idMap };
}

/**
 * Apply an idMap to an override array — replaces each override's `targetId`
 * with the mapped id. Overrides whose targetId isn't in the map are dropped
 * (defensive: shouldn't happen when caller controls both sides of the clone).
 */
export function remapOverridesById(
  overrides: ElementOverride[] | undefined,
  idMap: Map<string, string>,
): ElementOverride[] {
  if (!overrides?.length) return [];
  const out: ElementOverride[] = [];
  for (const ov of overrides) {
    const mapped = idMap.get(String(ov.targetId));
    if (!mapped) continue;
    out.push({ targetId: mapped, overrides: ov.overrides });
  }
  return out;
}

/**
 * Apply an idMap to every `renderManifest` `role`-type item's targetId across
 * a sequence array. Non-role items pass through unchanged. Role items whose
 * targetId isn't in the map are dropped from the manifest.
 */
export function remapSequenceManifestIds(
  sequences: VideoSequence[] | undefined,
  idMap: Map<string, string>,
): VideoSequence[] {
  if (!sequences?.length) return [];
  return sequences.map((seq) => {
    if (!seq.renderManifest?.length) return seq;
    const nextManifest = seq.renderManifest
      .map((item) => {
        if (item.itemType !== 'role') return item;
        const mapped = idMap.get(String(item.targetId));
        if (!mapped) return null;
        return { ...item, targetId: mapped };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    return { ...seq, renderManifest: nextManifest };
  });
}

// ── Structural prompt derivation ─────────────────────────────────────────────

interface SequenceSummary {
  type: string;
  label?: string;
  durationInSeconds: number;
  animationType?: string;
  manifestItems: number;
  heroSlots: number;             // rowVariant === 'hero' | 'hero-multiscript'
  rowGroups: Set<string>;        // distinct rowGroup labels
  isSelectiveScroll: boolean;
  splitPosition?: string;
  hasBackdrop: boolean;
  hasBorderOverlay: boolean;
  ornamentCount: number;
}

function summarizeSequence(seq: VideoSequence): SequenceSummary {
  const manifest = seq.renderManifest ?? [];
  const rowGroups = new Set<string>();
  let heroSlots = 0;
  for (const item of manifest) {
    if (item.rowGroup) rowGroups.add(item.rowGroup);
    if (item.rowVariant === 'hero' || item.rowVariant === 'hero-multiscript') heroSlots++;
  }
  return {
    type: seq.type,
    label: seq.label,
    durationInSeconds: seq.durationInSeconds,
    animationType: seq.sequenceOverrides?.animationType,
    manifestItems: manifest.length,
    heroSlots,
    rowGroups,
    isSelectiveScroll: Boolean(seq.isSelectiveScroll),
    splitPosition: seq.splitScreenConfig?.position,
    hasBackdrop: Boolean(seq.sequenceOverrides?.backdrop),
    hasBorderOverlay: Boolean(seq.sequenceOverrides?.borderOverlay),
    ornamentCount: seq.sequenceOverrides?.ornaments?.length ?? 0,
  };
}

function summarizeFreeElements(elements: FreeElement[] | undefined): string[] {
  if (!elements?.length) return [];
  const counts = new Map<string, number>();
  for (const el of elements) {
    counts.set(el.type, (counts.get(el.type) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([type, n]) => `${n}× ${type}`);
}

/**
 * Deterministic structural summary of a video composition, phrased as
 * author-intent guidance for the smart-apply agent. Used as the persisted
 * `applyPrompt` when a developer publishes without typing one, and by the
 * backfill script for existing built-in templates.
 *
 * Pure — no LLM call, no I/O. Describes what's actually in the composition
 * (sequence mix, hero rows, cinematic layers, animation feel, layout knobs)
 * so the agent has intent hints even without a human-typed prompt.
 */
export function deriveStructuralPrompt(
  video: Pick<VideoDeliverable, 'sequences' | 'freeElements'>,
  mergedTemplate: Partial<TemplateObject> | null | undefined,
): string {
  const sequences = video.sequences ?? [];
  const summaries = sequences.map(summarizeSequence);

  const typeCounts = new Map<string, number>();
  let totalDuration = 0;
  let totalHeroSlots = 0;
  let totalRowGroups = 0;
  let selectiveScrollCount = 0;
  let sequencesWithBackdrop = 0;
  let sequencesWithBorderOverlay = 0;
  let sequenceOrnaments = 0;
  const animationTypes = new Set<string>();
  const splitPositions = new Set<string>();

  for (const s of summaries) {
    typeCounts.set(s.type, (typeCounts.get(s.type) ?? 0) + 1);
    totalDuration += s.durationInSeconds;
    totalHeroSlots += s.heroSlots;
    totalRowGroups += s.rowGroups.size;
    if (s.isSelectiveScroll) selectiveScrollCount++;
    if (s.hasBackdrop) sequencesWithBackdrop++;
    if (s.hasBorderOverlay) sequencesWithBorderOverlay++;
    sequenceOrnaments += s.ornamentCount;
    if (s.animationType && s.animationType !== 'none') animationTypes.add(s.animationType);
    if (s.splitPosition) splitPositions.add(s.splitPosition);
  }

  const lines: string[] = [];

  // 1) Sequence composition
  const mixParts = Array.from(typeCounts.entries()).map(([t, n]) => `${n}× ${t}`);
  lines.push(
    `Composition: ${sequences.length} sequence${sequences.length === 1 ? '' : 's'}`
    + (mixParts.length ? ` (${mixParts.join(', ')})` : '')
    + `, ~${Math.round(totalDuration)}s total.`,
  );

  // 2) Sequence-by-sequence beat (up to first 6)
  if (summaries.length) {
    const beats = summaries.slice(0, 6).map((s, i) => {
      const parts: string[] = [`${i + 1}. ${s.type}`];
      if (s.label) parts.push(`"${s.label}"`);
      parts.push(`${Math.round(s.durationInSeconds)}s`);
      if (s.manifestItems > 0) parts.push(`${s.manifestItems} manifest item${s.manifestItems === 1 ? '' : 's'}`);
      if (s.heroSlots > 0) parts.push(`${s.heroSlots} hero slot${s.heroSlots === 1 ? '' : 's'}`);
      if (s.rowGroups.size > 0) parts.push(`${s.rowGroups.size} row-group${s.rowGroups.size === 1 ? '' : 's'}`);
      if (s.isSelectiveScroll) parts.push('selective scroll');
      if (s.splitPosition) parts.push(`split ${s.splitPosition}`);
      if (s.animationType && s.animationType !== 'none') parts.push(`animation: ${s.animationType}`);
      return parts.join(' — ');
    });
    lines.push('Beats:');
    for (const b of beats) lines.push(`  ${b}`);
    if (summaries.length > 6) lines.push(`  … (+${summaries.length - 6} more)`);
  }

  // 3) Structural pattern flags
  const patterns: string[] = [];
  if (totalHeroSlots > 0) patterns.push(`${totalHeroSlots} hero row${totalHeroSlots === 1 ? '' : 's'}`);
  if (totalRowGroups > 0) patterns.push(`${totalRowGroups} multi-column row-group${totalRowGroups === 1 ? '' : 's'}`);
  if (selectiveScrollCount > 0) patterns.push(`${selectiveScrollCount} selective scroll segment${selectiveScrollCount === 1 ? '' : 's'}`);
  if (splitPositions.size > 0) patterns.push(`split-screen positions: ${Array.from(splitPositions).join(', ')}`);
  if (patterns.length) lines.push(`Structural patterns: ${patterns.join('; ')}.`);

  // 4) Cinematic layers (template + per-sequence)
  const cinematic: string[] = [];
  if (mergedTemplate?.backdrop) cinematic.push('template-level backdrop');
  if (mergedTemplate?.borderOverlay) cinematic.push('template-level border overlay');
  if (mergedTemplate?.ornaments?.length) cinematic.push(`${mergedTemplate.ornaments.length} template ornament${mergedTemplate.ornaments.length === 1 ? '' : 's'}`);
  if (sequencesWithBackdrop > 0) cinematic.push(`${sequencesWithBackdrop} sequence${sequencesWithBackdrop === 1 ? '' : 's'} with per-scene backdrop`);
  if (sequencesWithBorderOverlay > 0) cinematic.push(`${sequencesWithBorderOverlay} sequence${sequencesWithBorderOverlay === 1 ? '' : 's'} with per-scene border overlay`);
  if (sequenceOrnaments > 0) cinematic.push(`${sequenceOrnaments} per-scene ornament${sequenceOrnaments === 1 ? '' : 's'}`);
  if (cinematic.length) lines.push(`Cinematic layers: ${cinematic.join('; ')}.`);

  // 5) Motion feel
  if (animationTypes.size > 0) {
    lines.push(`Animation feel: ${Array.from(animationTypes).join(', ')}.`);
  }
  if (mergedTemplate?.motion?.easing || mergedTemplate?.motion?.motionBlur || mergedTemplate?.motion?.edgeFadePercent) {
    const motionBits: string[] = [];
    if (mergedTemplate.motion.easing) motionBits.push(`easing=${mergedTemplate.motion.easing}`);
    if (mergedTemplate.motion.motionBlur) motionBits.push('motion blur on');
    if (mergedTemplate.motion.edgeFadePercent) motionBits.push(`edge fade ${mergedTemplate.motion.edgeFadePercent}%`);
    lines.push(`Motion config: ${motionBits.join(', ')}.`);
  }

  // 6) Free-element overlays
  const freeSummary = summarizeFreeElements(video.freeElements);
  if (freeSummary.length) lines.push(`Free-element overlays: ${freeSummary.join(', ')}.`);

  // 7) Layout knobs
  const layoutBits: string[] = [];
  if (mergedTemplate?.layout?.columns) layoutBits.push(`${mergedTemplate.layout.columns} column${mergedTemplate.layout.columns === 1 ? '' : 's'}`);
  if (mergedTemplate?.layout?.fps) layoutBits.push(`${mergedTemplate.layout.fps}fps`);
  if (mergedTemplate?.layout?.resolution) {
    const r = mergedTemplate.layout.resolution;
    layoutBits.push(`${r.width}×${r.height}`);
  }
  if (mergedTemplate?.layout?.characterPosition) layoutBits.push(`character on ${mergedTemplate.layout.characterPosition}`);
  if (mergedTemplate?.layout?.roleTitlePosition) layoutBits.push(`role title ${mergedTemplate.layout.roleTitlePosition}`);
  if (layoutBits.length) lines.push(`Layout: ${layoutBits.join(', ')}.`);

  // 8) One-line intent summary phrased as guidance
  const intent: string[] = [];
  if (totalHeroSlots > 0 && typeCounts.get('scroll')) {
    intent.push('Preserve the hero-slot intro pattern before the dense scroll tail.');
  } else if (totalHeroSlots > 0) {
    intent.push('Preserve the hero-slot spotlight arrangement.');
  } else if (typeCounts.get('card') || typeCounts.get('opening-card') || typeCounts.get('name-card') || typeCounts.get('end-card')) {
    intent.push('Preserve the card-driven pacing; keep card durations close to the source.');
  } else if (typeCounts.get('scroll')) {
    intent.push('Keep the scroll-driven flow; retarget manifest items to user roles by name where possible.');
  }
  if (splitPositions.size > 0) {
    intent.push(`Retain split-screen framing (${Array.from(splitPositions).join(', ')}).`);
  }
  if (cinematic.length) {
    intent.push('Do not drop the cinematic backdrop/overlay/ornament layering — it is core to this template.');
  }
  if (intent.length) {
    lines.push('');
    lines.push(`Author intent: ${intent.join(' ')}`);
  }

  return lines.join('\n');
}

/** Build a compact human-readable briefing string from the remap notes, for the agent's prompt. */
export function formatRemapBriefing(notes: RemapNotes): string {
  const lines: string[] = [];
  lines.push(`Deterministic remap results: matched ${notes.matchedDepartments} depts, ${notes.matchedRoles} roles, ${notes.matchedEntries} entries.`);
  if (notes.positionalFills.length) {
    lines.push(`Positional slot fills (template's structural rowGroups / hero variants preserved by filling with user roles in order):`);
    for (const fill of notes.positionalFills) lines.push(`  - ${fill}`);
  }
  if (notes.droppedRoleOverrides.length) {
    lines.push(`Dropped role overrides (no matching role in user credits): ${notes.droppedRoleOverrides.join('; ')}`);
  }
  if (notes.droppedEntryOverrides.length) {
    lines.push(`Dropped entry overrides: ${notes.droppedEntryOverrides.slice(0, 20).join('; ')}${notes.droppedEntryOverrides.length > 20 ? ` (+${notes.droppedEntryOverrides.length - 20} more)` : ''}`);
  }
  if (notes.droppedDepartmentOverrides.length) {
    lines.push(`Dropped department overrides: ${notes.droppedDepartmentOverrides.join('; ')}`);
  }
  if (notes.droppedManifestRoles.length) {
    lines.push(`Dropped non-structural manifest items (source role not in user credits, item had no rowGroup/rowVariant): ${notes.droppedManifestRoles.join('; ')}`);
  }
  if (notes.extraUserRoles.length) {
    lines.push(`Extra user roles not consumed by any template slot — append them to the LAST scroll segment so nothing is lost: ${notes.extraUserRoles.slice(0, 30).join('; ')}${notes.extraUserRoles.length > 30 ? ` (+${notes.extraUserRoles.length - 30} more)` : ''}`);
  }
  return lines.join('\n');
}
