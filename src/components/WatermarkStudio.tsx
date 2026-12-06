import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  RefreshCw,
  RotateCcw,
  Stamp,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ApiErrorResponse, WatermarkPosition } from '../types/analysis';
import type { Translations } from '../i18n/translations';
import { formatBytes, formatDuration } from '../utils/formatters';
import { safeFetchJson } from '../utils/apiClient';
import {
  renderDeenwithiqbalWatermarkPng,
  WATERMARK_BRAND_NAME,
} from '../utils/watermarkPng';

const CHUNK_SIZE_BYTES = 1536 * 1024; // 1.5 MB chunks for Android & preview proxy reliability

interface WatermarkJobStatus {
  jobId: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  percent: number;
  stageMessage: string;
  watermarkEnabled: boolean;
  position: WatermarkPosition;
  sizePercent: number;
  opacity: number;
  outputSizeBytes?: number;
  downloadUrl?: string;
  downloadFileName: string;
  error?: string;
  apiError?: string;
}

interface WatermarkStudioProps {
  selectedFile: File | null;
  previewUrl: string | null;
  videoDuration: number | undefined;
  onSelectFile: (file: File) => void;
  onDurationLoaded: (seconds: number) => void;
  onClearFile: () => void;
  autoInsertSignal?: number;
  t: Translations['watermark'];
}

const POSITION_ORDER: WatermarkPosition[] = [
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
];

