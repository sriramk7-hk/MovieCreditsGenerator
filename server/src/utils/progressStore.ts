/**
 * In-memory store for the latest progress of each render job.
 * Shared by the QueueEvents bridge (writer) and the socket join handler (reader)
 * without creating a circular dependency.
 */

export interface JobProgressEntry {
  progress: number;               // 0-100
  message: string;
  status: 'active' | 'completed' | 'failed';
  outputUrl?: string;             // render jobs
  parseResult?: unknown;          // parse jobs
  error?: string;
  updatedAt: number;              // Date.now()
}

const store = new Map<string, JobProgressEntry>();

/** Write (only advances monotonically for 'active' status). */
export function setJobProgress(jobId: string, entry: JobProgressEntry): void {
  const existing = store.get(jobId);
  // Never go backwards for active jobs
  if (existing && entry.status === 'active' && entry.progress < existing.progress) return;
  store.set(jobId, entry);
}

/** Read current progress for a job, or null if unknown. */
export function getJobProgress(jobId: string): JobProgressEntry | null {
  return store.get(jobId) ?? null;
}

/** Prune entries older than 2 hours to avoid unbounded memory growth. */
setInterval(() => {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [id, entry] of store) {
    if (entry.updatedAt < cutoff) store.delete(id);
  }
}, 30 * 60 * 1000);
