import '../config';
import { Worker, Job } from 'bullmq';
import path from 'path';
import fs from 'fs';
import mongoose from 'mongoose';
import DB from '../utils/db';
import { redisConnectionOptions } from '../utils/redis';
import { incrementUsage, updateStorageUsed } from '../utils/entitlements';
import { uploadToR2 } from '../utils/r2Upload';
import { distAwarePath } from '../utils/paths';
import { createWorkerMetricsServer } from '../lib/workerMetrics';

if (process.env.METRICS_ENABLED !== 'false') {
  createWorkerMetricsServer(Number(process.env.RENDER_WORKER_METRICS_PORT ?? 9092), 'RenderWorker');
}

// Explicitly import models to ensure they are registered with Mongoose
import { CreditModel, TemplateModel, ProjectModel } from '../models';

import { RenderChunkJobData, RenderAssembleJobData, JobStatus, RenderJobData } from '../types/job.types';
import { DEFAULT_TEMPLATE, TemplateObject } from '../types/template.types';
import { mergeTemplate } from '@shared/utils/mergeTemplate';
import { normalizeVideoTimeline } from '@shared/utils/timelineNormalize';
import { calculateLayout, calculateSequenceLayout } from '../services/layout.service';

import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { execSync } from 'child_process';

import dotenv from 'dotenv';
dotenv.config();

const outputDir = process.env.OUTPUT_DIR ?? './output';
if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

// --- Pre-bundle the Remotion project once at startup (with lock) ---
const projectRoot = distAwarePath(__dirname, '../../../', '../../../../../');

const entryPoint = process.env.RENDER_ENGINE_ENTRY ??
  path.join(projectRoot, 'server/render-engine/src/Root.tsx');
const sharedPackagesPath = process.env.SHARED_PACKAGES_PATH ??
  path.join(projectRoot, 'client/packages/shared');

let bundlePromise: Promise<string> | null = null;

async function ensureBundle() {
  if (bundlePromise) return bundlePromise;

  bundlePromise = (async () => {
    console.log('📦 [RenderWorker] Bundling cinematic assets...', { entryPoint, sharedPackagesPath });
    return await bundle({
      entryPoint,
      onProgress: (p: any) => {
        // Only log every 10% to keep logs clean
        if (Math.round(p * 100) % 10 === 0) {
          console.log(`Bundling: ${Math.round(p * 100)}%`);
        }
      },
      webpackOverride: (config: any) => ({
        ...config,
        cache: false,
        resolve: {
          ...config.resolve,
          alias: {
            ...(config.resolve?.alias || {}),
            '@shared': sharedPackagesPath,
          },
        },
      }),
    } as any);
  })();

  return bundlePromise;
}

// ==========================================
// 1. CHUNK WORKER
// ==========================================
const chunkWorker = new Worker<RenderChunkJobData>(
  'render-chunks',
  async (job: Job<RenderChunkJobData>) => {
    const {
      projectId, videoId, creditId, templateId, outputFormat, codec,
      startFrame, endFrame, chunkIndex, totalChunks, parentId,
      totalDurationFrames,
    } = job.data;

    console.log(`👷 [ChunkWorker] Processing chunk ${chunkIndex + 1}/${totalChunks} for job ${job.id}`);


    const [project, dbTemplate] = await Promise.all([
      ProjectModel.findById(projectId).populate('creditId'),
      templateId !== 'default' ? TemplateModel.findById(templateId) : null,
    ]);
    if (!project) throw new Error(`Project ${projectId} not found`);

    const video = (project.videos as any).id(videoId);
    if (!video) throw new Error(`Video ${videoId} not found`);

    // Ensure sequences have explicit startTime and layerOrder is fully expanded.
    // This runs on a Mongoose subdocument in memory — mutations here don't persist.
    normalizeVideoTimeline(video as any);

    const credit = project.creditId as any;

    // 2. Resolve Template with Style Precedence:
    // modifications (video.templateModifications) > base (template)
    let baseTemplate = (dbTemplate?.toObject() as any) || {
      ...DEFAULT_TEMPLATE,
      id: 'default',
    };

    const template = mergeTemplate(baseTemplate as unknown as TemplateObject, video.templateModifications);

    // 3. Ensure bundle is ready
    const currentBundle = await ensureBundle();

    // 4. Calculate Layout (sequence mode or legacy single-composition mode)
    const hasSequences = Array.isArray(video.sequences) && video.sequences.length > 0;
    const layout = hasSequences
      ? calculateSequenceLayout(video.sequences, template.layout.fps, video.freeElements)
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

    const chunkPath = path.join(outputDir, `${videoId}_chunk_${chunkIndex}.${outputFormat}`);

    // Announce chunk start (5% setup + proportional chunk offset)
    const totalFrames = totalDurationFrames ?? (endFrame + 1);
    const initialPct = Math.round(5 + 90 * (startFrame / totalFrames));
    await job.updateProgress({
      progress: initialPct,
      message: `🎥 Rendering chunk ${chunkIndex + 1}/${totalChunks} (frames ${startFrame}–${endFrame})…`,
      parentId,
    });

    const compositionId = 'SequenceTimeline';

    const browserpath = process.env.REMOTION_BROWSER_PATH

    const composition = await selectComposition({
      serveUrl: currentBundle,
      id: compositionId,
      inputProps: {
        creditId,
        templateId,
        departments: credit.departments,
        template,
        totalHeightPx: layout.totalHeightPx,
        scrollSpeed: layout.effectivePps,
        columns: layout.columns,
        fps: template.layout.fps,
        sequences: hasSequences ? video.sequences : undefined,
        departmentOverrides: video.departmentOverrides,
        roleOverrides: video.roleOverrides,
        entryOverrides: video.entryOverrides,
        freeElements: video.freeElements,
        layerOrder: video.layerOrder,
      },
      browserExecutable: browserpath,
    });

    // Throttle: emit at most once every 1.5 s to avoid flooding Redis
    let lastEmitAt = 0;

    await renderMedia({
      composition,
      serveUrl: currentBundle,
      codec: (codec === 'prores422' || codec === 'prores4444') ? 'prores' : codec as any,
      outputLocation: chunkPath,
      frameRange: [startFrame, endFrame],
      scale: job.data.scale ?? 1,
      pixelFormat: codec === 'prores4444' ? 'yuva444p10le' : 'yuv420p',
      browserExecutable: browserpath,
      chromiumOptions: { disableWebSecurity: true },
      onProgress: ({ renderedFrames }) => {
        const now = Date.now();
        if (now - lastEmitAt < 1500) return;
        lastEmitAt = now;

        // Map absolute frame position to 5–95 % overall
        const absoluteFrame = startFrame + renderedFrames;
        const pct = Math.min(95, Math.round(5 + 90 * (absoluteFrame / totalFrames)));
        const framesInChunk = endFrame - startFrame + 1;

        job.updateProgress({
          progress: pct,
          message: `🎥 Chunk ${chunkIndex + 1}/${totalChunks} · ${renderedFrames}/${framesInChunk} frames`,
          parentId,
        }).catch(() => { /* fire-and-forget */ });
      },
    });

    return { chunkPath, chunkIndex };
  },
  {
    connection: redisConnectionOptions,
    concurrency: 2, // Distributed flows allow higher concurrency!
    lockDuration: 300000
  }
);