export function WatermarkStudio({
  selectedFile,
  previewUrl,
  videoDuration,
  onSelectFile,
  onDurationLoaded,
  onClearFile,
  autoInsertSignal = 0,
  t,
}: WatermarkStudioProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Watermark settings — default bottom-right, subtle size & opacity
  const [watermarkInserted, setWatermarkInserted] = useState(false);
  const [watermarkEnabled, setWatermarkEnabled] = useState(true);
  const [position, setPosition] = useState<WatermarkPosition>('bottom-right');
  const [sizePercent, setSizePercent] = useState(18);
  const [opacity, setOpacity] = useState(0.72);

  // Export state
  const [isExporting, setIsExporting] = useState(false);
  const [exportPercent, setExportPercent] = useState(0);
  const [exportStage, setExportStage] = useState('');
  const [exportError, setExportError] = useState<ApiErrorResponse | null>(null);
  const [completedExport, setCompletedExport] = useState<{
    downloadUrl: string;
    previewVideoUrl: string;
    downloadFileName: string;
    outputSizeBytes?: number;
    watermarkApplied: boolean;
  } | null>(null);

  const watermarkPngDataUrl = useMemo(() => {
    try {
      return renderDeenwithiqbalWatermarkPng();
    } catch {
      return '';
    }
  }, []);

  const isOverlayVisible = watermarkInserted && watermarkEnabled;

  useEffect(() => {
    if (autoInsertSignal > 0 && selectedFile) {
      setWatermarkInserted(true);
      setWatermarkEnabled(true);
      setCompletedExport(null);
      setExportError(null);
    }
  }, [autoInsertSignal, selectedFile]);

  const handleFileChange = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (file.size > 40 * 1024 * 1024) {
      setExportError({
        error: `This video is ${formatBytes(file.size)}, which exceeds the 40 MB upload limit. Please choose a video under 40 MB.`,
        code: 'ANALYSIS_FAILED',
      });
      return;
    }
    setCompletedExport(null);
    setExportError(null);
    onSelectFile(file);
  };

  const handleInsertMyLogo = () => {
    setWatermarkInserted(true);
    setWatermarkEnabled(true);
    setCompletedExport(null);
    setExportError(null);
  };

  const handleResetDefaults = () => {
    setPosition('bottom-right');
    setSizePercent(18);
    setOpacity(0.72);
    setWatermarkInserted(true);
    setWatermarkEnabled(true);
    setCompletedExport(null);
  };

  const handleExportMp4 = async () => {
    if (!selectedFile || isExporting) return;

    const shouldApplyWatermark = watermarkInserted && watermarkEnabled;
    setIsExporting(true);
    setExportError(null);
    setCompletedExport(null);
    setExportPercent(5);
    setExportStage(t.progressUploading);

    try {
      const totalChunks = Math.max(1, Math.ceil(selectedFile.size / CHUNK_SIZE_BYTES));

      // Step 1: Init chunked upload session
      const initRes = await safeFetchJson<{ uploadId: string; chunkSize: number }>(
        '/api/upload/init',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: selectedFile.name,
            mimeType: selectedFile.type || 'video/mp4',
            fileSizeBytes: selectedFile.size,
            totalChunks,
            outputLanguage: 'English',
            durationSeconds: videoDuration ? Math.round(videoDuration) : undefined,
          }),
        },
      );

      if (!initRes.ok || !initRes.data?.uploadId) {
        setExportError(
          initRes.error || {
            error: 'Could not initialize video upload session for watermarking.',
            code: 'ANALYSIS_FAILED',
          },
        );
        return;
      }

      const { uploadId } = initRes.data;
      const chunkSize = initRes.data.chunkSize || CHUNK_SIZE_BYTES;

      // Step 2: Upload 1.5 MB binary chunks (Android & proxy safe)
      for (let i = 0; i < totalChunks; i++) {
        const start = i * chunkSize;
        const end = Math.min(selectedFile.size, start + chunkSize);
        const slice = selectedFile.slice(start, end);

        setExportStage(`${t.progressUploading} (${i + 1}/${totalChunks})`);

        const chunkRes = await safeFetchJson<{
          ok: boolean;
          receivedChunks: number;
          totalChunks: number;
        }>(`/api/upload/chunk?uploadId=${encodeURIComponent(uploadId)}&chunkIndex=${i}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: slice,
        });

        if (!chunkRes.ok || !chunkRes.data?.ok) {
          setExportError(
            chunkRes.error || {
              error: `Video upload interrupted at chunk ${i + 1} of ${totalChunks}.`,
              code: 'ANALYSIS_FAILED',
            },
          );
          return;
        }

        const pct = Math.min(48, Math.round(((i + 1) / totalChunks) * 43) + 5);
        setExportPercent(pct);
      }

      // Step 3: Trigger real server-side FFmpeg watermark export job
      setExportPercent(52);
      setExportStage(t.progressRendering);

      const pngPayload = shouldApplyWatermark
        ? watermarkPngDataUrl || renderDeenwithiqbalWatermarkPng()
        : undefined;

      const startRes = await safeFetchJson<{
        jobId: string;
        status: string;
        percent: number;
        stageMessage: string;
        downloadFileName: string;
      }>('/api/watermark/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uploadId,
          enabled: shouldApplyWatermark,
          position,
          sizePercent,
          opacity,
          watermarkPngBase64: pngPayload,
        }),
      });

      if (!startRes.ok || !startRes.data?.jobId) {
        setExportError(
          startRes.error || {
            error: 'Could not start FFmpeg MP4 export job on the server.',
            code: 'ANALYSIS_FAILED',
          },
        );
        return;
      }

      const { jobId } = startRes.data;

      // Step 4: Poll FFmpeg render status until complete
      const maxPolls = 150; // up to ~3 minutes for large HD videos
      for (let poll = 0; poll < maxPolls; poll++) {
        await new Promise((resolve) => setTimeout(resolve, 1200));

        const statusRes = await safeFetchJson<WatermarkJobStatus>(
          `/api/watermark/jobs/${encodeURIComponent(jobId)}`,
        );

        if (!statusRes.ok || !statusRes.data) {
          setExportError(
            statusRes.error || {
              error: 'Lost connection while checking FFmpeg export progress.',
              code: 'ANALYSIS_FAILED',
            },
          );
          return;
        }

        const job = statusRes.data;
        if (typeof job.percent === 'number') {
          setExportPercent(Math.max(52, Math.min(99, job.percent)));
        }
        if (job.stageMessage) {
          setExportStage(job.stageMessage);
        }

        if (job.status === 'completed' && job.downloadUrl) {
          setExportPercent(100);
          setCompletedExport({
            downloadUrl: job.downloadUrl,
            previewVideoUrl: `${job.downloadUrl}?preview=1`,
            downloadFileName: job.downloadFileName,
            outputSizeBytes: job.outputSizeBytes,
            watermarkApplied: job.watermarkEnabled,
          });
          return;
        }

        if (job.status === 'failed') {
          setExportError({
            error: job.error || 'FFmpeg failed while rendering the watermarked MP4.',
            apiError: job.apiError,
            code: 'ANALYSIS_FAILED',
          });
          return;
        }
      }

      setExportError({
        error: 'MP4 export timed out. Please try a shorter video clip.',
        code: 'ANALYSIS_FAILED',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const overlayPositionStyle = (() => {
    const inset = '3.5%';
    switch (position) {
      case 'top-left':
        return { top: inset, left: inset };
      case 'top-right':
        return { top: inset, right: inset };
      case 'bottom-left':
        return { bottom: inset, left: inset };
      case 'bottom-right':
      default:
        return { bottom: inset, right: inset };
    }
  })();

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight font-display">
            {t.title}
          </h1>
          <p className="text-sm text-slate-400 mt-1">{t.subtitle}</p>
        </div>

        {/* One-Click "Insert My Logo" Primary Action */}
        <button
          type="button"
          onClick={handleInsertMyLogo}
          disabled={!selectedFile || isExporting}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
            isOverlayVisible
              ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-500/45 hover:bg-emerald-500/20'
              : 'bg-gradient-to-r from-violet-600 via-blue-600 to-sky-500 hover:from-violet-500 hover:via-blue-500 hover:to-sky-400 text-white'
          }`}
        >
          {isOverlayVisible ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>{t.insertButton}</span>
            </>
          ) : (
            <>
              <Stamp className="w-4 h-4" />
              <span>{t.insertButton}</span>
            </>
          )}
        </button>
      </div>

      {/* Hidden File Input (Android Gallery + Desktop compatible) */}
      <input
        ref={inputRef}
        type="file"
        accept="video/*,.mp4,.mov,.webm,.mkv,.3gp"
        onChange={(e) => {
          handleFileChange(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Empty Video State */}
      {!selectedFile || !previewUrl ? (
        <div className="border border-dashed border-slate-700/90 hover:border-blue-500/60 bg-[#0b0d17] rounded-xl p-8 sm:p-12 text-center space-y-4 transition-colors">
          <div className="w-12 h-12 mx-auto rounded-xl bg-gradient-to-br from-violet-600/25 to-sky-500/20 border border-blue-500/35 flex items-center justify-center">
            <Film className="w-6 h-6 text-sky-400" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-base font-semibold text-white">{t.selectVideoTitle}</h2>
            <p className="text-xs text-slate-400 leading-relaxed">{t.selectVideoSubtitle}</p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-violet-600 via-blue-600 to-sky-500 hover:from-violet-500 hover:via-blue-500 hover:to-sky-400 rounded-lg transition-all whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {t.chooseVideoButton}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Live Video Preview with Real Transparent Watermark Overlay */}
          <div className="lg:col-span-7 border border-slate-800/80 bg-[#0b0d17] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100 truncate">
                  {selectedFile.name}
                </div>
                <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                  {formatBytes(selectedFile.size)}
                  {videoDuration ? ` · ${formatDuration(videoDuration)}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t.replaceVideoButton}</span>
                </button>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => {
                    setCompletedExport(null);
                    setExportError(null);
                    onClearFile();
                  }}
                  aria-label={t.removeVideoButton}
                  className="p-1.5 text-slate-400 hover:text-rose-400 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Video Stage: inline-block wrapper hugs exact video dimensions so corner overlay is WYSIWYG */}
            <div className="p-4 bg-[#05060b] flex items-center justify-center min-h-[280px]">
              <div className="relative inline-block max-w-full leading-none select-none overflow-hidden rounded-lg">
                <video
                  src={previewUrl}
                  controls
                  playsInline
                  preload="metadata"
                  onLoadedMetadata={(e) => {
                    const dur = e.currentTarget.duration;
                    if (Number.isFinite(dur) && dur > 0) {
                      onDurationLoaded(dur);
                    }
                  }}
                  className="block max-h-[460px] w-auto max-w-full rounded-lg bg-black"
                />

                {/* Live Transparent deenwithiqbal Watermark Overlay (matches FFmpeg render) */}
                {isOverlayVisible && watermarkPngDataUrl && (
                  <img
                    src={watermarkPngDataUrl}
                    alt={`${WATERMARK_BRAND_NAME} watermark preview`}
                    draggable={false}
                    style={{
                      ...overlayPositionStyle,
                      width: `${sizePercent}%`,
                      opacity,
                    }}
                    className="pointer-events-none absolute z-10 h-auto max-w-[36%] transition-[opacity,width] duration-150"
                  />
                )}
              </div>
            </div>

            <div className="px-4 py-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>{t.fullDurationNote}</span>
              <span className="font-mono text-sky-300 shrink-0">{WATERMARK_BRAND_NAME}</span>
            </div>
          </div>

          {/* Right Column: Watermark Controls + Real FFmpeg MP4 Export */}
          <div className="lg:col-span-5 space-y-4">
            <div className="border border-slate-800/80 bg-[#0b0d17] rounded-xl p-4 sm:p-5 space-y-5">
              {/* Brand Preview Strip + Quick Insert Button */}
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
                <div className="space-y-1 min-w-0">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
                    {t.brandLabel}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white font-display">
                      {WATERMARK_BRAND_NAME}
                    </span>
                    {isOverlayVisible && (
                      <span className="text-[11px] font-medium text-emerald-400">
                        · {t.insertedBadge}
                      </span>
                    )}
                  </div>
                </div>
                {watermarkPngDataUrl && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-[#05060b] border border-slate-800 shrink-0">
                    <img
                      src={watermarkPngDataUrl}
                      alt={WATERMARK_BRAND_NAME}
                      className="h-6 w-auto"
                      style={{ opacity }}
                    />
                  </div>
                )}
              </div>

              {/* Prompt to click Insert My Logo if not inserted yet */}
              {!watermarkInserted && (
                <button
                  type="button"
                  onClick={handleInsertMyLogo}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-gradient-to-r from-violet-600 via-blue-600 to-sky-500 hover:from-violet-500 hover:via-blue-500 hover:to-sky-400 rounded-lg transition-all cursor-pointer"
                >
                  <Stamp className="w-4 h-4" />
                  <span>{t.insertButton}</span>
                </button>
              )}

              {/* Enable / Disable Watermark Before Export */}
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100">{t.enableLabel}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{t.enableHint}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isOverlayVisible}
                  onClick={() => {
                    if (!watermarkInserted) {
                      setWatermarkInserted(true);
                      setWatermarkEnabled(true);
                    } else {
                      setWatermarkEnabled((prev) => !prev);
                    }
                    setCompletedExport(null);
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    isOverlayVisible
                      ? 'bg-gradient-to-r from-violet-600 to-sky-500'
                      : 'bg-slate-800 border border-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      isOverlayVisible ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* 4-Corner Position Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-200">{t.positionLabel}</label>
                  <button
                    type="button"
                    onClick={handleResetDefaults}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t.resetButton}</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {POSITION_ORDER.map((pos) => {
                    const active = position === pos;
                    return (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => {
                          setPosition(pos);
                          if (!watermarkInserted) setWatermarkInserted(true);
                          setWatermarkEnabled(true);
                          setCompletedExport(null);
                        }}
                        className={`px-3 py-2.5 text-xs font-medium rounded-lg border transition-colors text-left flex items-center justify-between gap-2 cursor-pointer ${
                          active
                            ? 'bg-gradient-to-r from-violet-600/22 via-blue-600/18 to-sky-500/15 border-blue-500/55 text-white'
                            : 'bg-[#070912] border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                        }`}
                      >
                        <span className="truncate">{t.positions[pos]}</span>
                        <span
                          aria-hidden="true"
                          className={`w-4 h-4 rounded border flex p-0.5 shrink-0 ${
                            active ? 'border-sky-400/70 bg-sky-500/10' : 'border-slate-700 bg-slate-900'
                          } ${
                            pos === 'top-left'
                              ? 'items-start justify-start'
                              : pos === 'top-right'
                                ? 'items-start justify-end'
                                : pos === 'bottom-left'
                                  ? 'items-end justify-start'
                                  : 'items-end justify-end'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-[2px] ${
                              active ? 'bg-sky-400' : 'bg-slate-500'
                            }`}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Logo Size Slider */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="watermark-size" className="font-semibold text-slate-200">
                    {t.sizeLabel}
                  </label>
                  <span className="font-mono tabular-nums text-sky-300">{sizePercent}%</span>
                </div>
                <input
                  id="watermark-size"
                  type="range"
                  min={10}
                  max={32}
                  step={1}
                  value={sizePercent}
                  onChange={(e) => {
                    setSizePercent(Number(e.target.value));
                    if (!watermarkInserted) setWatermarkInserted(true);
                    setCompletedExport(null);
                  }}
                  className="w-full accent-sky-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-500">
                  <span>10% (Subtle)</span>
                  <span>18% (Default)</span>
                  <span>32% (Bold)</span>
                </div>
              </div>

              {/* Opacity Slider */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="watermark-opacity" className="font-semibold text-slate-200">
                    {t.opacityLabel}
                  </label>
                  <span className="font-mono tabular-nums text-sky-300">
                    {Math.round(opacity * 100)}%
                  </span>
                </div>
                <input
                  id="watermark-opacity"
                  type="range"
                  min={20}
                  max={100}
                  step={2}
                  value={Math.round(opacity * 100)}
                  onChange={(e) => {
                    setOpacity(Number(e.target.value) / 100);
                    if (!watermarkInserted) setWatermarkInserted(true);
                    setCompletedExport(null);
                  }}
                  className="w-full accent-violet-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-500">
                  <span>20%</span>
                  <span>72% (Recommended)</span>
                  <span>100%</span>
                </div>
              </div>

              {/* Export Progress Bar */}
              {isExporting && (
                <div className="space-y-2 p-3 rounded-lg bg-[#070912] border border-blue-500/30">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-200 truncate">{exportStage}</span>
                    <span className="font-mono tabular-nums text-sky-300 shrink-0">
                      {exportPercent}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-violet-500 via-blue-500 to-sky-400 transition-all duration-300"
                      style={{ width: `${exportPercent}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Real Export Error Display */}
              {exportError && (
                <div className="p-3.5 rounded-lg border border-rose-500/40 bg-rose-950/25 text-xs text-rose-200 space-y-1.5">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <p className="font-medium leading-relaxed">{exportError.error}</p>
                  </div>
                  {exportError.apiError && (
                    <p className="font-mono text-[11px] text-rose-300/90 break-words pl-6">
                      {exportError.apiError}
                    </p>
                  )}
                </div>
              )}

              {/* Export Final MP4 Button */}
              <button
                type="button"
                onClick={handleExportMp4}
                disabled={isExporting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-gradient-to-r from-violet-600 via-blue-600 to-sky-500 hover:from-violet-500 hover:via-blue-500 hover:to-sky-400 rounded-lg transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t.exportingButton}</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>{isOverlayVisible ? t.exportButton : t.exportCleanButton}</span>
                  </>
                )}
              </button>
            </div>

            {/* Completed Real Exported MP4 Card */}
            {completedExport && (
              <div className="border border-emerald-500/40 bg-emerald-950/15 rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-emerald-100">
                        {t.exportReadyTitle}
                      </h3>
                      <p className="text-xs text-slate-300 mt-0.5">{t.exportReadySubtitle}</p>
                      <p className="text-[11px] font-mono text-slate-400 mt-1 truncate">
                        {completedExport.downloadFileName}
                        {completedExport.outputSizeBytes
                          ? ` · ${formatBytes(completedExport.outputSizeBytes)}`
                          : ''}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Playable preview of the actual rendered MP4 from FFmpeg */}
                <div className="rounded-lg overflow-hidden bg-black flex justify-center">
                  <video
                    src={completedExport.previewVideoUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="max-h-60 w-auto max-w-full"
                  />
                </div>

                <a
                  href={completedExport.downloadUrl}
                  download={completedExport.downloadFileName}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  <span>{t.downloadButton}</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
