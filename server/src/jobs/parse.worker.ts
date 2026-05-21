import '../config';
import { Worker, Job } from 'bullmq';
import { Redis } from 'ioredis';
import fs from 'fs';
import pdfParse from 'pdf-parse';
import * as XLSX from 'xlsx';
import DB from '../utils/db';
import { CreditModel, ProjectModel } from '../models';
import { runIngestionAgent } from '../services/agents/ingestion-agent';
import { ParseJobData, JobStatus, JobType, JobProgressPayload } from '../types/job.types';

const connection = new Redis({
  host: process.env.REDIS_HOST ?? 'localhost',
  port: Number(process.env.REDIS_PORT ?? 6379),
  password: process.env.REDIS_PASSWORD,
  maxRetriesPerRequest: null,
});

async function extractText(filePath: string, fileType: ParseJobData['fileType']): Promise<string> {
  if (fileType === 'pdf') {
    const buffer = fs.readFileSync(filePath);
    const data = await pdfParse(buffer);
    return data.text;
  }

  if (fileType === 'excel') {
    const workbook = XLSX.readFile(filePath);
    return workbook.SheetNames.map((name) => {
      const sheet = workbook.Sheets[name];
      return XLSX.utils.sheet_to_csv(sheet);
    }).join('\n');
  }

  if (fileType === 'csv') {
    return fs.readFileSync(filePath, 'utf-8');
  }

  throw new Error(`Unsupported fileType: ${fileType}`);
}

const worker = new Worker<ParseJobData>(
  'parse',
  async (job: Job<ParseJobData>) => {
    const { creditId, projectId, filePath, fileType, plan } = job.data;

    console.log(`🚀 [ParseWorker] Processing job ${job.id} for credit ${creditId}`);

    // 0. Update status to parsing
    const credit = await CreditModel.findById(creditId);
    if (!credit) throw new Error(`Credit ${creditId} not found`);
    credit.status = 'parsing';
    await credit.save();
    console.log(`✅ [ParseWorker] Credit ${creditId} status set to parsing`);

    const progressPayload = {
      progress: 5,
      message: 'Initializing parser...',
    };
    await job.updateProgress(progressPayload);
    console.log(`📊 [ParseWorker] Progress: 5%`);

    // 1. Extract raw text
    progressPayload.progress = 15;
    progressPayload.message = 'Extracting text from file...';
    await job.updateProgress(progressPayload);
    console.log(`📊 [ParseWorker] Progress: 15%`);

    console.log(`📄 [ParseWorker] Extracting text from ${fileType} at ${filePath}`);
    const rawText = await extractText(filePath, fileType);
    if (!rawText || rawText.trim().length < 5) {
      throw new Error('Could not extract any meaningful text from this file. It might be a scanned image PDF or empty.');
    }
    console.log(`✅ [ParseWorker] Text extracted (${rawText.length} chars)`);
    
    progressPayload.progress = 30;
    progressPayload.message = 'Text extraction complete. Analyzing...';
    await job.updateProgress(progressPayload);
    console.log(`📊 [ParseWorker] Progress: 30%`);

    // 2. Run LangGraph ingestion agent (parse + optional consistency check)
    progressPayload.progress = 40;
    progressPayload.message = 'Sending to AI for cinematic parsing...';
    await job.updateProgress(progressPayload);
    console.log(`📊 [ParseWorker] Progress: 40%`);

    console.log(`🧠 [ParseWorker] Running ingestion agent...`);
    const { parsedSchema: creditSchema, warnings } = await runIngestionAgent({
      rawText,
      creditId,
      projectId,
      projectName: job.data.fileName.replace(/\.[^/.]+$/, ''),
      plan: plan ?? 'free',
    });
    console.log(`✅ [ParseWorker] Ingestion agent complete`);

    if (warnings.length > 0) {
      (creditSchema as any).consistencyWarnings = warnings;
    }

    progressPayload.progress = 80;
    progressPayload.message = 'AI parsing complete. Structuring departments...';
    await job.updateProgress(progressPayload);
    console.log(`📊 [ParseWorker] Progress: 80%`);

    // 4. Save to MongoDB
    progressPayload.progress = 90;
    progressPayload.message = 'Saving to database...';
    await job.updateProgress(progressPayload);
    console.log(`📊 [ParseWorker] Progress: 90%`);

    // Save parsed departments to the Credit document
    credit.departments = creditSchema.departments as typeof credit.departments;
    credit.consistencyWarnings = (creditSchema.consistencyWarnings ?? []) as typeof credit.consistencyWarnings;
    credit.status = 'completed';
    await credit.save();
    console.log(`✅ [ParseWorker] Credit ${creditId} saved to DB`);

    // 5. Update the Project with the AI-parsed movie name
    const aiProjectName = (creditSchema as any).projectName || 'Untitled Project';
    if (projectId) {
      await ProjectModel.findByIdAndUpdate(projectId, { projectName: aiProjectName });
      console.log(`✅ [ParseWorker] Project ${projectId} name updated to "${aiProjectName}"`);
    }

    // 6. Cleanup temp file
    try { fs.unlinkSync(filePath); } catch { /* ignore */ }

    progressPayload.progress = 100;
    progressPayload.message = 'Success!';
    await job.updateProgress(progressPayload);
    return { creditId, projectId, projectName: aiProjectName, totalEntries: credit.totalEntries };
  },
  { connection, concurrency: 2 }
);

worker.on('completed', (job) => {
  console.log(`✅ [ParseWorker] Job ${job.id} completed`);
});
worker.on('failed', async (job, err) => {
  console.error(`❌ [ParseWorker] Job ${job?.id} failed:`, err.message);
  if (job?.data.creditId) {
    try {
      await CreditModel.findByIdAndUpdate(job.data.creditId, {
        status: 'failed',
        error: err.message
      });
    } catch (e) {
      console.error('Failed to update error status in DB', e);
    }
  }
});

// Connect to MongoDB
DB.init((err) => {
  if (err) {
    console.error('❌ [ParseWorker] MongoDB connection failed:', err);
    process.exit(1);
  }
  console.log('✅ [ParseWorker] MongoDB connected');
});

console.log('🔄 Parse worker started, waiting for jobs...');