// ==========================================
// 2. ASSEMBLER WORKER
// ==========================================
const assemblerWorker = new Worker<RenderAssembleJobData>(
  'render-assemble',
  async (job: Job<RenderAssembleJobData>) => {
    const { projectId, videoId, creditId, outputFormat } = job.data;

    console.log(`🎬 [AssemblerWorker] Starting assembly for job ${job.id} (Video: ${videoId})`);

    await job.updateProgress({ progress: 92, message: '🎞️ Assembling final cinematic roll...' });

    // BullMQ Flow: Get results from all child jobs
    const childrenValues = await job.getChildrenValues();

    // Sort chunks by index to ensure correct order
    const chunks = Object.values(childrenValues).sort((a: any, b: any) => a.chunkIndex - b.chunkIndex);

    const finalOutputPath = path.join(outputDir, `${videoId}_final.${outputFormat}`);
    const listFilePath = path.join(outputDir, `concat_${videoId}.txt`);

    try {
      const fileList = chunks.map((c: any) => `file '${path.resolve(c.chunkPath)}'`).join('\n');
      fs.writeFileSync(listFilePath, fileList);

      // Use FFmpeg to concatenate
      try {
        execSync(`ffmpeg -y -f concat -safe 0 -i "${listFilePath}" -c copy "${finalOutputPath}"`);
      } catch (e) {
        console.warn('Fast concat failed, falling back to slow concat...');
        execSync(`ffmpeg -y -f concat -safe 0 -i "${listFilePath}" -c libx264 -pix_fmt yuv420p "${finalOutputPath}"`);
      }

      // Cleanup chunks
      chunks.forEach((c: any) => { if (fs.existsSync(c.chunkPath)) fs.unlinkSync(c.chunkPath); });
      if (fs.existsSync(listFilePath)) fs.unlinkSync(listFilePath);

      await job.updateProgress({ progress: 100, message: '✅ Cinematic credits ready!' });

      const { userId, estimatedRenderMinutes } = job.data;

      // Upload assembled render to R2 and persist the record
      let outputUrl = `/output/${videoId}_final.${outputFormat}`;
      try {
        const fileBuffer = fs.readFileSync(finalOutputPath);
        const fileSizeGb = fileBuffer.length / (1024 ** 3);
        const r2Key = `renders/${userId ?? 'anon'}/${videoId}/${Date.now()}.${outputFormat}`;
        const mimeType = outputFormat === 'mov' ? 'video/quicktime' : 'video/mp4';
        const r2Url = await uploadToR2(fileBuffer, r2Key, mimeType);

        const fps = job.data.fps ?? 30;
        const totalFrames = job.data.totalDurationFrames;
        const durationSeconds = Math.round(totalFrames / fps);
        const resWidth = job.data.resolution?.width;
        const resLabel = resWidth >= 3840 ? '4K' : resWidth >= 2560 ? '2.5K' : '1080p';
        const codecLabel =
          job.data.codec === 'h264' ? 'H.264' :
          job.data.codec === 'h265' ? 'H.265' :
          job.data.codec === 'prores422' ? 'ProRes 422' : 'ProRes 4444';
        const label = `${resLabel} ${codecLabel}`;

        const dbResult = await mongoose.connection.collection('projects').updateOne(
          { _id: new mongoose.Types.ObjectId(projectId) },
          {
            $push: {
              'videos.$[v].renders': {
                _id: new mongoose.Types.ObjectId(),
                r2Key,
                url: r2Url,
                fileSizeGb,
                format: outputFormat,
                codec: job.data.codec,
                width: resWidth,
                height: job.data.resolution?.height,
                fps,
                totalFrames,
                durationSeconds,
                label,
                createdAt: new Date(),
              },
            },
            $set: {
              'videos.$[v].exportUrl': r2Url,
              'videos.$[v].renderStatus': 'completed',
              'videos.$[v].currentJobId': null,
            },
          } as any,
          { arrayFilters: [{ 'v._id': new mongoose.Types.ObjectId(videoId) }] }
        );

        if (dbResult.matchedCount === 0) {
          console.error(`[render.worker] DB update matched 0 docs — projectId=${projectId} videoId=${videoId}`);
        } else {
          console.log(`[render.worker] Render record saved: ${r2Key} (${fileSizeGb.toFixed(4)} GB)`);
        }

        if (userId) await updateStorageUsed(userId, fileSizeGb).catch((e) => console.error('[render.worker] storageUsedGb increment failed:', e));

        // Remove local copy — R2 is now the source of truth
        fs.unlinkSync(finalOutputPath);
        outputUrl = r2Url;
      } catch (uploadErr) {
        console.error('[render.worker] R2 upload or DB save failed — keeping local file as fallback:', uploadErr);
      }

      // Debit render quota now that the job succeeded
      if (userId) {
        await Promise.all([
          estimatedRenderMinutes
            ? incrementUsage(userId, 'renderMinutesUsed', estimatedRenderMinutes)
            : Promise.resolve(),
          incrementUsage(userId, 'rendersUsed', 1),
        ]).catch(() => {});
      }

      return { creditId, projectId, videoId, outputUrl };
    } catch (err) {
      console.error('Assembly Error:', err);
      throw err; // DB update happens in the assemblerWorker 'failed' event handler
    }
  },
  { connection: redisConnectionOptions, concurrency: 1 }
);

