import type { VideoAnalysisResult } from '../types/analysis';
import type { Translations } from '../i18n/translations';
import { CopyButton } from './CopyButton';

interface EditingViewProps {
  result: VideoAnalysisResult;
  t: Translations['editing'];
}

export function EditingView({ result, t }: EditingViewProps) {
  const { improvements } = result;

  return (
    <section className="space-y-6">
      <div className="pb-4 border-b border-slate-800/80">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-50">{t.title}</h2>
        <p className="text-sm text-slate-400 mt-1 max-w-2xl">{t.subtitle}</p>
      </div>

      {/* Opening Hook & Better Ending */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="border border-indigo-500/35 bg-[#0b0d16] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-indigo-300">{t.openingHook}</h3>
            <CopyButton text={improvements.openingHook} />
          </div>
          <p className="text-sm text-slate-100 leading-relaxed">{improvements.openingHook}</p>
        </div>

        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-blue-300">{t.betterEnding}</h3>
            <CopyButton text={improvements.betterEnding} />
          </div>
          <p className="text-sm text-slate-100 leading-relaxed">{improvements.betterEnding}</p>
        </div>
      </div>

      {/* Retention, Captions, Editing Checklists */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100">{t.retentionTips}</h3>
          <ol className="space-y-2.5 text-sm text-slate-300">
            {improvements.viewerRetentionTips.map((tip, i) => (
              <li key={i} className="flex items-baseline gap-2.5 leading-relaxed">
                <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                  0{i + 1}.
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100">{t.captionTips}</h3>
          <ol className="space-y-2.5 text-sm text-slate-300">
            {improvements.captionImprovements.map((tip, i) => (
              <li key={i} className="flex items-baseline gap-2.5 leading-relaxed">
                <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                  0{i + 1}.
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100">{t.editingChecklist}</h3>
          <ol className="space-y-2.5 text-sm text-slate-300">
            {improvements.editingSuggestions.map((tip, i) => (
              <li key={i} className="flex items-baseline gap-2.5 leading-relaxed">
                <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                  0{i + 1}.
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Sound Effects & Transitions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800/80">
            <h3 className="text-sm font-semibold text-slate-100">{t.soundEffects}</h3>
          </div>
          {improvements.soundEffects.length === 0 ? (
            <p className="p-5 text-xs text-slate-500">No additional sound effects suggested.</p>
          ) : (
            <div className="divide-y divide-slate-800/60">
              {improvements.soundEffects.map((sfx, idx) => (
                <div key={idx} className="px-5 py-3 flex items-baseline gap-4 text-sm">
                  <span className="font-mono text-xs text-indigo-300 tabular-nums shrink-0 w-16">
                    {sfx.timestamp}
                  </span>
                  <div className="min-w-0">
                    <div className="font-medium text-slate-100">{sfx.effect}</div>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{sfx.purpose}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800/80">
            <h3 className="text-sm font-semibold text-slate-100">{t.transitions}</h3>
          </div>
          {improvements.sceneTransitions.length === 0 ? (
            <p className="p-5 text-xs text-slate-500">No transition changes suggested.</p>
          ) : (
            <div className="divide-y divide-slate-800/60">
              {improvements.sceneTransitions.map((tr, idx) => (
                <div key={idx} className="px-5 py-3 flex items-baseline gap-4 text-sm">
                  <span className="font-mono text-xs text-blue-300 tabular-nums shrink-0 w-16">
                    {tr.atTimestamp}
                  </span>
                  <div className="min-w-0">
                    <div className="font-medium text-slate-100">{tr.transition}</div>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{tr.reason}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
