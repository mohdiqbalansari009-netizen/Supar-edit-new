import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import {
  analyzePublicYoutubeVideo,
  analyzeUploadedVideo,
  FreeTierApiError,
  sanitizeOutputLanguage,
  testFreeTierConnection,
} from './geminiFreeTier.js';
import {
  createAnalysisJob,
  createChunkSession,
  deleteChunkSession,
  getAnalysisJob,
  getChunkSession,
  isValidUuid,
  updateAnalysisJob,
} from './uploadJobs.js';
import {
  createWatermarkJob,
  getWatermarkJob,
  renderWatermarkedMp4,
  sanitizeWatermarkConfig,
  updateWatermarkJob,
} from './watermarkEngine.js';
import { inspectYoutubePublicMetadata, parseYoutubeUrl } from './youtubeUtils.js';

const MAX_VIDEO_BYTES = 40 * 1024 * 1024; // 40 MB free-tier friendly limit
const CHUNK_SIZE_BYTES = 1536 * 1024; // 1.5 MB per chunk (safe for all proxies)

const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-matroska',
  'video/3gpp',
  'video/3gpp2',
  'video/mpeg',
  'video/x-m4v',
  'video/mp4v-es',
  'video/x-msvideo',
]);

const ALLOWED_VIDEO_EXTS = new Set([
  '.mp4',
  '.mov',
  '.webm',
  '.mkv',
  '.3gp',
  '.3g2',
  '.mpeg',
  '.mpg',
  '.m4v',
  '.avi',
]);

export const uploadDir = path.join(os.tmpdir(), 'yt-shorts-seo-master-uploads');

function normalizeMime(rawMime: string): string {
  return (rawMime || '').split(';')[0].trim().toLowerCase();
}

function isSupportedVideo(rawMime: string, fileName: string): boolean {
  const mime = normalizeMime(rawMime);
  const ext = path.extname(fileName || '').toLowerCase();
  return (
    ALLOWED_VIDEO_MIMES.has(mime) ||
    mime.startsWith('video/') ||
    ((!mime || mime === 'application/octet-stream') && ALLOWED_VIDEO_EXTS.has(ext))
  );
}

