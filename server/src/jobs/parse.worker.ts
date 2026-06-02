import '../config';
import { Worker, Job } from 'bullmq';
import fs from 'fs';
import pdfParse from 'pdf-parse';
import * as XLSX from 'xlsx';
import DB from '../utils/db';
import { runIngestionAgent } from '../services/agents/ingestion-agent';
import { ParseJobData, ParseResult } from '../types/job.types';
import { redisConnectionOptions } from '../utils/redis';
import { createWorkerMetricsServer } from '../lib/workerMetrics';

import dotenv from 'dotenv';
dotenv.config();

if (process.env.METRICS_ENABLED !== 'false') {
  createWorkerMetricsServer(Number(process.env.PARSE_WORKER_METRICS_PORT ?? 9091), 'ParseWorker');
}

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
    const { filePath, fileType, fileName, plan } = job.data;

    console.log(`🚀 [ParseWorker] Processing job ${job.id} for file ${fileName}`);

    await job.updateProgress({ progress: 5, message: 'Initializing parser...' });

    // 1. Extract raw text
    await job.updateProgress({ progress: 15, message: 'Extracting text from file...' });
    const rawText = await extractText(filePath, fileType);
    if (!rawText || rawText.trim().length < 5) {
      throw new Error('Could not extract any meaningful text from this file. It might be a scanned image PDF or empty.');
    }
    console.log(`✅ [ParseWorker] Text extracted (${rawText.length} chars)`);

    await job.updateProgress({ progress: 30, message: 'Text extraction complete. Analyzing...' });

    // 2. Run LangGraph ingestion agent (parse + optional consistency check)
    await job.updateProgress({ progress: 40, message: 'Sending to AI for cinematic parsing...' });
    const projectName = fileName.replace(/\.[^/.]+$/, '');
    const { parsedSchema: creditSchema, warnings } = await runIngestionAgent({
      rawText,
      projectName,
      plan: plan ?? 'free',
    });
    console.log(`✅ [ParseWorker] Ingestion agent complete`);

    await job.updateProgress({ progress: 85, message: 'AI parsing complete. Structuring data...' });

    // 3. Cleanup temp file
    try { fs.unlinkSync(filePath); } catch { /* ignore */ }

    await job.updateProgress({ progress: 100, message: 'Success!' });

    const aiProjectName = (creditSchema as any).projectName || projectName || 'Untitled Project';
    const result: ParseResult = {
      projectName: aiProjectName,
      departments: creditSchema.departments as any,
      warnings: warnings as any,
    };

    return result;
  },
  { connection: redisConnectionOptions, concurrency: 2 }
);

worker.on('completed', (job) => {
  console.log(`✅ [ParseWorker] Job ${job.id} completed`);
});
worker.on('failed', (job, err) => {
  console.error(`❌ [ParseWorker] Job ${job?.id} failed:`, err.message);
});

// MongoDB connection kept for future use
DB.init((err) => {
  if (err) {
    console.error('❌ [ParseWorker] MongoDB connection failed:', err);
    process.exit(1);
  }
  console.log('✅ [ParseWorker] MongoDB connected');
});

console.log('🔄 Parse worker started, waiting for jobs...');
