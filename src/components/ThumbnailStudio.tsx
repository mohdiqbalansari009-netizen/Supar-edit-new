import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, RefreshCw } from 'lucide-react';
import type { ThumbnailConcept } from '../types/analysis';
import type { Translations } from '../i18n/translations';
import {
  downloadCanvasImage,
  PRESET_PALETTES,
  renderThumbnailCanvas,
} from '../utils/canvasThumbnail';

interface ThumbnailCardProps {
  index: 0 | 1 | 2;
  concept: ThumbnailConcept;
  videoFrameUrl: string | null;
  t: Translations['thumbnails'];
}

function ThumbnailCard({ index, concept, videoFrameUrl, t }: ThumbnailCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [headline, setHeadline] = useState(concept.headline);
  const [subheadline, setSubheadline] = useState(concept.subheadline);
  const [templateIndex, setTemplateIndex] = useState<0 | 1 | 2>(index);
  const [paletteIdx, setPaletteIdx] = useState(index % PRESET_PALETTES.length);
  const [useFrame, setUseFrame] = useState(Boolean(videoFrameUrl));
  const [seedOffset, setSeedOffset] = useState(index * 7 + 1);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  useEffect(() => {
    setHeadline(concept.headline);
    setSubheadline(concept.subheadline);
  }, [concept.headline, concept.subheadline]);

  useEffect(() => {
    setUseFrame(Boolean(videoFrameUrl));
  }, [videoFrameUrl]);

  useEffect(() => {
    if (!canvasRef.current) return;
    const palette = PRESET_PALETTES[paletteIdx]?.colors ?? concept.colorPalette;
    void renderThumbnailCanvas(canvasRef.current, {
      templateIndex,
      headline,
      subheadline,
      kicker: concept.badgeText || concept.styleName,
      palette,
      frameDataUrl: useFrame ? videoFrameUrl : null,
      seedOffset,
    });
  }, [templateIndex, headline, subheadline, paletteIdx, useFrame, videoFrameUrl, seedOffset, concept]);

  const handleShuffle = () => {
    setPaletteIdx((prev) => (prev + 1) % PRESET_PALETTES.length);
    setTemplateIndex((prev) => ((prev + 1) % 3) as 0 | 1 | 2);
    setSeedOffset((prev) => prev + 11);
  };

  const handleCopyPrompt = async () => {
    if (!concept.externalAiImagePrompt) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(concept.externalAiImagePrompt);
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      const ta = document.createElement('textarea');
      ta.value = concept.externalAiImagePrompt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 1800);
  };

  const handleDownload = (format: 'png' | 'jpeg') => {
    if (!canvasRef.current) return;
    const safeName = `shorts-thumbnail-${index + 1}-9x16`;
    downloadCanvasImage(canvasRef.current, format, safeName);
  };

  return (
    <article className="flex flex-col border border-slate-800/80 bg-[#0b0d16] rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/80">
        <div className="min-w-0">
          <div className="text-xs text-slate-400">
            {t.designLabel} 0{index + 1} · 1080×1920 · 9:16
          </div>
          <h3 className="text-sm font-semibold text-slate-100 truncate mt-0.5">
            {concept.styleName}
          </h3>
        </div>
        <button
          type="button"
          onClick={handleShuffle}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {t.regenerate}
        </button>
      </div>

      {/* 9:16 Canvas Preview */}
      <div className="p-4 bg-[#07080f] flex justify-center">
        <div className="w-full max-w-[240px] aspect-[9/16] rounded-lg overflow-hidden border border-slate-800/90 bg-black">
          <canvas
            ref={canvasRef}
            className="w-full h-full object-cover block"
            aria-label={`${concept.styleName} vertical 9:16 thumbnail preview`}
          />
        </div>
      </div>

      {/* Live Editor Controls */}
      <div className="p-4 space-y-3 border-t border-slate-800/80">
        <div>
          <label className="block text-xs text-slate-400 mb-1">{t.headlineLabel}</label>
          <input
            type="text"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            className="w-full px-3 py-2 text-sm text-slate-100 bg-[#070911] border border-slate-800 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
          />
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">{t.subheadlineLabel}</label>
          <input
            type="text"
            value={subheadline}
            onChange={(e) => setSubheadline(e.target.value)}
            className="w-full px-3 py-2 text-sm text-slate-100 bg-[#070911] border border-slate-800 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">{t.accentLabel}</label>
            <select
              value={paletteIdx}
              onChange={(e) => setPaletteIdx(Number(e.target.value))}
              className="w-full px-2.5 py-2 text-xs text-slate-200 bg-[#070911] border border-slate-800 rounded-lg focus:outline-none focus:border-indigo-500"
            >
              {PRESET_PALETTES.map((p, idx) => (
                <option key={p.name} value={idx}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">{t.frameSourceLabel}</label>
            <div className="flex p-0.5 bg-[#070911] border border-slate-800 rounded-lg">
              <button
                type="button"
                disabled={!videoFrameUrl}
                onClick={() => setUseFrame(true)}
                className={`flex-1 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  useFrame && videoFrameUrl
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.useVideoFrame}
              </button>
              <button
                type="button"
                onClick={() => setUseFrame(false)}
                className={`flex-1 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  !useFrame || !videoFrameUrl
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.useStudioBackdrop}
              </button>
            </div>
          </div>
        </div>

        {/* Download Buttons */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => handleDownload('png')}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-gradient-to-r from-violet-600 via-blue-600 to-sky-500 hover:from-violet-500 hover:via-blue-500 hover:to-sky-400 rounded-lg transition-all whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {t.downloadPng}
          </button>
          <button
            type="button"
            onClick={() => handleDownload('jpeg')}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {t.downloadJpg}
          </button>
        </div>

        {/* Optional External AI Prompt */}
        {concept.externalAiImagePrompt && (
          <div className="pt-3 border-t border-slate-800/70">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-medium text-slate-400">{t.promptTitle}</span>
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedPrompt ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedPrompt ? 'Copied' : t.copyPrompt}
              </button>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">
              {concept.externalAiImagePrompt}
            </p>
          </div>
        )}
      </div>
    </article>
  );
}

interface ThumbnailStudioProps {
  concepts: ThumbnailConcept[];
  extractedFrames: Array<string | null>;
  t: Translations['thumbnails'];
}

export function ThumbnailStudio({ concepts, extractedFrames, t }: ThumbnailStudioProps) {
  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-800/80">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-50">{t.title}</h2>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">{t.subtitle}</p>
        </div>
        <p className="text-xs text-slate-400 max-w-sm sm:text-right">{t.zeroCostNote}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {concepts.slice(0, 3).map((concept, idx) => (
          <ThumbnailCard
            key={concept.id || idx}
            index={idx as 0 | 1 | 2}
            concept={concept}
            videoFrameUrl={extractedFrames[idx] ?? extractedFrames[0] ?? null}
            t={t}
          />
        ))}
      </div>
    </section>
  );
}
