import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { SeoOutputLanguage, VideoAnalysisResult } from '../src/types/analysis.js';

export type AnalysisJobStatus =
  | 'queued'
  | 'optimizing'
  | 'analyzing'
  | 'completed'
  | 'failed';

export interface AnalysisJob {
  jobId: string;
  status: AnalysisJobStatus;
  percent: number;
  stageMessage: string;
  createdAt: number;
  updatedAt: number;
  result?: VideoAnalysisResult;
  error?: string;
  apiError?: string;
  modelAttempted?: string;
  code?: string;
}

export interface ChunkUploadSession {
  uploadId: string;
  filePath: string;
  originalName: string;
  mimeType: string;
  expectedSizeBytes: number;
  receivedBytes: number;
  totalChunks: number;
  nextChunkIndex: number;
  outputLanguage: SeoOutputLanguage;
  durationSeconds?: number;
  createdAt: number;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const uploadSessions = new Map<string, ChunkUploadSession>();
const analysisJobs = new Map<string, AnalysisJob>();

export function isValidUuid(id: unknown): id is string {
  return typeof id === 'string' && UUID_REGEX.test(id);
}

export function createChunkSession(params: {
  baseDir: string;
  originalName: string;
  mimeType: string;
  expectedSizeBytes: number;
  totalChunks: number;
  outputLanguage: SeoOutputLanguage;
  durationSeconds?: number;
}): ChunkUploadSession {
  pruneExpired();
  const uploadId = crypto.randomUUID();
  const ext =
    path.extname(params.originalName).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10) || '.mp4';
  const filePath = path.resolve(params.baseDir, `chunk_${uploadId}${ext}`);
  const resolvedBase = path.resolve(params.baseDir);
  if (!filePath.startsWith(resolvedBase + path.sep)) {
    throw new Error('Invalid chunk upload destination.');
  }

  const session: ChunkUploadSession = {
    uploadId,
    filePath,
    originalName: params.originalName.slice(0, 160),
    mimeType: params.mimeType,
    expectedSizeBytes: params.expectedSizeBytes,
    receivedBytes: 0,
    totalChunks: params.totalChunks,
    nextChunkIndex: 0,
    outputLanguage: params.outputLanguage,
    durationSeconds: params.durationSeconds,
    createdAt: Date.now(),
  };

  uploadSessions.set(uploadId, session);
  return session;
}

export function getChunkSession(uploadId: string): ChunkUploadSession | undefined {
  if (!isValidUuid(uploadId)) return undefined;
  return uploadSessions.get(uploadId);
}

export function deleteChunkSession(uploadId: string): void {
  uploadSessions.delete(uploadId);
}

export function createAnalysisJob(): AnalysisJob {
  pruneExpired();
  const jobId = crypto.randomUUID();
  const now = Date.now();
  const job: AnalysisJob = {
    jobId,
    status: 'queued',
    percent: 52,
    stageMessage: 'Video received on server. Preparing for Gemini Free Tier analysis...',
    createdAt: now,
    updatedAt: now,
  };
  analysisJobs.set(jobId, job);
  return job;
}

export function updateAnalysisJob(
  jobId: string,
  patch: Partial<Omit<AnalysisJob, 'jobId' | 'createdAt'>>,
): void {
  const existing = analysisJobs.get(jobId);
  if (!existing) return;
  Object.assign(existing, patch, { updatedAt: Date.now() });
}

export function getAnalysisJob(jobId: string): AnalysisJob | undefined {
  if (!isValidUuid(jobId)) return undefined;
  return analysisJobs.get(jobId);
}

function pruneExpired(): void {
  const now = Date.now();
  for (const [id, session] of uploadSessions.entries()) {
    if (now - session.createdAt > 15 * 60 * 1000) {
      uploadSessions.delete(id);
      void fs.unlink(session.filePath).catch(() => {});
    }
  }
  for (const [id, job] of analysisJobs.entries()) {
    if (now - job.updatedAt > 20 * 60 * 1000) {
      analysisJobs.delete(id);
    }
  }
}
