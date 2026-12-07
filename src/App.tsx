import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileSearch,
  Image as ImageIcon,
  Languages,
  Link2,
  Loader2,
  Plus,
  Scissors,
  Search,
  SlidersHorizontal,
  Stamp,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  ApiErrorResponse,
  DashboardTab,
  FreeTierStatus,
  SeoOutputLanguage,
  UiLanguage,
  VideoAnalysisResult,
  YoutubeInspectResponse,
} from './types/analysis';
import { TRANSLATIONS } from './i18n/translations';
import { UploadPanel, type UploadProgressStage } from './components/UploadPanel';
import { YoutubeLinkPanel } from './components/YoutubeLinkPanel';
import { AnalysisView } from './components/AnalysisView';
import { SeoView } from './components/SeoView';
import { ThumbnailStudio } from './components/ThumbnailStudio';
import { MissingPartsView } from './components/MissingPartsView';
import { EditingView } from './components/EditingView';
import { ReportExportView } from './components/ReportExportView';
import { WatermarkStudio } from './components/WatermarkStudio';
import { SuperEditLogo } from './components/SuperEditLogo';
import { StudioLoadingScreen } from './components/StudioLoadingScreen';
import {
  extractVideoFrame,
  formatDateShort,
  parseTimestampToSeconds,
} from './utils/formatters';
import { safeFetchJson } from './utils/apiClient';

const CHUNK_SIZE_BYTES = 1536 * 1024; // 1.5 MB chunks
const ACTIVE_JOB_STORAGE_KEY = 'super_edit_active_analysis_job_v1';

interface JobPollResponse {
  jobId: string;
  status: 'queued' | 'processing' | 'analyzing' | 'completed' | 'failed';
  stage?: 'uploading' | 'processing' | 'analyzing' | 'results' | 'failed';
  percent: number;
  stageMessage: string;
  fileName?: string;
  geminiFileState?: string;
  transportMode?: 'files-api' | 'inline';
  result?: VideoAnalysisResult;
  error?: string;
  apiError?: string;
  modelAttempted?: string;
  code?: ApiErrorResponse['code'];
}

const HISTORY_STORAGE_KEY = 'yt_shorts_seo_master_history_v1';

const TAB_ORDER: DashboardTab[] = [
  'upload',
  'youtube',
  'watermark',
  'analysis',
  'seo',
  'thumbnails',
  'missing',
  'editing',
  'report',
];

function isValidHistoryItem(item: unknown): item is VideoAnalysisResult {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.sourceLabel === 'string' &&
    typeof candidate.createdAt === 'string' &&
    Boolean(candidate.videoAnalysis && typeof candidate.videoAnalysis === 'object') &&
    Boolean(candidate.seo && typeof candidate.seo === 'object') &&
    Array.isArray(candidate.thumbnailConcepts) &&
    Array.isArray(candidate.missingParts) &&
    Boolean(candidate.improvements && typeof candidate.improvements === 'object')
  );
}

function loadSavedHistory(): VideoAnalysisResult[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidHistoryItem);
  } catch {
    return [];
  }
}

