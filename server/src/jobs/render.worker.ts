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

import redisClient from '../utils/redis';
const connection = redisClient;

import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { execSync } from 'child_process';

const outputDir = process.env.OUTPUT_DIR ?? './output';
if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

// --- Pre-bundle the Remotion project once at startup ---
const entryPoint = path.join(__dirname, '../../render-engine/src/Root.tsx');
let bundleLocation: string | null = null;

async function ensureBundle() {
  if (bundleLocation) return bundleLocation;
  console.log('📦 [RenderWorker] Bundling cinematic assets...');
  bundleLocation = await bundle({
    entryPoint,
    onProgress: (p) => console.log(`Bundling: ${Math.round(p * 100)}%`),
  });
  return bundleLocation;
}

const worker = new Worker<RenderJobData>(
  'render',
  async (job: Job<RenderJobData>) => {
    const { creditId, templateId, outputFormat, codec, resolution, userId } = job.data;

    await job.updateProgress({ progress: 5, message: '🎬 Initializing render engine...' });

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

    // 2. Ensure bundle is ready
    const currentBundle = await ensureBundle();

    await job.updateProgress({ progress: 10, message: '📐 Calculating cinematic layout...' });

    // 3. Calculate layout
    const layout = calculateLayout(credit.toObject() as Parameters<typeof calculateLayout>[0], template as Parameters<typeof calculateLayout>[1]);

    // 4. Split into chunks for distributed rendering
    const chunkDurationFrames = Math.ceil(
      Number(process.env.RENDER_CHUNK_DURATION_SECONDS ?? 60) * template.layout.fps
    );
    const chunks: RenderChunk[] = [];

    for (let i = 0; i < layout.chunkCount; i++) {
      const startFrame = i * chunkDurationFrames;
      const endFrame = Math.min(startFrame + chunkDurationFrames, layout.totalFrames);
      chunks.push({ index: i, startFrame, endFrame, status: JobStatus.WAITING });
    }

    // 5. Render chunks
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      chunk.status = JobStatus.ACTIVE;

      const chunkPath = path.join(outputDir, `${creditId}_chunk_${i}.${outputFormat}`);

      const baseProgress = 15;
      const chunkShare = 75 / chunks.length;

      await job.updateProgress({
        progress: Math.round(baseProgress + (i * chunkShare)),
        message: `🎥 Rendering chunk ${i + 1}/${chunks.length} (frames ${chunk.startFrame}–${chunk.endFrame})...`
      });

      const composition = await selectComposition({
        serveUrl: currentBundle,
        id: layout.columns > 1 ? 'MultiColumn' : 'CreditsRoll',
        inputProps: {
          creditId,
          templateId,
          departments: credit.departments,
          totalHeightPx: layout.totalHeightPx,
          scrollSpeed: template.layout.scrollSpeed,
          fps: template.layout.fps,
          backgroundColor: template.colors.background,
          fontFamily: template.fonts.entryName.family,
          entryColor: template.colors.entryName,
          roleTitleColor: template.colors.roleTitle,
          departmentHeaderColor: template.colors.departmentHeader,
          lineHeight: template.spacing.lineHeight,
          departmentGap: template.spacing.departmentGap,
          roleGap: template.spacing.roleGap,
        },
      });

      const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

      // Force Remotion to use the system-installed FFmpeg (bypasses Windows security blocks)
      process.env.REMOTION_FFMPEG_PATH = 'C:\\Users\\srira\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-8.1-full_build\\bin\\ffmpeg.exe';

      await renderMedia({
        composition,
        serveUrl: currentBundle,
        codec: (codec === 'prores422' || codec === 'prores4444') ? 'prores' : codec as any,
        outputLocation: chunkPath,
        frameRange: [chunk.startFrame, chunk.endFrame],
        pixelFormat: codec === 'prores4444' ? 'yuva444p10le' : 'yuv420p',
        browserExecutable: chromePath,
        chromiumOptions: {
          disableWebSecurity: true,
        },
      });

      chunk.outputPath = chunkPath;
      chunk.status = JobStatus.COMPLETED;
    }

    await job.updateProgress({ progress: 92, message: '🎞️ Assembling final cinematic roll...' });

    // 6. Concatenate chunks with FFmpeg
    const finalOutputPath = path.join(outputDir, `${creditId}_final.${outputFormat}`);
    const listFilePath = path.join(outputDir, `concat_${creditId}.txt`);

    try {
      const fileList = chunks.map(c => `file '${path.resolve(c.outputPath!)}'`).join('\n');
      fs.writeFileSync(listFilePath, fileList);

      // Use FFmpeg to concatenate without re-encoding for maximum speed
      try {
        // Try fast concat (no re-encoding)
        execSync(`ffmpeg -y -f concat -safe 0 -i "${listFilePath}" -c copy "${finalOutputPath}"`);
      } catch (e) {
        console.warn('Fast concat failed, falling back to slow concat (re-encoding)...');
        // Slow concat (re-encoding ensures perfect transitions)
        execSync(`ffmpeg -y -f concat -safe 0 -i "${listFilePath}" -c libx264 -pix_fmt yuv420p "${finalOutputPath}"`);
      }

      // Cleanup chunks and list file
      chunks.forEach(c => { if (c.outputPath) fs.unlinkSync(c.outputPath); });
      fs.unlinkSync(listFilePath);
    } catch (ffmpegErr) {
      console.error('FFmpeg Concatenation Error:', ffmpegErr);
      throw new Error('Failed to assemble video chunks. Ensure FFmpeg is installed.');
    }

    await job.updateProgress({ progress: 100, message: '✅ Cinematic credits ready!' });

    const outputUrl = `/output/${creditId}_final.${outputFormat}`;
    return { creditId, outputUrl, chunks, layout };
  },
  { connection, concurrency: 1, lockDuration: 600000, stalledInterval: 30000, maxStalledCount: 0, removeOnFail: { age: 60 * 60 * 24 } }
);

worker.on('completed', (job) => {
  console.log(`✅ [RenderWorker] Job ${job.id} completed`);
});
worker.on('failed', (job, err) => {
  console.error(`❌ [RenderWorker] Job ${job?.id} failed:`, err.message);
});
worker.on('progress', (job, data) => {
  const p = typeof data === 'number' ? data : (data as { progress: number }).progress ?? 0;
  const m = typeof data === 'object' ? (data as { message?: string }).message ?? '' : '';
  console.log(`📊 [RenderWorker] Job ${job.id} progress: ${p}% ${m}`);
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
