import '../config';
import { Worker, Job } from 'bullmq';
import path from 'path';
import { Redis } from 'ioredis';
import fs from 'fs';
import DB from '../utils/db';
import { CreditModel } from '../models/Credit.model';
import { TemplateModel } from '../models/Template.model';
import { RenderJobData, JobStatus, JobType, RenderChunk } from '../types/job.types';
import { DEFAULT_TEMPLATE } from '../types/template.types';
import { calculateLayout } from '../services/layout.service';

const connection = new Redis({
  host: process.env.REDIS_HOST ?? 'localhost',
  port: Number(process.env.REDIS_PORT ?? 6379),
  password: process.env.REDIS_PASSWORD,
  maxRetriesPerRequest: null,
});

const outputDir = process.env.OUTPUT_DIR ?? './output';
if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

const worker = new Worker<RenderJobData>(
  'render',
  async (job: Job<RenderJobData>) => {
    const { creditId, templateId, outputFormat, codec, resolution, userId } = job.data;

    await job.updateProgress(5);

    // 1. Fetch credit and template
    const [credit, dbTemplate] = await Promise.all([
      CreditModel.findById(creditId),
      templateId !== 'default' ? TemplateModel.findById(templateId) : null,
    ]);

    if (!credit) throw new Error(`Credit ${creditId} not found`);

    const template = dbTemplate?.toObject() ?? {
      ...DEFAULT_TEMPLATE,
      id: 'default',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await job.updateProgress(10);

    // 2. Calculate layout
    const layout = calculateLayout(credit.toObject() as Parameters<typeof calculateLayout>[0], template as Parameters<typeof calculateLayout>[1]);

    // 3. Split into chunks for distributed rendering
    const chunkDurationFrames = Math.ceil(
      Number(process.env.RENDER_CHUNK_DURATION_SECONDS ?? 60) * template.layout.fps
    );
    const chunks: RenderChunk[] = [];

    for (let i = 0; i < layout.chunkCount; i++) {
      const startFrame = i * chunkDurationFrames;
      const endFrame = Math.min(startFrame + chunkDurationFrames, layout.totalFrames);
      chunks.push({ index: i, startFrame, endFrame, status: JobStatus.WAITING });
    }

    // 4. Simulate rendering chunks (replace with actual @remotion/renderer calls)
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      chunk.status = JobStatus.ACTIVE;
      const progress = Math.round(10 + (i / chunks.length) * 80);
      await job.updateProgress(progress);

      console.log(`[RenderWorker] Rendering chunk ${i + 1}/${chunks.length} (frames ${chunk.startFrame}–${chunk.endFrame})`);

      // === Remotion rendering would go here ===
      // const { bundle } = await import('@remotion/bundler');
      // const { renderMedia, selectComposition } = await import('@remotion/renderer');
      // const bundleLocation = await bundle({ entryPoint: '../render-engine/src/Root.tsx' });
      // const composition = await selectComposition({ serveUrl: bundleLocation, id: 'CreditsRoll', inputProps: { creditId, templateId } });
      // await renderMedia({ composition, serveUrl: bundleLocation, codec: 'h264', outputLocation: chunkPath });

      // Simulate processing time (remove in production)
      await new Promise((resolve) => setTimeout(resolve, 500));

      const chunkPath = path.join(outputDir, `${creditId}_chunk_${i}.${outputFormat}`);
      chunk.outputPath = chunkPath;
      chunk.status = JobStatus.COMPLETED;
    }

    await job.updateProgress(95);

    // 5. Concatenate chunks with FFmpeg (simulate)
    const finalOutputPath = path.join(outputDir, `${creditId}_final.${outputFormat}`);
    console.log(`[RenderWorker] Concatenating ${chunks.length} chunks → ${finalOutputPath}`);

    // === FFmpeg concatenation would go here ===
    // const { execSync } = require('child_process');
    // const fileList = chunks.map(c => `file '${c.outputPath}'`).join('\n');
    // fs.writeFileSync(`${outputDir}/concat_${creditId}.txt`, fileList);
    // execSync(`ffmpeg -f concat -safe 0 -i ${outputDir}/concat_${creditId}.txt -c copy ${finalOutputPath}`);

    await job.updateProgress(100);

    const outputUrl = `/output/${creditId}_final.${outputFormat}`;
    return { creditId, outputUrl, chunks, layout };
  },
  { connection, concurrency: 1 }
);

worker.on('completed', (job) => {
  console.log(`✅ [RenderWorker] Job ${job.id} completed`);
});
worker.on('failed', (job, err) => {
  console.error(`❌ [RenderWorker] Job ${job?.id} failed:`, err.message);
});
worker.on('progress', (job, progress) => {
  console.log(`📊 [RenderWorker] Job ${job.id} progress: ${progress}%`);
});

// Connect to MongoDB
DB.init((err) => {
  if (err) {
    console.error('❌ [RenderWorker] MongoDB connection failed:', err);
    process.exit(1);
  }
  console.log('✅ [RenderWorker] MongoDB connected');
});

console.log('🎬 Render worker started, waiting for jobs...');
