// ============================================================
//  Shared Job Types — BullMQ job payloads and progress events
// ============================================================

import type { Department, ConsistencyWarning } from './credit.types';

export enum JobStatus {
  WAITING = 'waiting',
  ACTIVE = 'active',
  COMPLETED = 'completed',
  FAILED = 'failed',
  DELAYED = 'delayed',
  PAUSED = 'paused',
}

export enum JobType {
  PARSE = 'parse',
  RENDER = 'render',
}

// ---- Parse Result (returned by parse worker; used in review step before DB writes) ----
export interface ParseResult {
  projectName: string;
  departments: Department[];
  warnings: ConsistencyWarning[];
}

// ---- Parse Job ----
export interface ParseJobData {
  creditId?: string;     // not set until after confirm step
  projectId?: string;    // not set until after confirm step
  fileName: string;
  fileType: 'pdf' | 'excel' | 'csv' | 'json';
  filePath: string;      // local temp path for file
  userId: string;
  plan: 'free' | 'basic' | 'pro';
}

// ---- Render Job ----
export interface RenderJobData {
  projectId: string;
  videoId: string;
  creditId: string;
  templateId: string; // The baseTemplateId
  outputFormat: 'mp4' | 'mov';
  codec: 'h264' | 'h265' | 'prores422' | 'prores4444';
  resolution: {
    width: number;
    height: number;
  };
  scale?: number;
  audioUrl?: string;
  userId: string;
  plan: 'free' | 'basic' | 'pro';
  estimatedRenderMinutes?: number;
  totalDurationFrames: number;
  totalHeightPx: number;
  fps?: number;
}

// ---- Render Chunk Job (Child) ----
export interface RenderChunkJobData extends RenderJobData {
  startFrame: number;
  endFrame: number;
  chunkIndex: number;
  totalChunks: number;
  parentId?: string;
}

// ---- Render Assemble Job (Parent) ----
export interface RenderAssembleJobData extends RenderJobData {
  totalChunks: number;
}

// ---- Render Chunk (distributed rendering) ----
export interface RenderChunk {
  index: number;
  startFrame: number;
  endFrame: number;
  status: JobStatus;
  outputPath?: string;
  error?: string;
}

// ---- Job Progress Event (Socket.io payload) ----
export interface JobProgressPayload {
  jobId: string;
  jobType: JobType;
  status: JobStatus;
  progress: number;       // 0–100
  message: string;
  outputUrl?: string;
  error?: string;
  chunks?: RenderChunk[];
}
