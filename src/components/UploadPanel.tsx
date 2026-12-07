import { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Film, Loader2, RefreshCw, Stamp, Trash2, Upload } from 'lucide-react';
import type { ApiErrorResponse, SeoOutputLanguage } from '../types/analysis';
import type { Translations } from '../i18n/translations';
import { formatBytes, formatDuration } from '../utils/formatters';

export type UploadProgressStage =
  | 'idle'
  | 'uploading'
  | 'processing'
  | 'analyzing'
  | 'results';

interface UploadPanelProps {
  selectedFile: File | null;
  previewUrl: string | null;
  videoDuration: number | undefined;
  outputLanguage: SeoOutputLanguage;
  isAnalyzing: boolean;
  uploadPercent: number;
  analysisStage: string;
  progressStage: UploadProgressStage;
  geminiFileState?: string;
  transportMode?: 'files-api' | 'inline';
  error: ApiErrorResponse | null;
  onSelectFile: (file: File) => void;
  onDurationLoaded: (seconds: number) => void;
  onClearFile: () => void;
  onChangeOutputLanguage: (lang: SeoOutputLanguage) => void;
  onAnalyze: () => void;
  onOpenWatermark: () => void;
  t: Translations['upload'];
  outputLangLabel: string;
}

const LANGUAGES: SeoOutputLanguage[] = ['English', 'Hindi', 'Urdu', 'Hinglish'];
const MAX_MB = 40;

