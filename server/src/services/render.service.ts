import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { ParseJobData, RenderJobData } from '../types/job.types';

// ---- Redis Connection ----
export const redis = new Redis({
  host: process.env.REDIS_HOST ?? 'localhost',
  port: Number(process.env.REDIS_PORT ?? 6379),
  password: process.env.REDIS_PASSWORD,
  maxRetriesPerRequest: null, // Required by BullMQ
});

redis.on('connect', () => console.log('✅ Redis connected'));
redis.on('error', (err) => console.error('❌ Redis error:', err));

// ---- BullMQ Queues ----
export const parseQueue = new Queue<ParseJobData>('parse', {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: { count: 50 },
    removeOnFail: { count: 20 },
  },
});

export const renderQueue = new Queue<RenderJobData>('render', {
  connection: redis,
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: 'fixed', delay: 5000 },
    removeOnComplete: { count: 20 },
    removeOnFail: { count: 10 },
  },
});

// ---- Enqueue Helpers ----
export async function enqueueParseJob(data: ParseJobData, plan: 'basic' | 'pro'): Promise<string> {
  const priority = plan === 'pro' ? 1 : 10; // Lower number = higher priority in BullMQ
  const job = await parseQueue.add(`parse:${data.creditId}`, data, { priority });
  return job.id ?? data.creditId;
}

export async function enqueueRenderJob(data: RenderJobData, plan: 'basic' | 'pro'): Promise<string> {
  const priority = plan === 'pro' ? 1 : 10;
  const job = await renderQueue.add(`render:${data.creditId}`, data, { priority });
  return job.id ?? data.creditId;
}
