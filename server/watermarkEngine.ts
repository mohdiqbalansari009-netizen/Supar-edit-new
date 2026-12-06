import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export type WatermarkPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

export interface WatermarkConfig {
  enabled: boolean;
  position: WatermarkPosition;
  sizePercent: number; // 10..32 (% of video width)
  opacity: number; // 0.2..1.0
  watermarkPngBase64?: string;
}

export interface WatermarkJob {
  jobId: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  percent: number;
  stageMessage: string;
  watermarkEnabled: boolean;
  position: WatermarkPosition;
  sizePercent: number;
  opacity: number;
  outputPath?: string;
  outputSizeBytes?: number;
  downloadFileName: string;
  error?: string;
  apiError?: string;
  createdAt: number;
  updatedAt: number;
}

const ALLOWED_POSITIONS = new Set<WatermarkPosition>([
  'bottom-right',
  'bottom-left',
  'top-right',
  'top-left',
]);

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_PNG_BYTES = 512 * 1024;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const watermarkJobs = new Map<string, WatermarkJob>();

export function sanitizeWatermarkConfig(raw: Record<string, unknown>): WatermarkConfig {
  const enabled = raw.enabled !== false;
  const rawPos = typeof raw.position === 'string' ? raw.position : 'bottom-right';
  const position: WatermarkPosition = ALLOWED_POSITIONS.has(rawPos as WatermarkPosition)
    ? (rawPos as WatermarkPosition)
    : 'bottom-right';

  const rawSize = Number(raw.sizePercent);
  const sizePercent = Number.isFinite(rawSize)
    ? Math.min(34, Math.max(10, Math.round(rawSize)))
    : 18;

  const rawOpacity = Number(raw.opacity);
  const opacity = Number.isFinite(rawOpacity)
    ? Math.min(1, Math.max(0.2, Math.round(rawOpacity * 100) / 100))
    : 0.72;

  const watermarkPngBase64 =
    typeof raw.watermarkPngBase64 === 'string' ? raw.watermarkPngBase64 : undefined;

  return { enabled, position, sizePercent, opacity, watermarkPngBase64 };
}

export function decodeAndValidatePng(dataUrlOrBase64: string): Buffer {
  const stripped = dataUrlOrBase64.replace(/^data:image\/png;base64,/i, '').trim();
  if (!stripped || stripped.length > MAX_PNG_BYTES * 2) {
    throw new Error('Watermark PNG data is missing or exceeds size limit.');
  }
  const buf = Buffer.from(stripped, 'base64');
  if (buf.length < 16 || buf.length > MAX_PNG_BYTES) {
    throw new Error('Invalid watermark PNG size.');
  }
  if (!buf.subarray(0, 8).equals(PNG_MAGIC)) {
    throw new Error('Watermark image must be a valid transparent PNG.');
  }
  return buf;
}

export function createWatermarkJob(params: {
  originalName: string;
  config: WatermarkConfig;
}): WatermarkJob {
  pruneExpiredWatermarkJobs();
  const jobId = crypto.randomUUID();
  const baseSlug =
    path
      .basename(params.originalName, path.extname(params.originalName))
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 36) || 'video';
  const suffix = params.config.enabled ? 'deenwithiqbal-watermark' : 'super-edit';
  const now = Date.now();

  const job: WatermarkJob = {
    jobId,
    status: 'queued',
    percent: 52,
    stageMessage: 'Video received. Preparing FFmpeg watermark pipeline...',
    watermarkEnabled: params.config.enabled,
    position: params.config.position,
    sizePercent: params.config.sizePercent,
    opacity: params.config.opacity,
    downloadFileName: `${baseSlug}-${suffix}.mp4`,
    createdAt: now,
    updatedAt: now,
  };

  watermarkJobs.set(jobId, job);
  return job;
}

export function updateWatermarkJob(
  jobId: string,
  patch: Partial<Omit<WatermarkJob, 'jobId' | 'createdAt'>>,
): void {
  const existing = watermarkJobs.get(jobId);
  if (!existing) return;
  Object.assign(existing, patch, { updatedAt: Date.now() });
}

export function getWatermarkJob(jobId: string): WatermarkJob | undefined {
  if (!UUID_REGEX.test(jobId)) return undefined;
  return watermarkJobs.get(jobId);
}

function pruneExpiredWatermarkJobs(): void {
  const now = Date.now();
  for (const [id, job] of watermarkJobs.entries()) {
    if (now - job.updatedAt > 20 * 60 * 1000) {
      watermarkJobs.delete(id);
      if (job.outputPath) {
        void fs.unlink(job.outputPath).catch(() => {});
      }
    }
  }
}