export function UploadPanel({
  selectedFile,
  previewUrl,
  videoDuration,
  outputLanguage,
  isAnalyzing,
  uploadPercent,
  analysisStage,
  progressStage,
  geminiFileState,
  transportMode,
  error,
  onSelectFile,
  onDurationLoaded,
  onClearFile,
  onChangeOutputLanguage,
  onAnalyze,
  onOpenWatermark,
  t,
  outputLangLabel,
}: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleFilePicked = (file: File | undefined) => {
    setLocalError(null);
    if (!file) return;
    if (file.size > MAX_MB * 1024 * 1024) {
      setLocalError(
        `This video is ${formatBytes(file.size)}, which exceeds the ${MAX_MB} MB free-tier upload limit. Please trim or compress it under ${MAX_MB} MB.`,
      );
      return;
    }
    const lowerName = file.name.toLowerCase();
    const looksLikeVideo =
      file.type.startsWith('video/') ||
      /\.(mp4|mov|webm|mkv|3gp|mpeg|m4v)$/.test(lowerName);
    if (!looksLikeVideo) {
      setLocalError('Unsupported file type. Please choose an MP4, MOV, WebM, MKV, or 3GP video.');
      return;
    }
    onSelectFile(file);
  };

  return (
    <section className="space-y-6">
      <div className="pb-4 border-b border-slate-800/80">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-50">{t.title}</h2>
        <p className="text-sm text-slate-400 mt-1 max-w-2xl">{t.subtitle}</p>
      </div>

      {/* Hidden native file input supporting Android Gallery & desktop */}
      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,video/quicktime,video/webm,video/x-matroska,video/3gpp,video/*"
        className="hidden"
        onChange={(e) => {
          handleFilePicked(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Dropzone or Preview */}
        <div className="lg:col-span-7">
          {!selectedFile || !previewUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFilePicked(e.dataTransfer.files?.[0]);
              }}
              className={`border border-dashed rounded-xl p-8 sm:p-12 text-center transition-colors ${
                isDragging
                  ? 'border-indigo-400 bg-indigo-950/20'
                  : 'border-slate-700/90 bg-[#0b0d16] hover:border-slate-600'
              }`}
            >
              <div className="w-12 h-12 mx-auto rounded-xl bg-gradient-to-br from-violet-600/20 to-blue-600/20 border border-indigo-500/30 flex items-center justify-center mb-4">
                <Upload className="w-6 h-6 text-indigo-300" />
              </div>
              <h3 className="text-base sm:text-lg font-semibold text-slate-100">
                {t.dropzoneTitle}
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 mt-1.5">{t.dropzoneSubtitle}</p>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-violet-600 via-blue-600 to-sky-500 hover:from-violet-500 hover:via-blue-500 hover:to-sky-400 rounded-lg transition-all whitespace-nowrap cursor-pointer"
              >
                <Film className="w-4 h-4" />
                {t.browseButton}
              </button>
            </div>
          ) : (
            <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl overflow-hidden">
              <div className="bg-black flex justify-center p-4">
                <video
                  src={previewUrl}
                  controls
                  playsInline
                  onLoadedMetadata={(e) => {
                    const dur = e.currentTarget.duration;
                    if (Number.isFinite(dur) && dur > 0) {
                      onDurationLoaded(dur);
                    }
                  }}
                  className="max-h-[420px] w-auto max-w-full rounded-lg bg-black"
                />
              </div>

              <div className="p-4 border-t border-slate-800/80 space-y-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 tabular-nums">
                  <span className="text-slate-200 font-medium truncate max-w-[240px]">
                    {selectedFile.name}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.fileSize}: <strong className="text-slate-200 font-mono">{formatBytes(selectedFile.size)}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.duration}: <strong className="text-slate-200 font-mono">{formatDuration(videoDuration)}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.format}: <strong className="text-slate-200">{selectedFile.type || 'video/mp4'}</strong>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => inputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {t.replaceButton}
                  </button>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={onOpenWatermark}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-sky-200 bg-blue-950/40 hover:bg-blue-900/50 border border-blue-500/45 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer"
                  >
                    <Stamp className="w-3.5 h-3.5 text-sky-400" />
                    Insert My Logo
                  </button>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={onClearFile}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-rose-300 bg-rose-950/30 hover:bg-rose-950/50 border border-rose-800/60 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t.deleteButton}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Configuration & Action Panel */}
        <div className="lg:col-span-5 border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-5">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              {outputLangLabel}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-1.5 p-1 bg-[#070911] border border-slate-800 rounded-lg">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => onChangeOutputLanguage(lang)}
                  className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    outputLanguage === lang
                      ? 'bg-gradient-to-r from-violet-600 via-blue-600 to-sky-500 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">{t.freeLimitNote}</p>

          <button
            type="button"
            disabled={!selectedFile || isAnalyzing}
            onClick={onAnalyze}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-gradient-to-r from-violet-600 via-blue-600 to-sky-500 hover:from-violet-500 hover:via-blue-500 hover:to-sky-400 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-all whitespace-nowrap cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {t.analyzingButton}
              </>
            ) : (
              t.analyzeButton
            )}
          </button>

          {/* Real 4-Stage Asynchronous Progress Pipeline */}
          {(isAnalyzing || progressStage === 'results') && (
            <div className="space-y-3 pt-1 p-3.5 rounded-xl bg-[#070912] border border-blue-500/30">
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { key: 'uploading', label: 'Uploading' },
                    { key: 'processing', label: 'Processing' },
                    { key: 'analyzing', label: 'Gemini AI' },
                    { key: 'results', label: 'Results' },
                  ] as const
                ).map((step, idx) => {
                  const order: Record<UploadProgressStage, number> = {
                    idle: -1,
                    uploading: 0,
                    processing: 1,
                    analyzing: 2,
                    results: 3,
                  };
                  const currentIdx = order[progressStage];
                  const isDone = currentIdx > idx || progressStage === 'results';
                  const isCurrent = currentIdx === idx && progressStage !== 'results';
                  return (
                    <div
                      key={step.key}
                      className={`px-2 py-1.5 rounded-lg text-center border text-[10px] font-medium transition-colors ${
                        isDone
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : isCurrent
                            ? 'bg-blue-600/20 border-sky-400/60 text-white'
                            : 'bg-[#0b0d17] border-slate-800 text-slate-500'
                      }`}
                    >
                      <span className="inline-flex items-center justify-center gap-1 whitespace-nowrap">
                        {isDone && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                        {isCurrent && <Loader2 className="w-3 h-3 animate-spin shrink-0 text-sky-400" />}
                        <span>{step.label}</span>
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-200 leading-snug">{analysisStage}</span>
                <span className="font-mono text-sky-300 tabular-nums shrink-0">
                  {uploadPercent}%
                </span>
              </div>

              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-violet-500 via-blue-500 to-sky-400 transition-all duration-300"
                  style={{ width: `${Math.max(6, Math.min(100, uploadPercent))}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <span>Runs asynchronously — you can switch tabs freely while waiting.</span>
                {(transportMode || geminiFileState) && (
                  <span className="font-mono text-sky-300/90 shrink-0">
                    {transportMode === 'files-api' ? 'Gemini Files API' : 'Direct Stream'}
                    {geminiFileState ? ` · ${geminiFileState}` : ''}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Error Display */}
          {(localError || error) && (
            <div
              role="alert"
              className="p-3.5 rounded-lg border border-rose-500/40 bg-rose-950/30 text-xs text-rose-200 flex items-start gap-2.5 leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5 min-w-0 flex-1">
                <p className="font-medium text-rose-100">
                  {error?.code === 'PROXY_HTML_RESPONSE'
                    ? 'Proxy Returned HTML Instead of JSON'
                    : error?.code === 'QUOTA_EXCEEDED'
                      ? 'Free Tier Quota Limit Reached'
                      : error?.code === 'MISSING_KEY' || error?.code === 'INVALID_KEY'
                        ? 'Gemini API Key Error'
                        : 'Video Analysis Error'}
                </p>
                <p>{localError || error?.error}</p>
                {error?.apiError && error.apiError !== error.error && (
                  <p className="font-mono text-[11px] text-rose-300/90 bg-black/40 border border-rose-900/60 rounded px-2.5 py-1.5 break-words">
                    {error.modelAttempted ? `[${error.modelAttempted}] ` : ''}
                    {error.apiError}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