function inferVideoMimeFromParts(rawMime: string, fileName: string): string {
  const mime = normalizeMime(rawMime);
  if (ALLOWED_VIDEO_MIMES.has(mime)) return mime;
  const ext = path.extname(fileName || '').toLowerCase();
  if (ext === '.mov') return 'video/quicktime';
  if (ext === '.webm') return 'video/webm';
  if (ext === '.mkv') return 'video/x-matroska';
  if (ext === '.3gp' || ext === '.3g2') return 'video/3gpp';
  if (ext === '.mpeg' || ext === '.mpg') return 'video/mpeg';
  return 'video/mp4';
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdir(uploadDir, { recursive: true })
      .then(() => cb(null, uploadDir))
      .catch((err) => cb(err as Error, uploadDir));
  },
  filename: (_req, file, cb) => {
    const ext =
      path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10) || '.mp4';
    cb(null, `short_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_VIDEO_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (isSupportedVideo(file.mimetype, file.originalname)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          `Unsupported video format (${file.mimetype || path.extname(file.originalname) || 'unknown'}). Please upload MP4, MOV, WebM, MKV, or 3GP.`,
        ),
      );
    }
  },
});

/**
 * Builds the Express API application without dev-only Vite middleware so it runs
 * identically inside AI Studio (server.ts) and Vercel Serverless Functions (api/index.ts).
 */
export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);

  // Enforce strict JSON + no-store headers on all /api routes
  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/free-tier-status', async (_req: Request, res: Response) => {
    const status = await testFreeTierConnection();
    res.status(200).json(status);
  });

  app.post('/api/youtube/inspect', async (req: Request, res: Response) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    const parsed = parseYoutubeUrl(rawUrl);
    if (!parsed) {
      res.status(400).json({
        error:
          'Invalid YouTube URL. Supported formats: youtube.com/shorts/VIDEO_ID, youtube.com/watch?v=VIDEO_ID, or youtu.be/VIDEO_ID.',
        code: 'INVALID_YOUTUBE_URL',
      });
      return;
    }

    const inspection = await inspectYoutubePublicMetadata(rawUrl);
    if (!inspection) {
      res.status(400).json({
        error: 'Could not parse this YouTube URL.',
        code: 'INVALID_YOUTUBE_URL',
      });
      return;
    }

    res.json(inspection);
  });

  app.post('/api/analyze-youtube', async (req: Request, res: Response) => {
    req.setTimeout?.(180000);
    res.setTimeout?.(180000);

    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    const outputLanguage = sanitizeOutputLanguage(req.body?.outputLanguage);

    const parsed = parseYoutubeUrl(rawUrl);
    if (!parsed) {
      res.status(400).json({
        error:
          'Invalid YouTube URL. Please enter a valid YouTube Shorts, Watch, or youtu.be link.',
        code: 'INVALID_YOUTUBE_URL',
      });
      return;
    }

    try {
      const metadata = await inspectYoutubePublicMetadata(rawUrl);
      if (metadata && !metadata.metadataAvailable) {
        res.status(422).json({
          error:
            metadata.message ||
            'Public YouTube access is unavailable for this video. Please upload the video file directly instead.',
          code: 'YOUTUBE_DIRECT_UNAVAILABLE',
          suggestUpload: true,
        });
        return;
      }

      const result = await analyzePublicYoutubeVideo({
        canonicalUrl: parsed.canonicalUrl,
        videoId: parsed.videoId,
        title: metadata?.title,
        authorName: metadata?.authorName,
        thumbnailUrl: metadata?.thumbnailUrl,
        outputLanguage,
      });

      res.json(result);
    } catch (err) {
      if (err instanceof FreeTierApiError) {
        res.status(err.statusCode).json({
          error: err.message,
          apiError: err.apiError,
          modelAttempted: err.modelAttempted,
          code: err.code,
          suggestUpload: Boolean(err.suggestUpload),
        });
        return;
      }
      const detail = err instanceof Error ? err.message : String(err);
      res.status(500).json({
        error:
          'Unexpected error while analyzing the YouTube video. Try uploading the video file directly.',
        apiError: detail.slice(0, 300),
        code: 'ANALYSIS_FAILED',
        suggestUpload: true,
      });
    }
  });

  // =========================================================================
  // CHUNKED UPLOAD + ASYNC JOB ENDPOINTS
  // =========================================================================

  app.post('/api/upload/init', async (req: Request, res: Response) => {
    const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName.trim() : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : '';
    const fileSizeBytes = Number(req.body?.fileSizeBytes);
    const totalChunks = Number(req.body?.totalChunks);
    const outputLanguage = sanitizeOutputLanguage(req.body?.outputLanguage);
    const parsedDuration = Number(req.body?.durationSeconds);
    const durationSeconds =
      Number.isFinite(parsedDuration) && parsedDuration > 0 && parsedDuration < 7200
        ? Math.round(parsedDuration)
        : undefined;

    if (!fileName || !Number.isFinite(fileSizeBytes) || fileSizeBytes <= 0) {
      res.status(400).json({
        error: 'Invalid video upload metadata.',
        code: 'INVALID_FILE_TYPE',
      });
      return;
    }

    if (fileSizeBytes > MAX_VIDEO_BYTES) {
      res.status(413).json({
        error:
          'Video exceeds the 40 MB free-tier upload limit. Please trim or compress your Short under 40 MB.',
        code: 'FILE_TOO_LARGE',
      });
      return;
    }

    if (!isSupportedVideo(mimeType, fileName)) {
      res.status(400).json({
        error: `Unsupported video format (${mimeType || path.extname(fileName) || 'unknown'}). Please upload MP4, MOV, WebM, MKV, or 3GP.`,
        code: 'INVALID_FILE_TYPE',
      });
      return;
    }

    if (!Number.isInteger(totalChunks) || totalChunks < 1 || totalChunks > 64) {
      res.status(400).json({
        error: 'Invalid chunk count.',
        code: 'INVALID_FILE_TYPE',
      });
      return;
    }

    try {
      await fs.mkdir(uploadDir, { recursive: true });
      const session = createChunkSession({
        baseDir: uploadDir,
        originalName: fileName,
        mimeType: inferVideoMimeFromParts(mimeType, fileName),
        expectedSizeBytes: fileSizeBytes,
        totalChunks,
        outputLanguage,
        durationSeconds,
      });

      res.status(200).json({
        uploadId: session.uploadId,
        chunkSize: CHUNK_SIZE_BYTES,
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      res.status(500).json({
        error: 'Failed to initialize video upload session.',
        apiError: detail,
        code: 'ANALYSIS_FAILED',
      });
    }
  });

  app.post(
    '/api/upload/chunk',
    express.raw({ type: 'application/octet-stream', limit: '2mb' }),
    async (req: Request, res: Response) => {
      const uploadId = typeof req.query.uploadId === 'string' ? req.query.uploadId : '';
      const chunkIndex = Number(req.query.chunkIndex);

      if (!isValidUuid(uploadId)) {
        res.status(400).json({ error: 'Invalid upload session ID.', code: 'ANALYSIS_FAILED' });
        return;
      }

      const session = getChunkSession(uploadId);
      if (!session) {
        res.status(404).json({
          error: 'Upload session expired or not found. Please retry uploading.',
          code: 'ANALYSIS_FAILED',
        });
        return;
      }

      if (!Number.isInteger(chunkIndex) || chunkIndex !== session.nextChunkIndex) {
        res.status(400).json({
          error: `Out-of-order upload chunk (expected ${session.nextChunkIndex}, got ${chunkIndex}).`,
          code: 'ANALYSIS_FAILED',
        });
        return;
      }

      const bodyBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (bodyBuffer.length === 0) {
        res.status(400).json({ error: 'Empty upload chunk received.', code: 'ANALYSIS_FAILED' });
        return;
      }

      if (session.receivedBytes + bodyBuffer.length > MAX_VIDEO_BYTES) {
        deleteChunkSession(uploadId);
        await fs.unlink(session.filePath).catch(() => {});
        res.status(413).json({
          error: 'Uploaded video exceeded the 40 MB free-tier limit.',
          code: 'FILE_TOO_LARGE',
        });
        return;
      }

      const resolvedTemp = path.resolve(session.filePath);
      const resolvedBase = path.resolve(uploadDir);
      if (!resolvedTemp.startsWith(resolvedBase + path.sep)) {
        res.status(400).json({ error: 'Invalid upload path.', code: 'ANALYSIS_FAILED' });
        return;
      }

      try {
        await fs.appendFile(resolvedTemp, bodyBuffer);
        session.receivedBytes += bodyBuffer.length;
        session.nextChunkIndex += 1;

        res.status(200).json({
          ok: true,
          uploadId,
          receivedChunks: session.nextChunkIndex,
          totalChunks: session.totalChunks,
          receivedBytes: session.receivedBytes,
        });
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err);
        res.status(500).json({
          error: 'Failed to save uploaded video chunk.',
          apiError: detail,
          code: 'ANALYSIS_FAILED',
        });
      }
    },
  );

  app.post('/api/upload/complete', async (req: Request, res: Response) => {
    const uploadId = typeof req.body?.uploadId === 'string' ? req.body.uploadId : '';
    if (!isValidUuid(uploadId)) {
      res.status(400).json({ error: 'Invalid upload session ID.', code: 'ANALYSIS_FAILED' });
      return;
    }

    const session = getChunkSession(uploadId);
    if (!session) {
      res.status(404).json({
        error: 'Upload session not found or already started.',
        code: 'ANALYSIS_FAILED',
      });
      return;
    }

    if (session.nextChunkIndex < session.totalChunks || session.receivedBytes === 0) {
      res.status(400).json({
        error: `Upload incomplete (${session.nextChunkIndex}/${session.totalChunks} chunks received).`,
        code: 'ANALYSIS_FAILED',
      });
      return;
    }

    deleteChunkSession(uploadId);
    const job = createAnalysisJob({
      fileName: session.originalName,
      fileSizeBytes: session.receivedBytes,
    });

    res.status(202).json({
      jobId: job.jobId,
      status: job.status,
      stage: job.stage,
      percent: job.percent,
      stageMessage: job.stageMessage,
    });

    // Backend hard watchdog (210s) — aligned with frontend async polling so client always gets real failure reason
    const BACKEND_JOB_WATCHDOG_MS = 210_000;
    let settled = false;
    const watchdog = setTimeout(() => {
      if (settled) return;
      settled = true;
      console.error(`[SUPER EDIT Job] Watchdog timeout jobId=${job.jobId} after 210s`);
      updateAnalysisJob(job.jobId, {
        status: 'failed',
        stage: 'failed',
        percent: 100,
        stageMessage: 'Analysis timed out.',
        error:
          'Video analysis exceeded the server processing limit on Gemini Free Tier. Please retry or try a shorter clip.',
        apiError: 'Backend watchdog triggered after 210s waiting for Gemini API.',
        code: 'ANALYSIS_FAILED',
      });
    }, BACKEND_JOB_WATCHDOG_MS);

    void (async () => {
      try {
        updateAnalysisJob(job.jobId, {
          status: 'processing',
          stage: 'processing',
          percent: 42,
          stageMessage: 'Processing video and preparing Gemini Free Tier upload...',
        });

        const result = await analyzeUploadedVideo({
          filePath: session.filePath,
          originalName: session.originalName,
          mimeType: session.mimeType,
          fileSizeBytes: session.receivedBytes,
          durationSeconds: session.durationSeconds,
          outputLanguage: session.outputLanguage,
          onProgress: (update) => {
            if (settled) return;
            updateAnalysisJob(job.jobId, {
              status: update.stage === 'analyzing' ? 'analyzing' : 'processing',
              stage: update.stage,
              percent: update.percent,
              stageMessage: update.message,
              geminiFileState: update.geminiFileState,
              transportMode: update.transportMode,
            });
          },
        });

        if (settled) return;
        settled = true;
        clearTimeout(watchdog);

        updateAnalysisJob(job.jobId, {
          status: 'completed',
          stage: 'results',
          percent: 100,
          stageMessage: 'Analysis complete. Results ready.',
          geminiFileState: 'ACTIVE',
          result,
        });
      } catch (err) {
        if (settled) return;
        settled = true;
        clearTimeout(watchdog);

        if (err instanceof FreeTierApiError) {
          updateAnalysisJob(job.jobId, {
            status: 'failed',
            stage: 'failed',
            percent: 100,
            stageMessage: 'Analysis failed.',
            error: err.message,
            apiError: err.apiError,
            modelAttempted: err.modelAttempted,
            code: err.code,
          });
        } else {
          const detail = err instanceof Error ? err.message : String(err);
          updateAnalysisJob(job.jobId, {
            status: 'failed',
            stage: 'failed',
            percent: 100,
            stageMessage: 'Analysis failed.',
            error: 'Video analysis failed unexpectedly on the server.',
            apiError: detail.slice(0, 350),
            code: 'ANALYSIS_FAILED',
          });
        }
      } finally {
        clearTimeout(watchdog);
        await fs.unlink(session.filePath).catch(() => {});
      }
    })();
  });

  app.get('/api/jobs/:jobId', (req: Request, res: Response) => {
    const jobId = req.params.jobId;
    if (!isValidUuid(jobId)) {
      res.status(400).json({ error: 'Invalid analysis job ID.', code: 'ANALYSIS_FAILED' });
      return;
    }

    const job = getAnalysisJob(jobId);
    if (!job) {
      res.status(404).json({
        error: 'Analysis job not found or expired. Please start a new analysis.',
        code: 'ANALYSIS_FAILED',
      });
      return;
    }

    res.status(200).json(job);
  });

  // =========================================================================
  // MY LOGO / WATERMARK (deenwithiqbal) REAL FFMPEG MP4 EXPORT ROUTES
  // =========================================================================

  app.post('/api/watermark/export', async (req: Request, res: Response) => {
    const uploadId = typeof req.body?.uploadId === 'string' ? req.body.uploadId : '';
    if (!isValidUuid(uploadId)) {
      res.status(400).json({ error: 'Invalid upload session ID.', code: 'ANALYSIS_FAILED' });
      return;
    }

    const session = getChunkSession(uploadId);
    if (!session) {
      res.status(404).json({
        error: 'Upload session not found or expired. Please try exporting again.',
        code: 'ANALYSIS_FAILED',
      });
      return;
    }

    if (session.nextChunkIndex < session.totalChunks || session.receivedBytes === 0) {
      res.status(400).json({
        error: `Upload incomplete (${session.nextChunkIndex}/${session.totalChunks} chunks received).`,
        code: 'ANALYSIS_FAILED',
      });
      return;
    }

    const config = sanitizeWatermarkConfig((req.body ?? {}) as Record<string, unknown>);
    if (config.enabled && !config.watermarkPngBase64) {
      res.status(400).json({
        error: 'Watermark image data missing. Please click "Insert My Logo" and try again.',
        code: 'ANALYSIS_FAILED',
      });
      return;
    }

    deleteChunkSession(uploadId);
    const job = createWatermarkJob({
      originalName: session.originalName,
      config,
    });

    res.status(202).json({
      jobId: job.jobId,
      status: job.status,
      percent: job.percent,
      stageMessage: job.stageMessage,
      downloadFileName: job.downloadFileName,
    });

    void (async () => {
      try {
        updateWatermarkJob(job.jobId, {
          status: 'processing',
          percent: 62,
          stageMessage: config.enabled
            ? 'Applying deenwithiqbal watermark across the full video with FFmpeg...'
            : 'Exporting clean MP4 with FFmpeg...',
        });

        const rendered = await renderWatermarkedMp4({
          inputPath: session.filePath,
          outputBaseDir: uploadDir,
          jobId: job.jobId,
          config,
          onProgress: (stage, percent) => {
            updateWatermarkJob(job.jobId, {
              status: 'processing',
              percent,
              stageMessage: stage,
            });
          },
        });

        updateWatermarkJob(job.jobId, {
          status: 'completed',
          percent: 100,
          stageMessage: 'MP4 export complete and ready to download.',
          outputPath: rendered.outputPath,
          outputSizeBytes: rendered.sizeBytes,
        });
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err);
        updateWatermarkJob(job.jobId, {
          status: 'failed',
          percent: 100,
          stageMessage: 'Watermark export failed.',
          error: 'FFmpeg failed to render the watermarked MP4 video.',
          apiError: detail.slice(0, 350),
        });
      } finally {
        await fs.unlink(session.filePath).catch(() => {});
      }
    })();
  });

  app.get('/api/watermark/jobs/:jobId', (req: Request, res: Response) => {
    const jobId = req.params.jobId;
    if (!isValidUuid(jobId)) {
      res.status(400).json({ error: 'Invalid export job ID.' });
      return;
    }

    const job = getWatermarkJob(jobId);
    if (!job) {
      res.status(404).json({ error: 'Export job not found or expired.' });
      return;
    }

    res.status(200).json({
      jobId: job.jobId,
      status: job.status,
      percent: job.percent,
      stageMessage: job.stageMessage,
      watermarkEnabled: job.watermarkEnabled,
      position: job.position,
      sizePercent: job.sizePercent,
      opacity: job.opacity,
      outputSizeBytes: job.outputSizeBytes,
      downloadFileName: job.downloadFileName,
      downloadUrl: job.status === 'completed' ? `/api/watermark/download/${job.jobId}` : undefined,
      error: job.error,
      apiError: job.apiError,
    });
  });

  app.get('/api/watermark/download/:jobId', async (req: Request, res: Response) => {
    const jobId = req.params.jobId;
    if (!isValidUuid(jobId)) {
      res.status(400).json({ error: 'Invalid export job ID.' });
      return;
    }

    const job = getWatermarkJob(jobId);
    if (!job || job.status !== 'completed' || !job.outputPath) {
      res.status(404).json({ error: 'Exported MP4 is not ready or has expired.' });
      return;
    }

    const resolvedOut = path.resolve(job.outputPath);
    const resolvedBase = path.resolve(uploadDir);
    if (!resolvedOut.startsWith(resolvedBase + path.sep)) {
      res.status(400).json({ error: 'Invalid file path.' });
      return;
    }

    try {
      await fs.access(resolvedOut);
    } catch {
      res.status(404).json({ error: 'Exported MP4 file has expired. Please export again.' });
      return;
    }

    const isInlinePreview = req.query.preview === '1';
    const safeFilename = job.downloadFileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader(
      'Content-Disposition',
      `${isInlinePreview ? 'inline' : 'attachment'}; filename="${safeFilename}"`,
    );
    res.sendFile(resolvedOut);
  });

  // =========================================================================
  // DIRECT SINGLE-SHOT MULTIPART UPLOAD ENDPOINT
  // =========================================================================

  app.post('/api/analyze-video', (req: Request, res: Response) => {
    req.setTimeout?.(180000);
    res.setTimeout?.(180000);

    upload.single('video')(req, res, async (uploadErr: unknown) => {
      if (uploadErr) {
        if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            error:
              'Video exceeds the 40 MB free-tier upload limit. Please trim or compress your Short under 40 MB.',
            apiError: uploadErr.message,
            code: 'FILE_TOO_LARGE',
          });
          return;
        }
        const msg = uploadErr instanceof Error ? uploadErr.message : 'Video upload failed.';
        res.status(400).json({
          error: msg,
          apiError: msg,
          code: 'INVALID_FILE_TYPE',
        });
        return;
      }

      const file = req.file;
      if (!file) {
        res.status(400).json({
          error: 'No video file received. Please select an MP4, MOV, or WebM video.',
          code: 'INVALID_FILE_TYPE',
        });
        return;
      }

      const resolvedTemp = path.resolve(file.path);
      const resolvedBase = path.resolve(uploadDir);
      if (!resolvedTemp.startsWith(resolvedBase + path.sep)) {
        res.status(400).json({ error: 'Invalid upload path.', code: 'ANALYSIS_FAILED' });
        return;
      }

      const outputLanguage = sanitizeOutputLanguage(req.body?.outputLanguage);
      const parsedDuration = Number(req.body?.durationSeconds);
      const durationSeconds =
        Number.isFinite(parsedDuration) && parsedDuration > 0 && parsedDuration < 7200
          ? Math.round(parsedDuration)
          : undefined;

      try {
        const result = await analyzeUploadedVideo({
          filePath: resolvedTemp,
          originalName: file.originalname.slice(0, 160),
          mimeType: inferVideoMimeFromParts(file.mimetype, file.originalname),
          fileSizeBytes: file.size,
          durationSeconds,
          outputLanguage,
        });
        res.json(result);
      } catch (err) {
        if (err instanceof FreeTierApiError) {
          res.status(err.statusCode).json({
            error: err.message,
            apiError: err.apiError,
            modelAttempted: err.modelAttempted,
            code: err.code,
          });
          return;
        }
        const detail = err instanceof Error ? err.message : String(err);
        res.status(500).json({
          error: 'Video analysis failed unexpectedly. Please verify your clip and try again.',
          apiError: detail.slice(0, 300),
          code: 'ANALYSIS_FAILED',
        });
      } finally {
        await fs.unlink(resolvedTemp).catch(() => {});
      }
    });
  });

  // Return JSON for any unmatched /api route (never fall through to HTML)
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Global error handler for API JSON consistency
  app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api')) {
      res.status(500).json({
        error: err.message || 'Internal server error.',
        apiError: err.message || 'Internal server error.',
        code: 'ANALYSIS_FAILED',
      });
      return;
    }
    next(err);
  });

  return app;
}
