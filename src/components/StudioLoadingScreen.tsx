import { SuperEditLogo } from './SuperEditLogo';

interface StudioLoadingScreenProps {
  visible: boolean;
  percent?: number;
  stageMessage?: string;
  mode: 'boot' | 'analysis';
}

export function StudioLoadingScreen({
  visible,
  percent,
  stageMessage,
  mode,
}: StudioLoadingScreenProps) {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 bg-[#05060b]/94 backdrop-blur-md flex items-center justify-center p-6 transition-opacity duration-200"
    >
      <div className="w-full max-w-sm border border-indigo-500/30 bg-[#0a0d18] rounded-2xl p-6 sm:p-7 space-y-6 shadow-[0_24px_80px_rgba(37,99,235,0.22)]">
        <div className="flex flex-col items-center text-center gap-3">
          <SuperEditLogo size="lg" showWordmark showTagline />
        </div>

        {/* Studio timeline scrub indicator */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="text-slate-300 truncate">
              {stageMessage ||
                (mode === 'boot'
                  ? 'Initializing AI Video & Shorts Studio...'
                  : 'Analyzing video frames, audio, and SEO...')}
            </span>
            {typeof percent === 'number' && (
              <span className="font-mono font-semibold text-sky-300 tabular-nums shrink-0">
                {Math.max(0, Math.min(100, Math.round(percent)))}%
              </span>
            )}
          </div>

          <div className="h-2 w-full bg-slate-900 border border-slate-800 rounded-full overflow-hidden">
            {typeof percent === 'number' ? (
              <div
                className="h-full bg-gradient-to-r from-violet-600 via-blue-500 to-sky-400 transition-all duration-300"
                style={{ width: `${Math.max(8, Math.min(100, percent))}%` }}
              />
            ) : (
              <div className="h-full w-2/3 bg-gradient-to-r from-violet-600 via-blue-500 to-sky-400 animate-pulse rounded-full" />
            )}
          </div>

          {/* Subtle editor timeline ruler marks */}
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-600 tabular-nums pt-0.5">
            <span>00:00</span>
            <span>00:15</span>
            <span>00:30</span>
            <span>00:45</span>
            <span>01:00</span>
          </div>
        </div>
      </div>
    </div>
  );
}
