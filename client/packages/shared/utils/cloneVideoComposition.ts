import type {
  VideoDeliverable,
  VideoSequence,
  FreeElement,
  CardTextElement,
  ManifestItem,
} from '../types/project.types';

type ClonedComposition = Pick<
  VideoDeliverable,
  'sequences' | 'freeElements' | 'layerOrder' | 'templateModifications'
> & {
  baseTemplateId?: VideoDeliverable['baseTemplateId'];
};

interface CloneOptions {
  newBaseTemplateId?: string;
  /**
   * When true (default), every id in sequences/freeElements/card sub-elements/ornaments
   * is replaced with a fresh UUID and layerOrder is remapped. Set false only for a
   * structural deep-copy where you need to preserve ids (rare).
   */
  regenerateIds?: boolean;
  /**
   * When true, drop credit-linked references (renderManifest targetIds, card text roleIds).
   * These reference the source project's credit schema and cannot survive being applied
   * to a different project. Default: true.
   */
  resetCreditReferences?: boolean;
}

function newId(): string {
  const g = globalThis as { crypto?: { randomUUID?: () => string } };
  if (g.crypto?.randomUUID) return g.crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function cloneCardTextElements(
  els: CardTextElement[] | undefined,
  idMap: Map<string, string>,
  resetCreditRefs: boolean,
): CardTextElement[] | undefined {
  if (!els) return els;
  return els.map((el) => {
    const nextId = newId();
    if (el.id) idMap.set(el.id, nextId);
    return {
      ...el,
      id: nextId,
      roleId: resetCreditRefs ? '' : el.roleId,
    };
  });
}

function cloneFreeElements(
  els: FreeElement[] | undefined,
  idMap: Map<string, string>,
): FreeElement[] | undefined {
  if (!els) return els;
  return els.map((el) => {
    const nextId = newId();
    if (el.id) idMap.set(el.id, nextId);
    return { ...el, id: nextId };
  });
}

function cloneManifest(
  manifest: ManifestItem[] | undefined,
  resetCreditRefs: boolean,
): ManifestItem[] | undefined {
  if (!manifest) return manifest;
  if (!resetCreditRefs) return manifest.map((m) => ({ ...m }));
  // Role-typed manifest items reference the source project's credit schema and
  // cannot survive being applied to a different project. Empty targetIds also
  // fail ProjectModel schema validation. Drop them; keep only items with their
  // own generated identifiers (text-block, image) whose targetId is still valid.
  const kept = manifest.filter((m) => m.itemType !== 'role' && m.targetId);
  return kept.length ? kept.map((m) => ({ ...m })) : undefined;
}

function cloneSequences(
  seqs: VideoSequence[] | undefined,
  idMap: Map<string, string>,
  resetCreditRefs: boolean,
): VideoSequence[] | undefined {
  if (!seqs) return seqs;
  return seqs.map((seq) => {
    const nextId = newId();
    if (seq.id) idMap.set(seq.id, nextId);
    const overrides = seq.sequenceOverrides
      ? {
          ...seq.sequenceOverrides,
          textElements: cloneCardTextElements(
            seq.sequenceOverrides.textElements,
            idMap,
            resetCreditRefs,
          ),
          freeElements: cloneFreeElements(seq.sequenceOverrides.freeElements, idMap),
        }
      : seq.sequenceOverrides;
    const nextManifest = cloneManifest(seq.renderManifest, resetCreditRefs);
    // If the selective-scroll manifest was cleared because all its items referenced
    // dead role IDs, turn off selective scroll so the sequence renders normally.
    const disableSelective =
      resetCreditRefs && seq.isSelectiveScroll && seq.renderManifest?.length && !nextManifest;
    return {
      ...seq,
      id: nextId,
      targetEntryId: resetCreditRefs ? undefined : seq.targetEntryId,
      sequenceOverrides: overrides,
      renderManifest: nextManifest,
      ...(disableSelective ? { isSelectiveScroll: false } : {}),
    };
  });
}

function remapLayerOrder(
  layerOrder: VideoDeliverable['layerOrder'] | string[] | undefined,
  idMap: Map<string, string>,
): string[][] | undefined {
  if (!layerOrder) return layerOrder as undefined;
  const remap = (id: string): string => (id === 'sequences' ? id : idMap.get(id) ?? id);

  const first = (layerOrder as unknown[])[0];
  if (Array.isArray(first)) {
    return (layerOrder as string[][]).map((row) => row.map(remap));
  }
  // Legacy flat string[] — wrap each id as its own row for the new nested shape.
  return (layerOrder as string[]).map((id) => [remap(id)]);
}

function cloneTemplateModifications(
  mods: VideoDeliverable['templateModifications'] | undefined,
): VideoDeliverable['templateModifications'] {
  if (!mods) return {};
  const cloned: any = JSON.parse(JSON.stringify(mods));
  if (Array.isArray(cloned.ornaments)) {
    cloned.ornaments = cloned.ornaments.map((o: any) => ({ ...o, id: newId() }));
  }
  return cloned;
}

/**
 * Clone a video deliverable's compositional pieces with fresh IDs so it can be
 * applied to a different project (or reused as a built-in template). Preserves
 * the sequence/free-element/layer structure and remaps layerOrder to the new IDs.
 * Drops credit-linked references (renderManifest targetIds, card text roleIds)
 * unless resetCreditReferences is explicitly false.
 */
export function cloneVideoComposition(
  video: Pick<
    VideoDeliverable,
    'sequences' | 'freeElements' | 'layerOrder' | 'templateModifications'
  > & { baseTemplateId?: VideoDeliverable['baseTemplateId'] },
  opts: CloneOptions = {},
): ClonedComposition {
  const { newBaseTemplateId, regenerateIds = true, resetCreditReferences = true } = opts;

  if (!regenerateIds) {
    return {
      sequences: video.sequences ? JSON.parse(JSON.stringify(video.sequences)) : [],
      freeElements: video.freeElements ? JSON.parse(JSON.stringify(video.freeElements)) : [],
      layerOrder: video.layerOrder ? JSON.parse(JSON.stringify(video.layerOrder)) : [],
      templateModifications: cloneTemplateModifications(video.templateModifications),
      ...(newBaseTemplateId ? { baseTemplateId: newBaseTemplateId } : {}),
    };
  }

  const idMap = new Map<string, string>();
  const sequences = cloneSequences(video.sequences, idMap, resetCreditReferences) ?? [];
  const freeElements = cloneFreeElements(video.freeElements, idMap) ?? [];
  const layerOrder = remapLayerOrder(video.layerOrder as any, idMap) ?? [];
  const templateModifications = cloneTemplateModifications(video.templateModifications);

  return {
    sequences,
    freeElements,
    layerOrder,
    templateModifications,
    ...(newBaseTemplateId ? { baseTemplateId: newBaseTemplateId } : {}),
  };
}
