import { useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Link2, Loader2, PlaySquare, Upload } from 'lucide-react';
import type {
  ApiErrorResponse,
  SeoOutputLanguage,
  YoutubeInspectResponse,
} from '../types/analysis';
import type { Translations } from '../i18n/translations';

interface YoutubeLinkPanelProps {
  url: string;
  inspected: YoutubeInspectResponse | null;
  outputLanguage: SeoOutputLanguage;
  isInspecting: boolean;
  isAnalyzing: boolean;
  error: ApiErrorResponse | null;
  onChangeUrl: (val: string) => void;
  onChangeOutputLanguage: (lang: SeoOutputLanguage) => void;
  onInspect: () => void;
  onAnalyze: () => void;
  onSwitchToUpload: () => void;
  t: Translations['youtube'];
  outputLangLabel: string;
}

const LANGUAGES: SeoOutputLanguage[] = ['English', 'Hindi', 'Urdu', 'Hinglish'];

export function YoutubeLinkPanel({
  url,
  inspected,
  outputLanguage,
  isInspecting,
  isAnalyzing,
  error,
  onChangeUrl,
  onChangeOutputLanguage,
  onInspect,
  onAnalyze,
  onSwitchToUpload,
  t,
  outputLangLabel,
}: YoutubeLinkPanelProps) {
  const [thumbBroken, setThumbBroken] = useState(false);

  return (
    <section className="space-y-6">
      <div className="pb-4 border-b border-slate-800/80">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-50">{t.title}</h2>
        <p className="text-sm text-slate-400 mt-1 max-w-2xl">{t.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-4">
            <label htmlFor="yt-url-input" className="block text-xs font-medium text-slate-300">
              YouTube Shorts / Watch URL
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="yt-url-input"
                  type="url"
                  value={url}
                  onChange={(e) => {
                    setThumbBroken(false);
                    onChangeUrl(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && url.trim() && !isInspecting) {
                      onInspect();
                    }
                  }}
                  placeholder={t.inputPlaceholder}
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-100 bg-[#070911] border border-slate-800 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
              <button
                type="button"
                disabled={!url.trim() || isInspecting || isAnalyzing}
                onClick={onInspect}
                className="px-4 py-2.5 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isInspecting ? t.inspectingButton : t.inspectButton}
              </button>
            </div>
            <p className="text-xs text-slate-500">{t.supportedFormats}</p>
          </div>

          {/* Validated Metadata Preview */}
          {inspected && (
            <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="w-full sm:w-44 aspect-video rounded-lg overflow-hidden border border-slate-800 bg-[#070911] shrink-0 flex items-center justify-center">
                  {inspected.thumbnailUrl && !thumbBroken ? (
                    <img
                      src={inspected.thumbnailUrl}
                      alt={inspected.title || 'YouTube video thumbnail'}
                      referrerPolicy="no-referrer"
                      onError={() => setThumbBroken(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-slate-500 p-3 text-center">
                      <PlaySquare className="w-6 h-6" />
                      <span className="text-[11px] font-mono">{inspected.videoId}</span>
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-emerald-400">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {inspected.metadataAvailable
                        ? 'Public metadata verified via official YouTube oEmbed'
                        : 'Valid YouTube link format detected'}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-100 leading-snug">
                    {inspected.title || `YouTube Video (${inspected.videoId})`}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                    {inspected.authorName && (
                      <>
                        <span>
                          {t.channelLabel}: <strong className="text-slate-200">{inspected.authorName}</strong>
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span>
                      {t.videoIdLabel}: <strong className="font-mono text-slate-200">{inspected.videoId}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t.formatLabel}:{' '}
                      <strong className="text-slate-200">
                        {inspected.isShortUrl ? t.shortFormat : t.standardFormat}
                      </strong>
                    </span>
                  </div>
                  {inspected.message && (
                    <p className="text-xs text-amber-300 leading-relaxed pt-1">
                      {inspected.message}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Output Language & Analyze Action */}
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

          <p className="text-xs text-slate-400 leading-relaxed">{t.officialNotice}</p>

          <button
            type="button"
            disabled={!url.trim() || isAnalyzing || isInspecting}
            onClick={onAnalyze}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-gradient-to-r from-violet-600 via-blue-600 to-sky-500 hover:from-violet-500 hover:via-blue-500 hover:to-sky-400 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-all whitespace-nowrap cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {t.analyzingButton}
              </>
            ) : (
              <>
                <span>{t.analyzeButton}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-lg border border-rose-500/40 bg-rose-950/30 text-xs text-rose-200 space-y-3"
            >
              <div className="flex items-start gap-2.5 leading-relaxed">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="space-y-1.5 min-w-0 flex-1">
                  <p className="font-medium text-rose-100">
                    {error.code === 'PROXY_HTML_RESPONSE'
                      ? 'Proxy Returned HTML Instead of JSON'
                      : error.code === 'YOUTUBE_DIRECT_UNAVAILABLE'
                        ? 'Direct YouTube Video Access Unavailable'
                        : error.code === 'QUOTA_EXCEEDED'
                          ? 'Free Tier Quota Limit Reached'
                          : 'Link Validation / Analysis Error'}
                  </p>
                  <p>{error.error}</p>
                  {error.apiError && error.apiError !== error.error && (
                    <p className="font-mono text-[11px] text-rose-300/90 bg-black/40 border border-rose-900/60 rounded px-2.5 py-1.5 break-words">
                      {error.modelAttempted ? `[${error.modelAttempted}] ` : ''}
                      {error.apiError}
                    </p>
                  )}
                </div>
              </div>
              {error.suggestUpload && (
                <button
                  type="button"
                  onClick={onSwitchToUpload}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {t.switchToUpload}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