export default function App() {
  const [uiLang, setUiLang] = useState<UiLanguage>('en');
  const [activeTab, setActiveTab] = useState<DashboardTab>('upload');
  const [outputLanguage, setOutputLanguage] = useState<SeoOutputLanguage>('English');
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);

  // Free Tier API Status Test
  const [freeTierStatus, setFreeTierStatus] = useState<FreeTierStatus | null>(null);
  const [isTestingApi, setIsTestingApi] = useState(false);

  // Upload Video State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number | undefined>(undefined);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [analysisStage, setAnalysisStage] = useState('');
  const [progressStage, setProgressStage] = useState<UploadProgressStage>('idle');
  const [geminiFileState, setGeminiFileState] = useState<string | undefined>(undefined);
  const [transportMode, setTransportMode] = useState<'files-api' | 'inline' | undefined>(undefined);
  const [activeJobId, setActiveJobId] = useState<string | null>(() => {
    try {
      if (typeof window === 'undefined' || !window.sessionStorage) return null;
      return window.sessionStorage.getItem(ACTIVE_JOB_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [uploadError, setUploadError] = useState<ApiErrorResponse | null>(null);
  const [watermarkAutoInsertSignal, setWatermarkAutoInsertSignal] = useState(0);

  // YouTube Link State
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [inspectedYoutube, setInspectedYoutube] = useState<YoutubeInspectResponse | null>(null);
  const [isInspectingYt, setIsInspectingYt] = useState(false);
  const [isAnalyzingYt, setIsAnalyzingYt] = useState(false);
  const [youtubeError, setYoutubeError] = useState<ApiErrorResponse | null>(null);

  // Active Result, Frames, and History
  const [currentResult, setCurrentResult] = useState<VideoAnalysisResult | null>(() => {
    const saved = loadSavedHistory();
    return saved[0] ?? null;
  });
  const [history, setHistory] = useState<VideoAnalysisResult[]>(loadSavedHistory);
  const [extractedFrames, setExtractedFrames] = useState<Array<string | null>>([null, null, null]);

  const t = TRANSLATIONS[uiLang];

  // Clean up preview ObjectURL on unmount/change
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Persist history to localStorage safely
  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 15)));
      }
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, [history]);

  // Test Free Tier API Connection on mount so user immediately knows zero-cost status
  const handleTestFreeTier = async () => {
    setIsTestingApi(true);
    try {
      const res = await safeFetchJson<FreeTierStatus>('/api/free-tier-status');
      if (res.ok && res.data && typeof res.data.ok === 'boolean') {
        setFreeTierStatus(res.data);
      } else {
        setFreeTierStatus({
          ok: false,
          zeroCostMode: true,
          apiKeyConfigured: false,
          activeModel: null,
          checkedModels: [],
          errorCode: 'UNKNOWN',
          message: res.error?.error || 'Could not verify backend Free Tier API status.',
          apiError: res.error?.apiError,
        });
      }
    } finally {
      setIsTestingApi(false);
    }
  };

  useEffect(() => {
    void handleTestFreeTier();
  }, []);

  const saveAndOpenResult = async (result: VideoAnalysisResult, localVideoUrl?: string | null) => {
    setCurrentResult(result);
    setHistory((prev) => [result, ...prev.filter((item) => item.id !== result.id)].slice(0, 15));
    setActiveTab('analysis');

    // Extract 3 real video frames locally in browser for 9:16 Canvas thumbnails (zero cost)
    if (localVideoUrl) {
      const timestamps = result.thumbnailConcepts.map((c, idx) => {
        const parsed = parseTimestampToSeconds(c.suggestedFrameTimestamp || '');
        if (parsed > 0) return parsed;
        const dur = result.durationSeconds || 12;
        return Math.max(0.5, dur * (0.2 + idx * 0.3));
      });
      const frames = await Promise.all(
        timestamps.slice(0, 3).map((sec) => extractVideoFrame(localVideoUrl, sec)),
      );
      setExtractedFrames(frames);
    } else {
      setExtractedFrames([null, null, null]);
    }
  };

  const handleSelectFile = (file: File) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const nextUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(nextUrl);
    setVideoDuration(undefined);
    setUploadError(null);
  };

  const handleClearFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setVideoDuration(undefined);
    setUploadError(null);
  };

  // Persist active async job ID in sessionStorage so page refreshes / tab switches never lose progress
  useEffect(() => {
    try {
      if (typeof window === 'undefined' || !window.sessionStorage) return;
      if (activeJobId) {
        window.sessionStorage.setItem(ACTIVE_JOB_STORAGE_KEY, activeJobId);
      } else {
        window.sessionStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [activeJobId]);

  // Background asynchronous poller for active analysis job (aligned with 210s backend watchdog)
  useEffect(() => {
    if (!activeJobId) return;

    let cancelled = false;
    setIsUploading(true);

    const pollJob = async () => {
      const maxPolls = 160; // ~240s at 1.5s interval (> 210s server watchdog so real backend error arrives first)
      let consecutiveNetworkFailures = 0;

      for (let poll = 0; poll < maxPolls; poll++) {
        if (cancelled) return;
        if (poll > 0) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
        if (cancelled) return;

        const jobRes = await safeFetchJson<JobPollResponse>(
          `/api/jobs/${encodeURIComponent(activeJobId)}`,
        );

        if (cancelled) return;

        if (!jobRes.ok || !jobRes.data) {
          // If server says 404 (expired job after reload), clear cleanly without false success
          if (jobRes.status === 404) {
            setActiveJobId(null);
            setIsUploading(false);
            setProgressStage('idle');
            return;
          }
          consecutiveNetworkFailures += 1;
          if (consecutiveNetworkFailures < 4) {
            setAnalysisStage(
              `Reconnecting to check background job status (${consecutiveNetworkFailures}/4)...`,
            );
            continue;
          }
          setUploadError(
            jobRes.error || {
              error: 'Lost connection while checking video analysis status.',
              code: 'ANALYSIS_FAILED',
            },
          );
          setActiveJobId(null);
          setIsUploading(false);
          setProgressStage('idle');
          return;
        }

        consecutiveNetworkFailures = 0;
        const job = jobRes.data;

        if (typeof job.percent === 'number') {
          setUploadPercent(Math.max(38, Math.min(99, job.percent)));
        }
        if (job.stageMessage) {
          setAnalysisStage(job.stageMessage);
        }
        if (job.geminiFileState) {
          setGeminiFileState(job.geminiFileState);
        }
        if (job.transportMode) {
          setTransportMode(job.transportMode);
        }

        if (job.status === 'processing' || job.status === 'queued') {
          setProgressStage('processing');
        } else if (job.status === 'analyzing') {
          setProgressStage('analyzing');
        }

        if (job.status === 'completed') {
          const r = job.result;
          const hasValidPayload =
            Boolean(r) &&
            Boolean(r?.videoAnalysis) &&
            Boolean(r?.seo) &&
            (r!.videoAnalysis.scenes.length > 0 || Boolean(r!.videoAnalysis.summary)) &&
            (r!.seo.titles.length > 0 || Boolean(r!.seo.recommendedTitle));

          setActiveJobId(null);
          setIsUploading(false);

          if (hasValidPayload && r) {
            setUploadPercent(100);
            setProgressStage('results');
            setAnalysisStage('Analysis complete. Results ready.');
            await saveAndOpenResult(r, previewUrl);
            return;
          }

          setProgressStage('idle');
          setUploadError({
            error: 'Analysis finished without valid video or SEO results. Please retry.',
            apiError: 'Server returned completed status with incomplete videoAnalysis/seo payload.',
            code: 'ANALYSIS_FAILED',
          });
          return;
        }

        if (job.status === 'failed') {
          setActiveJobId(null);
          setIsUploading(false);
          setProgressStage('idle');
          setUploadError({
            error: job.error || 'Video analysis failed on the server.',
            apiError: job.apiError,
            modelAttempted: job.modelAttempted,
            code: job.code || 'ANALYSIS_FAILED',
          });
          return;
        }
      }

      if (!cancelled) {
        setActiveJobId(null);
        setIsUploading(false);
        setProgressStage('idle');
        setUploadError({
          error: 'Video analysis timed out waiting for Gemini Free Tier. Please retry or use a shorter clip.',
          code: 'ANALYSIS_FAILED',
        });
      }
    };

    void pollJob();
    return () => {
      cancelled = true;
    };
  }, [activeJobId]);

  const handleAnalyzeUpload = async () => {
    if (!selectedFile || isUploading) return;
    setIsUploading(true);
    setUploadError(null);
    setUploadPercent(4);
    setProgressStage('uploading');
    setGeminiFileState(undefined);
    setTransportMode(selectedFile.size > 10 * 1024 * 1024 ? 'files-api' : 'inline');
    setAnalysisStage(t.upload.progressUploading);

    try {
      const totalChunks = Math.max(1, Math.ceil(selectedFile.size / CHUNK_SIZE_BYTES));

      // Step 1: Initialize chunked upload session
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
            outputLanguage,
            durationSeconds: videoDuration ? Math.round(videoDuration) : undefined,
          }),
        },
      );

      if (!initRes.ok || !initRes.data?.uploadId) {
        setUploadError(
          initRes.error || {
            error: 'Could not start video upload session on the server.',
            code: 'ANALYSIS_FAILED',
          },
        );
        setIsUploading(false);
        setProgressStage('idle');
        return;
      }

      const { uploadId } = initRes.data;
      const chunkSize = initRes.data.chunkSize || CHUNK_SIZE_BYTES;

      // Step 2: Upload 1.5 MB binary chunks (never hits proxy body-size or timeout caps)
      for (let i = 0; i < totalChunks; i++) {
        const start = i * chunkSize;
        const end = Math.min(selectedFile.size, start + chunkSize);
        const slice = selectedFile.slice(start, end);

        setAnalysisStage(`${t.upload.progressUploading} (${i + 1}/${totalChunks})`);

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
          setUploadError(
            chunkRes.error || {
              error: `Upload interrupted at chunk ${i + 1} of ${totalChunks}.`,
              code: 'ANALYSIS_FAILED',
            },
          );
          setIsUploading(false);
          setProgressStage('idle');
          return;
        }

        const pct = Math.min(36, Math.round(((i + 1) / totalChunks) * 32) + 4);
        setUploadPercent(pct);
      }

      // Step 3: Trigger asynchronous server-side processing & Gemini Free Tier job
      setUploadPercent(38);
      setProgressStage('processing');
      setAnalysisStage('Upload complete. Processing video for Gemini Free Tier...');

      const completeRes = await safeFetchJson<{
        jobId: string;
        status: string;
        percent: number;
        stageMessage: string;
      }>('/api/upload/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uploadId }),
      });

      if (!completeRes.ok || !completeRes.data?.jobId) {
        setUploadError(
          completeRes.error || {
            error: 'Failed to start Gemini analysis job after upload completed.',
            code: 'ANALYSIS_FAILED',
          },
        );
        setIsUploading(false);
        setProgressStage('idle');
        return;
      }

      // Hand off to resilient background poller so user does not have to wait on a blocked screen
      setActiveJobId(completeRes.data.jobId);
    } catch (err) {
      setUploadError({
        error: err instanceof Error ? err.message : 'Unexpected upload error.',
        code: 'ANALYSIS_FAILED',
      });
      setIsUploading(false);
      setProgressStage('idle');
    }
  };

  const handleInspectYoutube = async () => {
    if (!youtubeUrl.trim() || isInspectingYt) return;
    setIsInspectingYt(true);
    setYoutubeError(null);
    setInspectedYoutube(null);
    try {
      const res = await safeFetchJson<YoutubeInspectResponse>('/api/youtube/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: youtubeUrl.trim() }),
      });
      if (!res.ok || !res.data || !res.data.valid) {
        setYoutubeError(res.error || { error: 'Invalid YouTube URL.' });
      } else {
        setInspectedYoutube(res.data);
      }
    } finally {
      setIsInspectingYt(false);
    }
  };

  const handleAnalyzeYoutube = async () => {
    if (!youtubeUrl.trim() || isAnalyzingYt) return;
    setIsAnalyzingYt(true);
    setYoutubeError(null);
    try {
      const res = await safeFetchJson<VideoAnalysisResult>('/api/analyze-youtube', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: youtubeUrl.trim(),
          outputLanguage,
        }),
      });
      if (!res.ok || !res.data || !res.data.videoAnalysis || !res.data.seo) {
        setYoutubeError(
          res.error || {
            error: 'Could not analyze this YouTube video directly. Please upload the video file instead.',
            suggestUpload: true,
          },
        );
      } else {
        await saveAndOpenResult(res.data, null);
      }
    } finally {
      setIsAnalyzingYt(false);
    }
  };

  const handleNewProject = () => {
    handleClearFile();
    setYoutubeUrl('');
    setInspectedYoutube(null);
    setYoutubeError(null);
    setCurrentResult(null);
    setExtractedFrames([null, null, null]);
    setActiveTab('upload');
    setMobileToolsOpen(false);
  };

  const handleSelectHistoryItem = (item: VideoAnalysisResult) => {
    setCurrentResult(item);
    setExtractedFrames([null, null, null]);
    setActiveTab('analysis');
    setMobileToolsOpen(false);
  };

  const handleDeleteHistoryItem = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    if (currentResult?.id === id) {
      setCurrentResult(null);
    }
  };

  const tabIcon = (tab: DashboardTab) => {
    const cls = 'w-4 h-4 shrink-0';
    switch (tab) {
      case 'upload':
        return <Upload className={cls} />;
      case 'youtube':
        return <Link2 className={cls} />;
      case 'watermark':
        return <Stamp className={cls} />;
      case 'analysis':
        return <FileSearch className={cls} />;
      case 'seo':
        return <Search className={cls} />;
      case 'thumbnails':
        return <ImageIcon className={cls} />;
      case 'missing':
        return <AlertTriangle className={cls} />;
      case 'editing':
        return <Scissors className={cls} />;
      case 'report':
        return <Download className={cls} />;
    }
  };

  const renderEmptyState = () => (
    <div className="border border-slate-800/80 bg-[#0b0d17] rounded-xl p-8 sm:p-10 text-center max-w-xl mx-auto my-8 space-y-4">
      <div className="flex justify-center">
        <SuperEditLogo size="md" showWordmark={false} />
      </div>
      <h2 className="text-lg font-semibold text-slate-100">{t.emptyAnalysis.title}</h2>
      <p className="text-sm text-slate-400 leading-relaxed">{t.emptyAnalysis.subtitle}</p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => setActiveTab('upload')}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-violet-600 via-blue-600 to-sky-500 hover:from-violet-500 hover:via-blue-500 hover:to-sky-400 rounded-lg transition-all whitespace-nowrap cursor-pointer"
        >
          <Upload className="w-4 h-4" />
          {t.emptyAnalysis.goUpload}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('youtube')}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          <Link2 className="w-4 h-4" />
          {t.emptyAnalysis.goYoutube}
        </button>
      </div>
    </div>
  );

  const isSecondaryToolActive =
    activeTab === 'watermark' ||
    activeTab === 'thumbnails' ||
    activeTab === 'missing' ||
    activeTab === 'editing' ||
    activeTab === 'report';

  const selectTab = (tab: DashboardTab) => {
    setActiveTab(tab);
    setMobileToolsOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#05060b] text-slate-100 flex flex-col lg:flex-row">
      {/* Live YouTube Loading Screen (Upload Video runs non-blocking asynchronously!) */}
      <StudioLoadingScreen
        visible={isAnalyzingYt}
        mode="analysis"
        percent={isAnalyzingYt ? 68 : undefined}
        stageMessage={t.youtube.analyzingButton}
      />

      {/* Desktop Pro Studio Sidebar (264px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 xl:w-72 shrink-0 border-r border-slate-800/80 bg-[#070912]/95 min-h-screen sticky top-0 h-screen">
        <div className="px-5 py-4 border-b border-slate-800/80 space-y-2.5">
          <SuperEditLogo size="md" showWordmark showTagline tagline={t.tagline} />
          <div className="text-[11px] text-slate-400 pl-0.5">{t.zeroCostBadge}</div>
        </div>

        {/* Navigation Tabs */}
        <nav aria-label="Dashboard sections" className="p-3 space-y-1 flex-1 overflow-y-auto">
          {TAB_ORDER.map((tab) => {
            const isActive = activeTab === tab;
            const requiresResult = tab !== 'upload' && tab !== 'youtube' && tab !== 'watermark';
            return (
              <button
                key={tab}
                type="button"
                onClick={() => selectTab(tab)}
                className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors text-left cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-violet-600/22 via-blue-600/18 to-sky-500/15 text-white border border-blue-500/45'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/70 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {tabIcon(tab)}
                  <span className="truncate">{t.tabs[tab]}</span>
                </span>
                {requiresResult && currentResult && (
                  <span className="text-[10px] font-mono text-sky-300 shrink-0">Ready</span>
                )}
              </button>
            );
          })}

          {/* Saved History */}
          <div className="pt-5 mt-4 border-t border-slate-800/80">
            <div className="px-3 pb-2 flex items-center justify-between text-xs font-medium text-slate-400">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                {t.history}
              </span>
              <span className="font-mono tabular-nums text-slate-500">{history.length}</span>
            </div>
            {history.length === 0 ? (
              <p className="px-3 py-2 text-xs text-slate-500 leading-relaxed">{t.noHistory}</p>
            ) : (
              <div className="space-y-1">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-lg transition-colors ${
                      currentResult?.id === item.id
                        ? 'bg-slate-900 text-slate-100'
                        : 'text-slate-400 hover:bg-slate-900/50 hover:text-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectHistoryItem(item)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="text-xs font-medium truncate">{item.sourceLabel}</div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                        {item.outputLanguage} · {formatDateShort(item.createdAt)}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`${t.deleteHistory} ${item.sourceLabel}`}
                      onClick={() => handleDeleteHistoryItem(item.id)}
                      className="p-1 text-slate-500 hover:text-rose-400 opacity-70 group-hover:opacity-100 transition-opacity shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </nav>

        {/* Bottom New Project Button */}
        <div className="p-3 border-t border-slate-800/80">
          <button
            type="button"
            onClick={handleNewProject}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-violet-600 via-blue-600 to-sky-500 hover:from-violet-500 hover:via-blue-500 hover:to-sky-400 rounded-lg transition-all whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t.newProject}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Pro Studio Top Header Bar (48px mobile / 56px desktop) */}
        <header className="sticky top-0 z-30 bg-[#05060b]/92 backdrop-blur-md border-b border-slate-800/80 px-3.5 sm:px-6 h-12 lg:h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden">
              <SuperEditLogo size="sm" showWordmark />
            </div>
            <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400 truncate">
              <span className="text-slate-100 font-semibold">{t.tabs[activeTab]}</span>
              {currentResult && (
                <>
                  <span aria-hidden="true">/</span>
                  <span className="truncate max-w-xs">{currentResult.sourceLabel}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Hindi / English UI Language Toggle */}
            <button
              type="button"
              onClick={() => setUiLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#0b0d17] hover:bg-slate-900 border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-sky-400" />
              <span>{uiLang === 'en' ? 'हिन्दी' : 'English'}</span>
            </button>

            {/* Real Free-Tier API Check Button */}
            <button
              type="button"
              onClick={handleTestFreeTier}
              disabled={isTestingApi}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#0b0d17] hover:bg-slate-900 border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isTestingApi ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
              ) : freeTierStatus?.ok ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>
                {isTestingApi
                  ? t.testingApi
                  : freeTierStatus?.activeModel
                    ? freeTierStatus.activeModel
                    : t.testApi}
              </span>
            </button>

            <button
              type="button"
              onClick={handleNewProject}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-violet-600 via-blue-600 to-sky-500 hover:from-violet-500 hover:via-blue-500 hover:to-sky-400 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.newProject}</span>
              <span className="sm:hidden">New</span>
            </button>
          </div>
        </header>

        {/* Mobile Pro Studio Non-Sticky Tool Strip (scrolls cleanly with page, keeps sticky height <15%) */}
        <div className="lg:hidden border-b border-slate-800/70 bg-[#070913] px-3 py-2.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-400 px-0.5">
            <span className="truncate">{t.tagline}</span>
            <span className="font-mono text-sky-300 shrink-0">
              {freeTierStatus?.activeModel || 'Free Tier'}
            </span>
          </div>
          <div className="overflow-x-auto -mx-3 px-3">
            <div className="flex items-center gap-1.5 w-max">
              {TAB_ORDER.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => selectTab(tab)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab
                      ? 'bg-gradient-to-r from-violet-600 via-blue-600 to-sky-500 text-white'
                      : 'text-slate-400 hover:text-slate-100 bg-[#0d101d] border border-slate-800/80'
                  }`}
                >
                  {tabIcon(tab)}
                  <span>{t.tabs[tab]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Free-Tier Warning Banner (only shown if API test reports an actual issue) */}
        {freeTierStatus && !freeTierStatus.ok && (
          <div className="px-4 sm:px-6 pt-4">
            <div className="max-w-6xl mx-auto p-3.5 rounded-xl border border-amber-500/35 bg-amber-950/20 text-xs text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1 min-w-0">
                  <p>{freeTierStatus.message}</p>
                  {freeTierStatus.apiError && (
                    <p className="font-mono text-[11px] text-amber-300/90 break-words">
                      {freeTierStatus.apiError}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={handleTestFreeTier}
                className="text-xs font-semibold text-amber-100 underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
              >
                Retry Check
              </button>
            </div>
          </div>
        )}

        {/* Non-Blocking Background Analysis Progress Banner when browsing other tabs */}
        {isUploading && activeTab !== 'upload' && (
          <div className="px-4 sm:px-6 pt-3">
            <div className="max-w-6xl mx-auto px-3.5 py-2.5 rounded-xl border border-blue-500/40 bg-[#0b0f1f] flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <Loader2 className="w-4 h-4 animate-spin text-sky-400 shrink-0" />
                <span className="text-slate-200 truncate">{analysisStage || 'Analyzing video in background...'}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono tabular-nums text-sky-300">{uploadPercent}%</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('upload')}
                  className="text-xs font-semibold text-sky-300 hover:text-sky-200 underline underline-offset-2 whitespace-nowrap cursor-pointer"
                >
                  View Progress
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 pt-5 pb-24 lg:py-8">
          <div className="max-w-6xl mx-auto">
            {activeTab === 'upload' && (
              <UploadPanel
                selectedFile={selectedFile}
                previewUrl={previewUrl}
                videoDuration={videoDuration}
                outputLanguage={outputLanguage}
                isAnalyzing={isUploading}
                uploadPercent={uploadPercent}
                analysisStage={analysisStage}
                progressStage={progressStage}
                geminiFileState={geminiFileState}
                transportMode={transportMode}
                error={uploadError}
                onSelectFile={(file) => {
                  setProgressStage('idle');
                  handleSelectFile(file);
                }}
                onDurationLoaded={setVideoDuration}
                onClearFile={() => {
                  setProgressStage('idle');
                  handleClearFile();
                }}
                onChangeOutputLanguage={setOutputLanguage}
                onAnalyze={handleAnalyzeUpload}
                onOpenWatermark={() => {
                  setWatermarkAutoInsertSignal((prev) => prev + 1);
                  setActiveTab('watermark');
                }}
                t={t.upload}
                outputLangLabel={t.outputLangLabel}
              />
            )}

            {activeTab === 'youtube' && (
              <YoutubeLinkPanel
                url={youtubeUrl}
                inspected={inspectedYoutube}
                outputLanguage={outputLanguage}
                isInspecting={isInspectingYt}
                isAnalyzing={isAnalyzingYt}
                error={youtubeError}
                onChangeUrl={setYoutubeUrl}
                onChangeOutputLanguage={setOutputLanguage}
                onInspect={handleInspectYoutube}
                onAnalyze={handleAnalyzeYoutube}
                onSwitchToUpload={() => setActiveTab('upload')}
                t={t.youtube}
                outputLangLabel={t.outputLangLabel}
              />
            )}

            {activeTab === 'watermark' && (
              <WatermarkStudio
                selectedFile={selectedFile}
                previewUrl={previewUrl}
                videoDuration={videoDuration}
                onSelectFile={handleSelectFile}
                onDurationLoaded={setVideoDuration}
                onClearFile={handleClearFile}
                autoInsertSignal={watermarkAutoInsertSignal}
                t={t.watermark}
              />
            )}

            {activeTab === 'analysis' &&
              (currentResult ? (
                <AnalysisView result={currentResult} t={t.analysis} />
              ) : (
                renderEmptyState()
              ))}

            {activeTab === 'seo' &&
              (currentResult ? (
                <SeoView result={currentResult} t={t.seo} />
              ) : (
                renderEmptyState()
              ))}

            {activeTab === 'thumbnails' &&
              (currentResult ? (
                <ThumbnailStudio
                  concepts={currentResult.thumbnailConcepts}
                  extractedFrames={extractedFrames}
                  t={t.thumbnails}
                />
              ) : (
                renderEmptyState()
              ))}

            {activeTab === 'missing' &&
              (currentResult ? (
                <MissingPartsView result={currentResult} t={t.missing} />
              ) : (
                renderEmptyState()
              ))}

            {activeTab === 'editing' &&
              (currentResult ? (
                <EditingView result={currentResult} t={t.editing} />
              ) : (
                renderEmptyState()
              ))}

            {activeTab === 'report' &&
              (currentResult ? (
                <ReportExportView result={currentResult} t={t.report} />
              ) : (
                renderEmptyState()
              ))}
          </div>
        </main>

        {/* Mobile Pro Video Editor Slide-Up Tools & Projects Sheet */}
        {mobileToolsOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex flex-col justify-end bg-black/70 backdrop-blur-sm">
            <div
              className="flex-1"
              onClick={() => setMobileToolsOpen(false)}
              aria-hidden="true"
            />
            <div className="bg-[#0a0d18] border-t border-slate-800 rounded-t-2xl p-4 pb-20 space-y-5 max-h-[78vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-white font-display">SUPER EDIT Tools</div>
                  <div className="text-[11px] text-slate-400">{t.tagline}</div>
                </div>
                <button
                  type="button"
                  aria-label="Close studio tools"
                  onClick={() => setMobileToolsOpen(false)}
                  className="p-2 text-slate-400 hover:text-white rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(['watermark', 'thumbnails', 'missing', 'editing', 'report'] as DashboardTab[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => selectTab(tab)}
                    className={`flex items-center gap-2.5 px-3.5 py-3 text-xs font-semibold rounded-xl border transition-colors text-left cursor-pointer ${
                      activeTab === tab
                        ? 'bg-gradient-to-r from-violet-600/25 to-sky-500/20 border-blue-500/50 text-white'
                        : 'bg-[#0f1322] border-slate-800 text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    {tabIcon(tab)}
                    <span className="truncate">{t.tabs[tab]}</span>
                  </button>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-sky-400" />
                    {t.history} ({history.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleTestFreeTier}
                    className="text-xs font-medium text-sky-300 hover:text-sky-200 cursor-pointer"
                  >
                    {isTestingApi ? t.testingApi : t.testApi}
                  </button>
                </div>

                {history.length === 0 ? (
                  <p className="text-xs text-slate-500">{t.noHistory}</p>
                ) : (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {history.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#0f1322] border border-slate-800/70"
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectHistoryItem(item)}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="text-xs font-medium text-slate-100 truncate">
                            {item.sourceLabel}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                            {item.outputLanguage} · {formatDateShort(item.createdAt)}
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label={`${t.deleteHistory} ${item.sourceLabel}`}
                          onClick={() => handleDeleteHistoryItem(item.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Mobile Pro Video Editor Fixed Bottom Dock (56px, safe-area aware) */}
        <nav
          aria-label="Mobile studio dock"
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#070913]/95 backdrop-blur-md border-t border-slate-800/90 studio-safe-bottom"
        >
          <div className="grid grid-cols-5 h-14 px-1">
            {(
              [
                { tab: 'upload' as DashboardTab, label: uiLang === 'hi' ? 'अपलोड' : 'Upload' },
                { tab: 'youtube' as DashboardTab, label: uiLang === 'hi' ? 'लिंक' : 'Link' },
                { tab: 'analysis' as DashboardTab, label: uiLang === 'hi' ? 'विश्लेषण' : 'Analyze' },
                { tab: 'seo' as DashboardTab, label: 'SEO' },
              ] as const
            ).map(({ tab, label }) => {
              const active = activeTab === tab && !mobileToolsOpen;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => selectTab(tab)}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    active ? 'text-sky-300' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span
                    className={`p-1 rounded-lg ${
                      active ? 'bg-gradient-to-r from-violet-600/30 to-sky-500/30 text-white' : ''
                    }`}
                  >
                    {tabIcon(tab)}
                  </span>
                  <span className="truncate max-w-[64px]">{label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setMobileToolsOpen((prev) => !prev)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                mobileToolsOpen || isSecondaryToolActive
                  ? 'text-sky-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span
                className={`p-1 rounded-lg ${
                  mobileToolsOpen || isSecondaryToolActive
                    ? 'bg-gradient-to-r from-violet-600/30 to-sky-500/30 text-white'
                    : ''
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </span>
              <span className="truncate max-w-[64px]">{uiLang === 'hi' ? 'टूल्स' : 'Studio'}</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
