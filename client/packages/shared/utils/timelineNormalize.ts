import type { VideoDeliverable, VideoSequence, FreeElement } from '../types/project.types';

// Idempotent normalisation of a VideoDeliverable to the unified timeline model:
//   1. Every sequence has an explicit `startTime` (legacy sequential data gets
//      cumulative-sum start times in current array order).
//   2. `layerOrder` is a nested `string[][]` — each inner array is one layer row
//      whose items share the same z-position. Row order controls z (index 0 = top).
//
//      Legacy compatibility (converted here on read):
//        - Flat `string[]` (old shape) → each id wrapped as its own row `[[id]]`.
//        - `'sequences'` marker anywhere in legacy data → expanded into per-sequence rows.
//        - Missing ids → appended as new single-item rows at the bottom.
//
// Mutates the video in place and also returns it for chaining. Safe to call on
// already-normalised videos — no-op after the first pass.
export function normalizeVideoTimeline(video: VideoDeliverable): VideoDeliverable {
  if (!video) return video;

  const sequences: VideoSequence[] = video.sequences ?? [];
  const freeElements: FreeElement[] = video.freeElements ?? [];

  // 1. Fill missing startTime values sequentially.
  let cursor = 0;
  for (const seq of sequences) {
    if (typeof seq.startTime !== 'number' || Number.isNaN(seq.startTime)) {
      seq.startTime = cursor;
    }
    cursor = Math.max(cursor, seq.startTime + (seq.durationInSeconds ?? 0));
  }

  // 2. Convert layerOrder to nested rows (string[][]) and expand legacy markers.
  const raw: any = video.layerOrder;
  const seqIds = sequences.map(s => s.id);
  const freeIds = freeElements.map(e => e.id);

  const rows: string[][] = [];
  const seen = new Set<string>();

  function pushRow(items: string[]) {
    const cleaned: string[] = [];
    for (const id of items) {
      if (id === 'sequences') {
        // legacy: expand into per-sequence rows inline
        for (const sid of seqIds) if (!seen.has(sid)) { rows.push([sid]); seen.add(sid); }
        continue;
      }
      if (!seen.has(id)) { cleaned.push(id); seen.add(id); }
    }
    if (cleaned.length) rows.push(cleaned);
  }

  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (Array.isArray(entry)) {
        // Already nested — preserve as one row
        pushRow(entry as string[]);
      } else if (typeof entry === 'string') {
        // Legacy flat: each id becomes its own row (or expands if 'sequences')
        pushRow([entry]);
      }
    }
  }

  // 3. Append any sequence/element IDs that never appeared, each as its own new row.
  for (const id of seqIds) if (!seen.has(id)) { rows.push([id]); seen.add(id); }
  for (const id of freeIds) if (!seen.has(id)) { rows.push([id]); seen.add(id); }

  video.layerOrder = rows;
  return video;
}

// Total video duration in seconds — max(startTime + duration) across sequences
// AND overlays. Sequences without startTime are treated as sequential (fallback
// for callers that skip normalisation).
export function computeTimelineDuration(video: VideoDeliverable): number {
  let max = 0;
  let cursor = 0;
  for (const seq of video.sequences ?? []) {
    const start = typeof seq.startTime === 'number' ? seq.startTime : cursor;
    const end = start + (seq.durationInSeconds ?? 0);
    if (end > max) max = end;
    cursor = Math.max(cursor, end);
  }
  for (const el of video.freeElements ?? []) {
    if (typeof el.startTime !== 'number' || typeof el.durationInSeconds !== 'number') continue;
    const end = el.startTime + el.durationInSeconds;
    if (end > max) max = end;
  }
  return max;
}
