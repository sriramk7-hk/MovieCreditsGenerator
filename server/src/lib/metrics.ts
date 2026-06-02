import { Registry, collectDefaultMetrics, Counter, Gauge } from 'prom-client';
import { parseQueue, renderChunkQueue, renderAssembleQueue } from '../services/render.service';

export const METRICS_ENABLED = process.env.METRICS_ENABLED !== 'false';

export const registry = new Registry();
collectDefaultMetrics({ register: registry });

export const aiParseRequestsTotal = new Counter({
  name: 'mcg_ai_parse_requests_total',
  help: 'AI parse requests by status and file type',
  labelNames: ['status', 'file_type'] as const,
  registers: [registry],
});

export const renderJobsTotal = new Counter({
  name: 'mcg_render_jobs_total',
  help: 'Render jobs enqueued by status, plan, and codec',
  labelNames: ['status', 'plan', 'codec'] as const,
  registers: [registry],
});

function queueGauge(name: string, help: string) {
  return new Gauge({ name, help, labelNames: ['queue'] as const, registers: [registry] });
}

export const queueActive    = queueGauge('mcg_queue_jobs_active',    'Active jobs per queue');
export const queueWaiting   = queueGauge('mcg_queue_jobs_waiting',   'Waiting jobs per queue');
export const queueFailed    = queueGauge('mcg_queue_jobs_failed',    'Failed jobs per queue');
export const queueDelayed   = queueGauge('mcg_queue_jobs_delayed',   'Delayed jobs per queue');
export const queueCompleted = queueGauge('mcg_queue_jobs_completed', 'Completed jobs in queue (recent window)');

const QUEUES = [
  { name: 'parse',           q: parseQueue          },
  { name: 'render-chunks',   q: renderChunkQueue    },
  { name: 'render-assemble', q: renderAssembleQueue },
] as const;

export function startQueueStatsCollector(intervalMs = 15_000): NodeJS.Timeout {
  return setInterval(async () => {
    await Promise.allSettled(
      QUEUES.map(async ({ name, q }) => {
        const [active, waiting, failed, delayed, completed] = await Promise.all([
          q.getActiveCount(),
          q.getWaitingCount(),
          q.getFailedCount(),
          q.getDelayedCount(),
          q.getCompletedCount(),
        ]);
        queueActive.set({ queue: name }, active);
        queueWaiting.set({ queue: name }, waiting);
        queueFailed.set({ queue: name }, failed);
        queueDelayed.set({ queue: name }, delayed);
        queueCompleted.set({ queue: name }, completed);
      })
    );
  }, intervalMs);
}
