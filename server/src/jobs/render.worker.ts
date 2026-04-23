import '../config';
import { Worker, Job } from 'bullmq';
import path from 'path';
import fs from 'fs';
import DB from '../utils/db';
import { CreditModel } from '../models/Credit.model';
import { TemplateModel } from '../models/Template.model'; // Required for .populate('templateId')
import { RenderChunkJobData, RenderAssembleJobData, JobStatus } from '../types/job.types';
import { DEFAULT_TEMPLATE, TemplateObject } from '../types/template.types';
import { calculateLayout } from '../services/layout.service';
import redisClient from '../utils/redis';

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
      creditId, templateId, outputFormat, codec,
      startFrame, endFrame, chunkIndex, totalChunks, parentId
    } = job.data;

    console.log(`👷 [ChunkWorker] Processing chunk ${chunkIndex + 1}/${totalChunks} for job ${job.id}`);

    const [credit, dbTemplate] = await Promise.all([
      CreditModel.findById(creditId),
      templateId !== 'default' ? TemplateModel.findById(templateId) : null,
    ]);
    if (!credit) throw new Error(`Credit ${creditId} not found`);

    // 2. Resolve Template with Style Precedence:
    // modifications (credit.templateModifications) > base (template)
    let baseTemplate = (dbTemplate?.toObject() as TemplateObject) || {
      ...DEFAULT_TEMPLATE,
      id: 'default',
    };

    // Deep merge modifications into base template
    const template: TemplateObject = {
      ...baseTemplate,
      colors: { ...baseTemplate.colors, ...(credit.templateModifications?.colors || {}) },
      fonts: {
        ...baseTemplate.fonts,
        ...(credit.templateModifications?.fonts || {})
      },
      spacing: { ...baseTemplate.spacing, ...(credit.templateModifications?.spacing || {}) },
      layout: { ...baseTemplate.layout, ...(credit.templateModifications?.layout || {}) },
    };

    // 3. Ensure bundle is ready
    const currentBundle = await ensureBundle();

    // 4. Calculate Layout (includes multi-column auto-switch logic)
    const layout = calculateLayout(credit.toObject() as any, template);

    const chunkPath = path.join(outputDir, `${creditId}_chunk_${chunkIndex}.${outputFormat}`);

    const baseProgress = 15;
    const chunkShare = 75 / totalChunks;

    await job.updateProgress({
      progress: Math.round(baseProgress + (chunkIndex * chunkShare)),
      message: `🎥 Rendering chunk ${chunkIndex + 1}/${totalChunks} (frames ${startFrame}–${endFrame})...`,
      parentId, // Pass parentId so the socket bridge can forward it
    });

    let compositionId = 'CreditsRoll';
    if (template.layout.layoutType === 'title-cards') {
      compositionId = 'TitleCards';
    } else if (template.layout.layoutType === 'kinetic') {
      compositionId = 'Kinetic';
    } else if (template.layout.layoutType === 'split-screen') {
      compositionId = 'SplitScreen';
    } else if (layout.columns > 1) {
      compositionId = 'MultiColumn';
    }

    const composition = await selectComposition({
      serveUrl: currentBundle,
      id: compositionId,
      inputProps: {
        creditId,
        templateId,
        departments: credit.departments,
        template, // Pass the full merged template
        totalHeightPx: layout.totalHeightPx,
        scrollSpeed: layout.effectivePps,
        columns: layout.columns,
        fps: template.layout.fps,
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
    const { creditId, outputFormat } = job.data;

    console.log(`🎬 [AssemblerWorker] Starting assembly for job ${job.id} (Credit: ${creditId})`);

    await job.updateProgress({ progress: 92, message: '🎞️ Assembling final cinematic roll...' });

    // BullMQ Flow: Get results from all child jobs
    const childrenValues = await job.getChildrenValues();

    // Sort chunks by index to ensure correct order
    const chunks = Object.values(childrenValues).sort((a: any, b: any) => a.chunkIndex - b.chunkIndex);

    const finalOutputPath = path.join(outputDir, `${creditId}_final.${outputFormat}`);
    const listFilePath = path.join(outputDir, `concat_${creditId}.txt`);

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

      const outputUrl = `/output/${creditId}_final.${outputFormat}`;
      return { creditId, outputUrl };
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
