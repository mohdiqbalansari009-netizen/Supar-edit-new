import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { VideoAnalysisResult } from '../types/analysis';
import type { Translations } from '../i18n/translations';
import { CopyButton } from './CopyButton';

interface MissingPartsViewProps {
  result: VideoAnalysisResult;
  t: Translations['missing'];
}

export function MissingPartsView({ result, t }: MissingPartsViewProps) {
  const { missingParts } = result;

  const severityColor = (severity: string) => {
    if (severity === 'High') return 'text-rose-400';
    if (severity === 'Medium') return 'text-amber-400';
    return 'text-sky-400';
  };

  return (
    <section className="space-y-6">
      <div className="pb-4 border-b border-slate-800/80">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-50">{t.title}</h2>
        <p className="text-sm text-slate-400 mt-1 max-w-2xl">{t.subtitle}</p>
      </div>

      {/* Explicit Honesty Notice */}
      <div className="border border-slate-700/80 bg-[#0b0d16] rounded-xl p-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          {missingParts.disclaimer}
        </p>
      </div>

      {/* Continuity Overview */}
      {missingParts.overallContinuitySummary && (
        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-2">{t.continuitySummary}</h3>
          <p className="text-sm text-slate-300 leading-relaxed">
            {missingParts.overallContinuitySummary}
          </p>
        </div>
      )}

      {/* Detected Issues */}
      {missingParts.issues.length === 0 ? (
        <div className="border border-emerald-500/30 bg-emerald-950/15 rounded-xl p-6 flex items-center gap-3 text-sm text-emerald-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{t.noIssues}</span>
        </div>
      ) : (
        <div className="space-y-4">
          {missingParts.issues.map((issue, idx) => (
            <article
              key={idx}
              className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/70">
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <AlertTriangle className={`w-4 h-4 shrink-0 ${severityColor(issue.severity)}`} />
                  <span className="font-mono text-indigo-300 tabular-nums font-medium">
                    {issue.timestamp}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="font-semibold text-slate-100 text-sm">{issue.issueType}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className={`font-medium ${severityColor(issue.severity)}`}>
                    {issue.severity} Priority
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-1">{t.problem}</div>
                  <p className="text-slate-200 leading-relaxed">{issue.problemDescription}</p>
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-1">{t.correction}</div>
                  <p className="text-slate-300 leading-relaxed">{issue.suggestedCorrection}</p>
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-1">{t.replacementScene}</div>
                  <p className="text-slate-300 leading-relaxed">{issue.suggestedReplacementScene}</p>
                </div>
              </div>

              {issue.aiVisualPrompt && (
                <div className="pt-3 border-t border-slate-800/70 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs font-medium text-indigo-300">{t.visualPrompt}</div>
                    <p className="text-xs text-slate-400 leading-relaxed">{issue.aiVisualPrompt}</p>
                  </div>
                  <CopyButton text={issue.aiVisualPrompt} label={t.copyPrompt} />
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
