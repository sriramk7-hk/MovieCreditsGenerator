import '../config';
import { Worker, Job } from 'bullmq';
import path from 'path';
import fs from 'fs';
import DB from '../utils/db';
import redisClient from '../utils/redis';

// Explicitly import models to ensure they are registered with Mongoose
import { CreditModel, TemplateModel, ProjectModel } from '../models';

import { RenderChunkJobData, RenderAssembleJobData, JobStatus } from '../types/job.types';
import { DEFAULT_TEMPLATE, TemplateObject } from '../types/template.types';
import { mergeTemplate } from '@shared/utils/mergeTemplate';
import { calculateLayout, calculateSequenceLayout } from '../services/layout.service';

import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { execSync } from 'child_process';

const outputDir = process.env.OUTPUT_DIR ?? './output';
if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

// --- Pre-bundle the Remotion project once at startup (with lock) ---
const entryPoint = path.join(__dirname, '../../render-engine/src/Root.tsx');
let bundlePromise: Promise<string> | null = null;

async function ensureBundle() {
  if (bundlePromise) return bundlePromise;

  bundlePromise = (async () => {
    console.log('📦 [RenderWorker] Bundling cinematic assets...', path.resolve(__dirname, '../../../client/packages/shared'));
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
            '@shared': path.resolve(__dirname, '../../../client/packages/shared'),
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
      startFrame, endFrame, chunkIndex, totalChunks, parentId
    } = job.data;

    console.log(`👷 [ChunkWorker] Processing chunk ${chunkIndex + 1}/${totalChunks} for job ${job.id}`);


    const [project, dbTemplate] = await Promise.all([
      ProjectModel.findById(projectId).populate('creditId'),
      templateId !== 'default' ? TemplateModel.findById(templateId) : null,
    ]);
    if (!project) throw new Error(`Project ${projectId} not found`);

    const video = (project.videos as any).id(videoId);
    if (!video) throw new Error(`Video ${videoId} not found`);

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

    const chunkPath = path.join(outputDir, `${videoId}_chunk_${chunkIndex}.${outputFormat}`);

    const baseProgress = 15;
    const chunkShare = 75 / totalChunks;

    await job.updateProgress({
      progress: Math.round(baseProgress + (chunkIndex * chunkShare)),
      message: `🎥 Rendering chunk ${chunkIndex + 1}/${totalChunks} (frames ${startFrame}–${endFrame})...`,
      parentId, // Pass parentId so the socket bridge can forward it
    });

    let compositionId = 'CreditsRoll';
    if (hasSequences) {
      compositionId = 'SequenceTimeline';
    } else if (template.layout.layoutType === 'title-cards') {
      compositionId = 'TitleCards';
    } else if (template.layout.layoutType === 'kinetic') {
      compositionId = 'Kinetic';
    } else if (template.layout.layoutType === 'split-screen') {
      compositionId = 'SplitScreen';
    }

    console.log("PROJECT LAYOUT", {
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
      }, compositionId)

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
      },
      browserExecutable: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    });

    // Force system FFmpeg
    process.env.REMOTION_FFMPEG_PATH = 'C:\\Users\\srira\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-8.1-full_build\\bin\\ffmpeg.exe';

    await renderMedia({
      composition,
      serveUrl: currentBundle,
      codec: (codec === 'prores422' || codec === 'prores4444') ? 'prores' : codec as any,
      outputLocation: chunkPath,
      frameRange: [startFrame, endFrame],
      pixelFormat: codec === 'prores4444' ? 'yuva444p10le' : 'yuv420p',
      browserExecutable: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      chromiumOptions: { disableWebSecurity: true },
    });

    return { chunkPath, chunkIndex };
  },
  {
    connection: redisClient,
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

      const outputUrl = `/output/${videoId}_final.${outputFormat}`;
      return { creditId, projectId, videoId, outputUrl };
    } catch (err) {
      console.error('Assembly Error:', err);
      throw err;
    }
  },
  { connection: redisClient, concurrency: 1 }
);

// ---- Event Listeners ----
[chunkWorker, assemblerWorker].forEach(worker => {
  worker.on('failed', (job, err) => console.error(`❌ [${worker.name}] Job ${job?.id} failed:`, err.message));
  worker.on('completed', (job) => console.log(`✅ [${worker.name}] Job ${job.id} completed`));
});

// Connect to MongoDB
DB.init((err) => {
  if (err) {
    console.error('❌ [RenderWorker] MongoDB connection failed:', err);
    process.exit(1);
  }
  console.log('✅ [RenderWorker] MongoDB connected');
});

console.log('🎬 Distributed render workers started...');