// ---- Event Listeners ----
chunkWorker.on('failed', (job, err) =>
  console.error(`❌ [chunkWorker] Chunk ${job?.id} failed:`, err.message));

// Assembler failure — runs whether the callback threw OR a chunk triggered failParentOnFailure.
// Updates DB so the video card reflects the failed state immediately, and records the attempt.
assemblerWorker.on('failed', async (job, err) => {
  console.error(`❌ [assemblerWorker] Job ${job?.id} failed:`, err.message);
  if (!job) return;
  const { projectId, videoId, outputFormat, codec, resolution, fps, totalDurationFrames } = job.data;

  const resWidth = resolution?.width ?? 1920;
  const resLabel = resWidth >= 7680 ? '8K' : resWidth >= 3840 ? '4K' : resWidth >= 2560 ? '2K' : '1080p';
  const codecLabel =
    codec === 'h264' ? 'H.264' :
    codec === 'h265' ? 'H.265' :
    codec === 'prores422' ? 'ProRes 422' : 'ProRes 4444';

  const failedRecord = {
    _id: new mongoose.Types.ObjectId(),
    status: 'failed',
    format: outputFormat,
    codec,
    width: resolution?.width,
    height: resolution?.height,
    fps: fps ?? 30,
    totalFrames: totalDurationFrames,
    label: `${resLabel} ${codecLabel}`,
    error: err.message,
    createdAt: new Date(),
  };

  try {
    await mongoose.connection.collection('projects').updateOne(
      { _id: new mongoose.Types.ObjectId(projectId) },
      {
        $set: { 'videos.$[v].renderStatus': 'failed', 'videos.$[v].currentJobId': null },
        $push: { 'videos.$[v].renders': failedRecord },
      } as any,
      { arrayFilters: [{ 'v._id': new mongoose.Types.ObjectId(videoId) }] },
    );
  } catch (dbErr) {
    console.error('[assemblerWorker] Failed to persist failed status to DB:', dbErr);
  }
});

[chunkWorker, assemblerWorker].forEach(worker =>
  worker.on('completed', (job) => console.log(`✅ [${worker.name}] Job ${job.id} completed`)));

// Connect to MongoDB
DB.init((err) => {
  if (err) {
    console.error('❌ [RenderWorker] MongoDB connection failed:', err);
    process.exit(1);
  }
  console.log('✅ [RenderWorker] MongoDB connected');
});

console.log('🎬 Distributed render workers started...');
