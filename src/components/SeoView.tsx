import type { VideoAnalysisResult } from '../types/analysis';
import type { Translations } from '../i18n/translations';
import { CopyButton } from './CopyButton';

interface SeoViewProps {
  result: VideoAnalysisResult;
  t: Translations['seo'];
}

export function SeoView({ result, t }: SeoViewProps) {
  const { seo } = result;
  const hashtagsString = seo.hashtags
    .map((h) => (h.startsWith('#') ? h : `#${h.replace(/\s+/g, '')}`))
    .join(' ');
  const tagsString = seo.tags.join(', ');
  const keywordsString = seo.keywords.join(', ');

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 border-b border-slate-800/80">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-50">{t.title}</h2>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">{t.subtitle}</p>
        </div>
        <div className="text-xs text-slate-400">
          Language: <strong className="text-slate-200">{result.outputLanguage}</strong>
        </div>
      </div>

      {/* Best Recommended Title */}
      <div className="border border-indigo-500/40 bg-gradient-to-br from-violet-950/30 via-[#0b0d16] to-blue-950/25 rounded-xl p-5 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-indigo-300">{t.recommendedTitle}</span>
          <CopyButton text={seo.recommendedTitle} label={t.copy} copiedLabel={t.copied} />
        </div>
        <h3 className="text-lg sm:text-xl font-bold text-white leading-snug">
          {seo.recommendedTitle}
        </h3>
        {seo.recommendedTitleReason && (
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            {seo.recommendedTitleReason}
          </p>
        )}
      </div>

      {/* 5 SEO Titles */}
      <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-100">{t.fiveTitles}</h3>
          <CopyButton
            text={seo.titles.map((title, i) => `${i + 1}. ${title}`).join('\n')}
            label={t.copyAll}
            copiedLabel={t.copied}
          />
        </div>
        <div className="divide-y divide-slate-800/70">
          {seo.titles.map((title, idx) => (
            <div key={idx} className="py-3 flex items-center justify-between gap-4">
              <div className="flex items-baseline gap-3 min-w-0">
                <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                  0{idx + 1}
                </span>
                <p className="text-sm text-slate-200 leading-snug">{title}</p>
              </div>
              <CopyButton text={title} label={t.copy} copiedLabel={t.copied} />
            </div>
          ))}
        </div>
      </div>

      {/* SEO Description */}
      <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-100">{t.description}</h3>
          <CopyButton text={seo.description} label={t.copy} copiedLabel={t.copied} />
        </div>
        <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-line bg-[#070911] border border-slate-800/70 rounded-lg p-4">
          {seo.description}
        </div>
      </div>

      {/* Hashtags, Tags & Keywords — clean unboxed typography (zero pill clutter) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-100">
              {t.hashtags}{' '}
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                ({seo.hashtags.length})
              </span>
            </h3>
            <CopyButton text={hashtagsString} label={t.copyAll} copiedLabel={t.copied} />
          </div>
          <p className="text-sm text-indigo-300/90 leading-relaxed break-words">
            {hashtagsString || '—'}
          </p>
        </div>

        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-100">
              {t.tags}{' '}
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                ({seo.tags.length})
              </span>
            </h3>
            <CopyButton text={tagsString} label={t.copyAll} copiedLabel={t.copied} />
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">{tagsString || '—'}</p>
        </div>

        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-100">
              {t.keywords}{' '}
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                ({seo.keywords.length})
              </span>
            </h3>
            <CopyButton text={keywordsString} label={t.copyAll} copiedLabel={t.copied} />
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">{keywordsString || '—'}</p>
        </div>
      </div>

      {/* Audience, Pinned Comment, Search Metadata */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-100">{t.pinnedComment}</h3>
            <CopyButton text={seo.suggestedPinnedComment} label={t.copy} copiedLabel={t.copied} />
          </div>
          <p className="text-sm text-slate-200 leading-relaxed">{seo.suggestedPinnedComment}</p>
        </div>

        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <h3 className="text-xs font-medium text-slate-400">{t.targetAudience}</h3>
              <CopyButton text={seo.targetAudience} label={t.copy} copiedLabel={t.copied} />
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">{seo.targetAudience}</p>
          </div>
          <div className="pt-3 border-t border-slate-800/70">
            <h3 className="text-xs font-medium text-slate-400 mb-1">{t.searchNotes}</h3>
            <p className="text-sm text-slate-300 leading-relaxed">{seo.searchMetadataNotes}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
