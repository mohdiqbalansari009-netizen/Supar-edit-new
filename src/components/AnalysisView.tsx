import type { VideoAnalysisResult } from '../types/analysis';
import type { Translations } from '../i18n/translations';
import { CopyButton } from './CopyButton';

interface AnalysisViewProps {
  result: VideoAnalysisResult;
  t: Translations['analysis'];
}

export function AnalysisView({ result, t }: AnalysisViewProps) {
  const { videoAnalysis } = result;

  return (
    <section className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 border-b border-slate-800/80">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-50">{t.title}</h2>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 mt-1.5">
            <span>
              {t.category}: <strong className="text-slate-200">{videoAnalysis.category}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t.topic}: <strong className="text-slate-200">{videoAnalysis.topic}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-indigo-300">{result.modelUsed}</span>
          </div>
        </div>
      </div>

      {/* Story Summary & Narrative Arc */}
      <div className="space-y-4">
        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-2">{t.summary}</h3>
          <p className="text-sm text-slate-300 leading-relaxed">{videoAnalysis.summary}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-4">
            <div className="text-xs font-medium text-indigo-300 mb-1.5">01. {t.beginning}</div>
            <p className="text-sm text-slate-300 leading-relaxed">{videoAnalysis.beginning}</p>
          </div>
          <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-4">
            <div className="text-xs font-medium text-indigo-300 mb-1.5">02. {t.middle}</div>
            <p className="text-sm text-slate-300 leading-relaxed">{videoAnalysis.middle}</p>
          </div>
          <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-4">
            <div className="text-xs font-medium text-indigo-300 mb-1.5">03. {t.ending}</div>
            <p className="text-sm text-slate-300 leading-relaxed">{videoAnalysis.ending}</p>
          </div>
        </div>
      </div>

      {/* Audio, Dialogue, and Captions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-100">{t.dialogue}</h3>
            <CopyButton text={videoAnalysis.spokenDialogueTranscript} />
          </div>
          <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
            {videoAnalysis.spokenDialogueTranscript || 'No spoken dialogue detected in this clip.'}
          </p>
        </div>

        <div className="lg:col-span-5 border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-xs font-medium text-slate-400 mb-1">{t.voiceAudio}</h3>
            <p className="text-sm text-slate-200 leading-relaxed">
              {videoAnalysis.voiceAndAudioStyle}
            </p>
          </div>
          <div className="pt-3 border-t border-slate-800/70">
            <h3 className="text-xs font-medium text-slate-400 mb-1">{t.bgMusic}</h3>
            <p className="text-sm text-slate-200 leading-relaxed">
              {videoAnalysis.backgroundMusic}
            </p>
          </div>
          <div className="pt-3 border-t border-slate-800/70">
            <h3 className="text-xs font-medium text-slate-400 mb-1.5">{t.captionsDetected}</h3>
            {videoAnalysis.onScreenCaptionsDetected.length > 0 ? (
              <ul className="space-y-1.5 text-xs text-slate-300">
                {videoAnalysis.onScreenCaptionsDetected.map((cap, idx) => (
                  <li key={idx} className="leading-relaxed">
                    “{cap}”
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">No on-screen captions detected.</p>
            )}
          </div>
        </div>
      </div>

      {/* Key Moments */}
      {videoAnalysis.importantMoments.length > 0 && (
        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100">{t.importantMoments}</h3>
          <div className="divide-y divide-slate-800/70">
            {videoAnalysis.importantMoments.map((item, idx) => (
              <div key={idx} className="py-2.5 flex items-baseline gap-4 text-sm">
                <span className="font-mono text-xs text-indigo-300 tabular-nums shrink-0 w-16">
                  {item.timestamp}
                </span>
                <span className="text-slate-300">{item.moment}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Scene-by-Scene Breakdown Table */}
      {videoAnalysis.scenes.length > 0 && (
        <div className="border border-slate-800/80 bg-[#0b0d16] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800/80">
            <h3 className="text-sm font-semibold text-slate-100">{t.sceneBreakdown}</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs text-slate-400">
                  <th className="py-3 px-4 font-medium whitespace-nowrap">Time</th>
                  <th className="py-3 px-4 font-medium">{t.visual}</th>
                  <th className="py-3 px-4 font-medium">{t.spoken}</th>
                  <th className="py-3 px-4 font-medium">{t.audio}</th>
                  <th className="py-3 px-4 font-medium">{t.caption}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs sm:text-sm">
                {videoAnalysis.scenes.map((scene, idx) => (
                  <tr key={idx} className="hover:bg-slate-900/50 transition-colors align-top">
                    <td className="py-3.5 px-4 font-mono text-xs text-indigo-300 tabular-nums whitespace-nowrap">
                      <div>{scene.timestamp}</div>
                      <div className="text-[11px] text-slate-500 font-sans mt-0.5">
                        {scene.importance}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-200 leading-relaxed min-w-[200px]">
                      {scene.visual}
                    </td>
                    <td className="py-3.5 px-4 text-slate-300 leading-relaxed min-w-[180px]">
                      {scene.dialogue || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 leading-relaxed min-w-[160px]">
                      {scene.audioAndMusic || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 leading-relaxed min-w-[140px]">
                      {scene.onScreenCaption || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