function buildOverlayCoords(position: WatermarkPosition): { x: string; y: string } {
  // Subtle ~3.5% safe margin relative to shortest edge, clamped cleanly inside frame
  const margin = 'max(14\\,round(min(W\\,H)*0.035))';
  switch (position) {
    case 'top-left':
      return { x: margin, y: margin };
    case 'top-right':
      return { x: `W-w-${margin}`, y: margin };
    case 'bottom-left':
      return { x: margin, y: `H-h-${margin}` };
    case 'bottom-right':
    default:
      return { x: `W-w-${margin}`, y: `H-h-${margin}` };
  }
}

async function runFfmpeg(args: string[]): Promise<void> {
  await execFileAsync('ffmpeg', args, {
    timeout: 180000,
    maxBuffer: 4 * 1024 * 1024,
  });
}

/**
 * Composites the transparent deenwithiqbal PNG watermark onto the full-resolution
 * input video across its entire duration using FFmpeg, preserving original audio
 * and high visual quality.
 */
export async function renderWatermarkedMp4(params: {
  inputPath: string;
  outputBaseDir: string;
  jobId: string;
  config: WatermarkConfig;
  onProgress?: (stage: string, percent: number) => void;
}): Promise<{ outputPath: string; sizeBytes: number }> {
  const resolvedBase = path.resolve(params.outputBaseDir);
  const resolvedInput = path.resolve(params.inputPath);
  if (!resolvedInput.startsWith(resolvedBase + path.sep)) {
    throw new Error('Invalid video input path.');
  }

  const outputPath = path.resolve(resolvedBase, `watermarked_${params.jobId}.mp4`);
  if (!outputPath.startsWith(resolvedBase + path.sep)) {
    throw new Error('Invalid watermark output path.');
  }

  // Case 1: User disabled watermark before export — export clean high-quality MP4
  if (!params.config.enabled) {
    params.onProgress?.('Exporting clean MP4 without watermark...', 74);
    try {
      await runFfmpeg([
        '-y',
        '-i',
        resolvedInput,
        '-c:v',
        'copy',
        '-c:a',
        'copy',
        '-movflags',
        '+faststart',
        outputPath,
      ]);
    } catch {
      await runFfmpeg([
        '-y',
        '-i',
        resolvedInput,
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-movflags',
        '+faststart',
        outputPath,
      ]);
    }
    const stat = await fs.stat(outputPath);
    return { outputPath, sizeBytes: stat.size };
  }

  // Case 2: Burn transparent deenwithiqbal watermark throughout the entire video
  if (!params.config.watermarkPngBase64) {
    throw new Error('Transparent watermark PNG was not provided.');
  }

  const pngBuffer = decodeAndValidatePng(params.config.watermarkPngBase64);
  const pngPath = path.resolve(resolvedBase, `wm_overlay_${params.jobId}.png`);
  if (!pngPath.startsWith(resolvedBase + path.sep)) {
    throw new Error('Invalid temporary PNG path.');
  }

  try {
    await fs.writeFile(pngPath, pngBuffer);
    params.onProgress?.('Rendering transparent deenwithiqbal watermark with FFmpeg...', 70);

    const ratio = (params.config.sizePercent / 100).toFixed(3);
    const alpha = params.config.opacity.toFixed(2);
    const { x, y } = buildOverlayCoords(params.config.position);

    // scale2ref scales the watermark PNG proportionally to the displayed video width (main_w),
    // applies the exact alpha opacity, and overlays it cleanly for 100% of the video duration.
    const filterComplex = [
      `[1:v][0:v]scale2ref=w=max(64\\,trunc(main_w*${ratio}/2)*2):h=-1[wm_scaled][base]`,
      `[wm_scaled]format=rgba,colorchannelmixer=aa=${alpha}[wm]`,
      `[base][wm]overlay=x=${x}:y=${y}:format=auto[vout]`,
    ].join(';');

    // First attempt: preserve original audio stream losslessly (-c:a copy)
    try {
      await runFfmpeg([
        '-y',
        '-i',
        resolvedInput,
        '-i',
        pngPath,
        '-filter_complex',
        filterComplex,
        '-map',
        '[vout]',
        '-map',
        '0:a?',
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'copy',
        '-movflags',
        '+faststart',
        outputPath,
      ]);
    } catch {
      // Fallback when source audio codec (e.g. Opus in WebM) requires AAC for MP4 container
      params.onProgress?.('Finalizing MP4 audio & video streams...', 86);
      await runFfmpeg([
        '-y',
        '-i',
        resolvedInput,
        '-i',
        pngPath,
        '-filter_complex',
        filterComplex,
        '-map',
        '[vout]',
        '-map',
        '0:a?',
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-movflags',
        '+faststart',
        outputPath,
      ]);
    }

    const stat = await fs.stat(outputPath);
    if (stat.size <= 0) {
      throw new Error('FFmpeg produced an empty MP4 output file.');
    }

    return { outputPath, sizeBytes: stat.size };
  } finally {
    await fs.unlink(pngPath).catch(() => {});
  }
}
