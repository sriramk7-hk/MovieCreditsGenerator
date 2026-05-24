import { Queue, FlowProducer } from 'bullmq';
import { redisConnectionOptions } from '../utils/redis';
import {
  ParseJobData,
  RenderJobData,
  RenderChunkJobData,
  RenderAssembleJobData
} from '../types/job.types';
import { CreditModel } from '../models/Credit.model';
import { TemplateModel } from '../models/Template.model';
import { ProjectModel } from '../models/Project.model';
import { DEFAULT_TEMPLATE, TemplateObject } from '../types/template.types';
import { mergeTemplate } from '@shared/utils/mergeTemplate';
import { calculateLayout, calculateSequenceLayout } from './layout.service';

// ---- BullMQ Queues ----
export const parseQueue = new Queue<ParseJobData>('parse', {
  connection: redisConnectionOptions,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: { count: 50 },
    removeOnFail: { count: 20 },
  },
});

export const renderChunkQueue = new Queue<RenderChunkJobData>('render-chunks', {
  connection: redisConnectionOptions,
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: 'fixed', delay: 5000 },
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 50 },
  },
});

export const renderAssembleQueue = new Queue<RenderAssembleJobData>('render-assemble', {
  connection: redisConnectionOptions,
  defaultJobOptions: {
    attempts: 1, // Only try once, if it fails something is wrong with FFmpeg
    removeOnComplete: { count: 20 },
    removeOnFail: { count: 20 },
  },
});

// ---- Flow Producer ----
export const flowProducer = new FlowProducer({ connection: redisConnectionOptions });

// Prevent unhandled 'error' events from crashing the process on Redis disconnects.
// BullMQ creates an internal connection per Queue/FlowProducer; each can emit errors
// independently of the shared redisClient in utils/redis.ts.
parseQueue.on('error', (err) => console.error('❌ [parseQueue] error:', err.message));
renderChunkQueue.on('error', (err) => console.error('❌ [renderChunkQueue] error:', err.message));
renderAssembleQueue.on('error', (err) => console.error('❌ [renderAssembleQueue] error:', err.message));
flowProducer.on('error', (err) => console.error('❌ [flowProducer] error:', err.message));

// ---- Enqueue Helpers ----
export async function enqueueParseJob(data: ParseJobData, plan: 'free' | 'basic' | 'pro'): Promise<string> {
  const priority = plan === 'pro' ? 1 : plan === 'basic' ? 10 : 20;
  const jobName = `parse:${data.fileName}`;
  const job = await parseQueue.add(jobName, data, { priority });
  return job.id ?? jobName;
}

/**
 * Enqueue a rendering flow using BullMQ Parent-Child relationships.
 */
export async function enqueueRenderJob(data: RenderJobData, plan: 'free' | 'basic' | 'pro'): Promise<string> {
  const { projectId, videoId, creditId, templateId } = data;

  // 1. Fetch data for layout calculation
  const [project, dbTemplate] = await Promise.all([
    ProjectModel.findById(projectId).populate('creditId'),
    templateId !== 'default' ? TemplateModel.findById(templateId) : null,
  ]);

  if (!project) throw new Error(`Project ${projectId} not found`);

  const video = (project.videos as any).id(videoId);
  if (!video) throw new Error(`Video ${videoId} not found`);

  const credit = project.creditId as any;

  const baseTemplate = dbTemplate?.toObject() ?? {
    ...DEFAULT_TEMPLATE,
    id: 'default',
  };

  const template = mergeTemplate(baseTemplate as unknown as TemplateObject, video.templateModifications);

  // 2. Calculate Layout — sequence mode uses sum of segment durations,
  //    legacy mode uses credit-roll height to derive duration.
  const hasSequences = Array.isArray(video.sequences) && video.sequences.length > 0;
  const layout = hasSequences
    ? calculateSequenceLayout(video.sequences, template.layout.fps)
    : calculateLayout(
        credit.toObject() as any,
        template,
        undefined,
        {
          department: video.departmentOverrides,
          role: video.roleOverrides,
          entry: video.entryOverrides,
        }
      );

  const chunkDurationFrames = Math.ceil(
    layout.chunkDurationSeconds * template.layout.fps
  );

  const parentId = `assemble:${creditId}:${Date.now()}`;

  // 3. Build Children (Chunks)
  const children = [];
  for (let i = 0; i < layout.chunkCount; i++) {
    const startFrame = i * chunkDurationFrames;
    const endFrame = Math.min(startFrame + chunkDurationFrames - 1, layout.totalFrames - 1);

    children.push({
      name: `chunk:${creditId}:${i}`,
      queueName: 'render-chunks',
      data: {
        ...data,
        startFrame,
        endFrame,
        chunkIndex: i,
        totalChunks: layout.chunkCount,
        totalDurationFrames: layout.totalFrames,
        totalHeightPx: layout.totalHeightPx,
        parentId,
      } as RenderChunkJobData,
      opts: {
        priority: plan === 'pro' ? 1 : plan === 'basic' ? 10 : 20,
        removeOnComplete: true,
        failParentOnFailure: true,
      }
    });
  }

  // 4. Create the Flow with Parent (Assembler)
  console.log(`🌊 Creating flow for credit ${creditId} with ${layout.chunkCount} chunks. Parent ID: ${parentId}`);
  const flow = await flowProducer.add({
    name: `assemble:${creditId}`,
    queueName: 'render-assemble',
    data: {
      ...data,
      totalChunks: layout.chunkCount,
      totalDurationFrames: layout.totalFrames,
      totalHeightPx: layout.totalHeightPx,
    } as RenderAssembleJobData,
    opts: { jobId: parentId },
    children,
  });

  return flow.job.id ?? creditId;
}
