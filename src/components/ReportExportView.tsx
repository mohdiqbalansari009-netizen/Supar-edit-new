import { Download, FileCode2, FileText } from 'lucide-react';
import type { VideoAnalysisResult } from '../types/analysis';
import type { Translations } from '../i18n/translations';
import {
  buildMarkdownReport,
  formatDateShort,
  triggerFileDownload,
} from '../utils/formatters';
import { CopyButton } from './CopyButton';

interface ReportExportViewProps {
  result: VideoAnalysisResult;
  t: Translations['report'];
}

export function ReportExportView({ result, t }: ReportExportViewProps) {
  const markdownReport = buildMarkdownReport(result);
  const slug = result.sourceLabel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'super-edit-report';

  return (
    <section className="space-y-6">
      <div className="pb-4 border-b border-slate-800/80">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-50">{t.title}</h2>
        <p className="text-sm text-slate-400 mt-1 max-w-2xl">{t.subtitle}</p>
      </div>

      {/* Metadata Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-4">
          <div className="text-xs text-slate-400">{t.source}</div>
          <div className="text-sm font-semibold text-slate-100 mt-1 truncate">
            {result.sourceLabel}
          </div>
        </div>
        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-4">
          <div className="text-xs text-slate-400">{t.model}</div>
          <div className="text-sm font-mono font-medium text-indigo-300 mt-1 truncate">
            {result.modelUsed}
          </div>
        </div>
        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-4">
          <div className="text-xs text-slate-400">{t.language}</div>
          <div className="text-sm font-semibold text-slate-100 mt-1">
            {result.outputLanguage}
          </div>
        </div>
        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-4">
          <div className="text-xs text-slate-400">{t.generatedAt}</div>
          <div className="text-sm font-mono text-slate-200 mt-1 tabular-nums">
            {formatDateShort(result.createdAt)}
          </div>
        </div>
      </div>

      {/* Export Actions */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() =>
            triggerFileDownload(`${slug}-seo-report.md`, markdownReport, 'text/markdown;charset=utf-8')
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-violet-600 via-blue-600 to-sky-500 hover:from-violet-500 hover:via-blue-500 hover:to-sky-400 rounded-lg transition-all whitespace-nowrap cursor-pointer"
        >
          <Download className="w-4 h-4" />
          {t.downloadMd}
        </button>

        <button
          type="button"
          onClick={() =>
            triggerFileDownload(`${slug}-seo-report.txt`, markdownReport, 'text/plain;charset=utf-8')
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-100 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          <FileText className="w-4 h-4" />
          {t.downloadTxt}
        </button>

        <button
          type="button"
          onClick={() =>
            triggerFileDownload(
              `${slug}-seo-report.json`,
              JSON.stringify(result, null, 2),
              'application/json;charset=utf-8',
            )
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-100 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          <FileCode2 className="w-4 h-4" />
          {t.downloadJson}
        </button>

        <CopyButton
          text={markdownReport}
          label={t.copyFullReport}
          className="py-2.5 px-4 text-xs sm:text-sm"
        />
      </div>

      {/* Full Report Preview */}
      <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">{t.projectSummary}</h3>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {markdownReport.length.toLocaleString()} chars
          </span>
        </div>
        <pre className="p-5 text-xs sm:text-sm text-slate-300 font-mono leading-relaxed whitespace-pre-wrap overflow-x-auto max-h-[540px]">
          {markdownReport}
        </pre>
      </div>
    </section>
  );
}
