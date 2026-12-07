import fs from 'node:fs/promises';
import path from 'node:path';
import { GoogleGenAI, Type } from '@google/genai';
import type {
  FreeTierStatus,
  SeoOutputLanguage,
  VideoAnalysisResult,
} from '../src/types/analysis.js';
import { prepareVideoForFreeTier } from './videoOptimizer.js';

/**
 * STRICT ZERO-COST FREE-TIER ALLOWLIST ONLY.
 * Paid-only models (gemini-4-neon, gemini-4-carbon, gemini-4-argon,
 * gemini-3.1-flash-lite-image, gemini-nano-banana-2.1, etc.) are strictly excluded.
 * Verified available free-tier models are ordered first to avoid wasted 404 hops.
 */
export const FREE_TIER_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
  'gemini-2.5-flash-lite',
] as const;

export type FreeTierModel = (typeof FREE_TIER_MODELS)[number];

const ALLOWED_LANGUAGES = new Set<SeoOutputLanguage>([
  'English',
  'Hindi',
  'Urdu',
  'Hinglish',
]);

export function sanitizeOutputLanguage(value: unknown): SeoOutputLanguage {
  if (typeof value === 'string' && ALLOWED_LANGUAGES.has(value as SeoOutputLanguage)) {
    return value as SeoOutputLanguage;
  }
  return 'English';
}

export function isApiKeyConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey.length > 5 && apiKey !== 'MY_GEMINI_API_KEY');
}

function sanitizeErrorText(raw: string): string {
  // Never allow any accidental key-like token to appear in error output
  const redacted = raw.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]');
  try {
    const parsed = JSON.parse(redacted) as { error?: { message?: string; status?: string; code?: number } };
    if (parsed?.error?.message) {
      const prefix = [parsed.error.code, parsed.error.status].filter(Boolean).join(' ');
      return prefix ? `${prefix}: ${parsed.error.message}` : parsed.error.message;
    }
  } catch {
    // Not raw JSON; extract nested JSON message if embedded
    const match = redacted.match(/"message"\s*:\s*"([^"]+)"/);
    if (match?.[1]) {
      return match[1];
    }
  }
  return redacted.trim().slice(0, 400);
}

export class FreeTierApiError extends Error {
  statusCode: number;
  code:
    | 'MISSING_KEY'
    | 'INVALID_KEY'
    | 'QUOTA_EXCEEDED'
    | 'YOUTUBE_DIRECT_UNAVAILABLE'
    | 'MODEL_UNAVAILABLE'
    | 'ANALYSIS_FAILED';
  suggestUpload?: boolean;
  apiError?: string;
  modelAttempted?: string;

  constructor(
    message: string,
    statusCode: number,
    code: FreeTierApiError['code'],
    suggestUpload = false,
    apiError?: string,
    modelAttempted?: string,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.suggestUpload = suggestUpload;
    this.apiError = apiError;
    this.modelAttempted = modelAttempted;
  }
}

export function getFreeTierClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new FreeTierApiError(
      'No Gemini API key is configured on the server. Add a free-tier GEMINI_API_KEY in Settings > Secrets (no Google Cloud billing required).',
      503,
      'MISSING_KEY',
      false,
      'process.env.GEMINI_API_KEY is unset or still set to placeholder value.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function classifyGeminiError(err: unknown, modelAttempted?: string): {
  status: number;
  code: FreeTierApiError['code'];
  message: string;
  apiError: string;
  modelAttempted?: string;
  retryableNextModel: boolean;
} {
  const raw = err instanceof Error ? err.message : String(err);
  const cleanApiError = sanitizeErrorText(raw);
  const lower = raw.toLowerCase();
  const numericStatus =
    typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status?: unknown }).status === 'number'
      ? (err as { status: number }).status
      : 0;

  if (
    numericStatus === 401 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    numericStatus === 403
  ) {
    return {
      status: 401,
      code: 'INVALID_KEY',
      message:
        'Your Gemini API key was rejected or lacks access. Please verify your free-tier key in Settings > Secrets.',
      apiError: cleanApiError,
      modelAttempted,
      retryableNextModel: false,
    };
  }

  if (
    numericStatus === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      message:
        'Gemini Free Tier rate or daily quota limit reached. Strict Zero-Cost Mode will never switch to a paid model. Please wait 60 seconds and try again, or upload a shorter clip.',
      apiError: cleanApiError,
      modelAttempted,
      retryableNextModel: true,
    };
  }

  if (numericStatus === 404 || lower.includes('not_found') || lower.includes('not found')) {
    return {
      status: 503,
      code: 'MODEL_UNAVAILABLE',
      message: `Free-tier model ${modelAttempted || 'requested'} is unavailable in this region.`,
      apiError: cleanApiError,
      modelAttempted,
      retryableNextModel: true,
    };
  }

  return {
    status: numericStatus >= 400 && numericStatus < 600 ? numericStatus : 502,
    code: 'ANALYSIS_FAILED',
    message: cleanApiError || 'Gemini Free Tier analysis failed.',
    apiError: cleanApiError,
    modelAttempted,
    retryableNextModel: numericStatus >= 500,
  };
}

export async function testFreeTierConnection(): Promise<FreeTierStatus> {
  const keyPresent = isApiKeyConfigured();
  let ai: GoogleGenAI;
  try {
    ai = getFreeTierClient();
  } catch (err) {
    const e = err instanceof FreeTierApiError ? err : new FreeTierApiError('Missing key', 503, 'MISSING_KEY');
    return {
      ok: false,
      zeroCostMode: true,
      apiKeyConfigured: keyPresent,
      activeModel: null,
      checkedModels: [],
      errorCode: e.code === 'MISSING_KEY' ? 'MISSING_KEY' : 'UNKNOWN',
      message: e.message,
      apiError: e.apiError,
    };
  }

  const checkedModels: FreeTierStatus['checkedModels'] = [];
  let activeModel: string | null = null;
  let lastError: { code: FreeTierStatus['errorCode']; message: string; apiError?: string } | null = null;

  for (const model of FREE_TIER_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: 'Reply with OK.',
      });
      const text = (response.text ?? '').trim();
      checkedModels.push({ model, available: true, message: text || 'Connected' });
      if (!activeModel) {
        activeModel = model;
        break;
      }
    } catch (err) {
      const info = classifyGeminiError(err, model);
      checkedModels.push({
        model,
        available: false,
        errorCode: info.code,
        message: info.message,
        apiError: info.apiError,
      });
      lastError = {
        code:
          info.code === 'INVALID_KEY' ||
          info.code === 'QUOTA_EXCEEDED' ||
          info.code === 'MODEL_UNAVAILABLE'
            ? info.code
            : 'UNKNOWN',
        message: info.message,
        apiError: info.apiError,
      };
      if (!info.retryableNextModel) break;
    }
  }

  if (activeModel) {
    return {
      ok: true,
      zeroCostMode: true,
      apiKeyConfigured: keyPresent,
      activeModel,
      checkedModels,
      message: `Connected to free-tier model ${activeModel} using server-side GEMINI_API_KEY. Strictly zero-cost mode active.`,
    };
  }

  return {
    ok: false,
    zeroCostMode: true,
    apiKeyConfigured: keyPresent,
    activeModel: null,
    checkedModels,
    errorCode: lastError?.code ?? 'MODEL_UNAVAILABLE',
    message:
      lastError?.message ??
      'No free-tier Gemini model responded. Please check your free API key or wait for quota reset.',
    apiError: lastError?.apiError,
  };
}

const ANALYSIS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  required: ['videoAnalysis', 'seo', 'thumbnailConcepts', 'missingParts', 'improvements'],
  properties: {
    videoAnalysis: {
      type: Type.OBJECT,
      required: [
        'category',
        'topic',
        'summary',
        'beginning',
        'middle',
        'ending',
        'spokenDialogueTranscript',
        'voiceAndAudioStyle',
        'backgroundMusic',
        'onScreenCaptionsDetected',
        'importantMoments',
        'scenes',
      ],
      properties: {
        category: { type: Type.STRING },
        topic: { type: Type.STRING },
        summary: { type: Type.STRING },
        beginning: { type: Type.STRING },
        middle: { type: Type.STRING },
        ending: { type: Type.STRING },
        spokenDialogueTranscript: { type: Type.STRING },
        voiceAndAudioStyle: { type: Type.STRING },
        backgroundMusic: { type: Type.STRING },
        onScreenCaptionsDetected: { type: Type.ARRAY, items: { type: Type.STRING } },
        importantMoments: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['timestamp', 'moment'],
            properties: {
              timestamp: { type: Type.STRING },
              moment: { type: Type.STRING },
            },
          },
        },
        scenes: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['timestamp', 'visual', 'dialogue', 'audioAndMusic', 'onScreenCaption', 'importance'],
            properties: {
              timestamp: { type: Type.STRING },
              visual: { type: Type.STRING },
              dialogue: { type: Type.STRING },
              audioAndMusic: { type: Type.STRING },
              onScreenCaption: { type: Type.STRING },
              importance: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
            },
          },
        },
      },
    },
    seo: {
      type: Type.OBJECT,
      required: [
        'titles',
        'recommendedTitle',
        'recommendedTitleReason',
        'description',
        'hashtags',
        'tags',
        'keywords',
        'targetAudience',
        'suggestedPinnedComment',
        'searchMetadataNotes',
      ],
      properties: {
        titles: { type: Type.ARRAY, items: { type: Type.STRING } },
        recommendedTitle: { type: Type.STRING },
        recommendedTitleReason: { type: Type.STRING },
        description: { type: Type.STRING },
        hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
        tags: { type: Type.ARRAY, items: { type: Type.STRING } },
        keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
        targetAudience: { type: Type.STRING },
        suggestedPinnedComment: { type: Type.STRING },
        searchMetadataNotes: { type: Type.STRING },
      },
    },
    thumbnailConcepts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: [
          'id',
          'styleName',
          'headline',
          'subheadline',
          'badgeText',
          'subjectFocus',
          'backgroundMood',
          'colorPalette',
          'suggestedFrameTimestamp',
          'externalAiImagePrompt',
        ],
        properties: {
          id: { type: Type.STRING },
          styleName: { type: Type.STRING },
          headline: { type: Type.STRING },
          subheadline: { type: Type.STRING },
          badgeText: { type: Type.STRING },
          subjectFocus: { type: Type.STRING },
          backgroundMood: { type: Type.STRING },
          colorPalette: { type: Type.ARRAY, items: { type: Type.STRING } },
          suggestedFrameTimestamp: { type: Type.STRING },
          externalAiImagePrompt: { type: Type.STRING },
        },
      },
    },
    missingParts: {
      type: Type.OBJECT,
      required: ['disclaimer', 'overallContinuitySummary', 'issues'],
      properties: {
        disclaimer: { type: Type.STRING },
        overallContinuitySummary: { type: Type.STRING },
        issues: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: [
              'timestamp',
              'issueType',
              'severity',
              'problemDescription',
              'suggestedCorrection',
              'suggestedReplacementScene',
              'aiVisualPrompt',
            ],
            properties: {
              timestamp: { type: Type.STRING },
              issueType: { type: Type.STRING },
              severity: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
              problemDescription: { type: Type.STRING },
              suggestedCorrection: { type: Type.STRING },
              suggestedReplacementScene: { type: Type.STRING },
              aiVisualPrompt: { type: Type.STRING },
            },
          },
        },
      },
    },
    improvements: {
      type: Type.OBJECT,
      required: [
        'openingHook',
        'betterEnding',
        'viewerRetentionTips',
        'captionImprovements',
        'editingSuggestions',
        'soundEffects',
        'sceneTransitions',
      ],
      properties: {
        openingHook: { type: Type.STRING },
        betterEnding: { type: Type.STRING },
        viewerRetentionTips: { type: Type.ARRAY, items: { type: Type.STRING } },
        captionImprovements: { type: Type.ARRAY, items: { type: Type.STRING } },
        editingSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
        soundEffects: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['timestamp', 'effect', 'purpose'],
            properties: {
              timestamp: { type: Type.STRING },
              effect: { type: Type.STRING },
              purpose: { type: Type.STRING },
            },
          },
        },
        sceneTransitions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['atTimestamp', 'transition', 'reason'],
            properties: {
              atTimestamp: { type: Type.STRING },
              transition: { type: Type.STRING },
              reason: { type: Type.STRING },
            },
          },
        },
      },
    },
  },
};

function buildAnalysisPrompt(language: SeoOutputLanguage, contextNote?: string): string {
  const languageDirective =
    language === 'Hindi'
      ? 'Write all SEO titles, recommended title, description, pinned comment, thumbnail headlines/subheadlines, and editing suggestions in natural, engaging Hindi (Devanagari script). Keep hashtags mixed Hindi/English for YouTube discovery.'
      : language === 'Urdu'
        ? 'Write all SEO titles, recommended title, description, pinned comment, thumbnail headlines/subheadlines, and editing suggestions in natural, engaging Urdu (Nastaliq/Urdu script). Keep hashtags mixed Urdu/English for YouTube discovery.'
        : language === 'Hinglish'
          ? 'Write all SEO titles, recommended title, description, pinned comment, thumbnail headlines/subheadlines, and editing suggestions in punchy creator-style Hinglish (Hindi written in Roman script).'
          : 'Write all SEO titles, recommended title, description, pinned comment, thumbnail headlines/subheadlines, and editing suggestions in crisp, high-retention English.';

  return [
    'You are an expert YouTube Shorts strategist, multimodal video editor, and SEO architect.',
    'Analyze EVERY accessible second of the provided video honestly and accurately. Never invent events that are not actually visible or audible in the video.',
    contextNote ? `Context: ${contextNote}` : '',
    languageDirective,
    'Deliver a complete structured JSON analysis covering:',
    '1. videoAnalysis: category, topic, summary, beginning/middle/ending breakdown, full spoken dialogue transcript (or note if no speech), voice & audio tone, background music analysis, exact on-screen captions detected, key timestamps, and scene-by-scene breakdown.',
    '2. seo: exactly 5 compelling SEO titles (under 70 chars each), best recommendedTitle + why it wins, rich search-optimized description with natural keywords, 16-20 relevant hashtags (each starting with #), 15+ YouTube tags, 10+ focus keywords, clear targetAudience profile, an engaging suggestedPinnedComment, and actionable searchMetadataNotes.',
    '3. thumbnailConcepts: exactly 3 distinct vertical 9:16 thumbnail concepts with short punchy headlines (3-6 words), concise subheadlines, subtle kicker label, subject focus, background mood, 3 hex colors in colorPalette (e.g. ["#0f172a","#6366f1","#38bdf8"]), suggestedFrameTimestamp from the video, and a detailed externalAiImagePrompt for vertical 9:16 cinematic composition.',
    '4. missingParts: detect missing scenes, incomplete dialogue, sudden cuts, missing subtitles, audio interruptions, story continuity gaps, or missing intro/ending. Always include a clear disclaimer explicitly stating that AI only identifies editorial gaps and cannot recover missing original footage.',
    '5. improvements: strong 0-3s openingHook rewrite, betterEnding with loop/CTA idea, viewerRetentionTips, captionImprovements, editingSuggestions, timestamped soundEffects, and timestamped sceneTransitions.',
  ]
    .filter(Boolean)
    .join('\n\n');
}

function normalizeParsedResult(
  raw: Record<string, unknown>,
  meta: {
    sourceType: 'upload' | 'youtube';
    sourceLabel: string;
    outputLanguage: SeoOutputLanguage;
    modelUsed: string;
    youtubeUrl?: string;
    youtubeVideoId?: string;
    youtubeAuthor?: string;
    youtubeThumbnailUrl?: string;
    fileSizeBytes?: number;
    durationSeconds?: number;
  },
): VideoAnalysisResult {
  const va = (raw.videoAnalysis ?? {}) as VideoAnalysisResult['videoAnalysis'];
  const seo = (raw.seo ?? {}) as VideoAnalysisResult['seo'];
  const rawThumbs = Array.isArray(raw.thumbnailConcepts) ? raw.thumbnailConcepts : [];
  const mp = (raw.missingParts ?? {}) as VideoAnalysisResult['missingParts'];
  const imp = (raw.improvements ?? {}) as VideoAnalysisResult['improvements'];

  const sanitizedThumbs = rawThumbs.slice(0, 3).map((item, idx) => {
    const t = item as Partial<VideoAnalysisResult['thumbnailConcepts'][number]>;
    const palette = Array.isArray(t.colorPalette) && t.colorPalette.length >= 3
      ? ([t.colorPalette[0], t.colorPalette[1], t.colorPalette[2]] as [string, string, string])
      : (['#090d1f', '#6d28d9', '#2563eb'] as [string, string, string]);
    return {
      id: t.id || `thumb-${idx + 1}`,
      styleName: t.styleName || `Design ${idx + 1}`,
      headline: t.headline || seo.recommendedTitle || meta.sourceLabel,
      subheadline: t.subheadline || va.topic || '',
      badgeText: t.badgeText || va.category || 'Shorts',
      subjectFocus: t.subjectFocus || '',
      backgroundMood: t.backgroundMood || '',
      colorPalette: palette,
      suggestedFrameTimestamp: t.suggestedFrameTimestamp || '00:01',
      externalAiImagePrompt: t.externalAiImagePrompt || '',
    };
  });

  while (sanitizedThumbs.length < 3) {
    const n = sanitizedThumbs.length + 1;
    sanitizedThumbs.push({
      id: `thumb-${n}`,
      styleName: n === 2 ? 'Split Frame Contrast' : 'Cinematic Bold Title',
      headline: seo.titles?.[n - 1] || seo.recommendedTitle || meta.sourceLabel,
      subheadline: va.topic || 'YouTube Shorts',
      badgeText: va.category || 'Shorts',
      subjectFocus: va.topic || 'Main subject close-up',
      backgroundMood: 'High-contrast dark studio lighting with subtle blue-violet rim light',
      colorPalette: n === 2 ? ['#070b14', '#2563eb', '#7c3aed'] : ['#090714', '#9333ea', '#3b82f6'],
      suggestedFrameTimestamp: va.importantMoments?.[n - 1]?.timestamp || '00:02',
      externalAiImagePrompt: `Vertical 9:16 cinematic YouTube Shorts thumbnail focused on ${va.topic || meta.sourceLabel}, dramatic rim lighting, bold readable headline typography, shallow depth of field.`,
    });
  }

  return {
    id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    sourceType: meta.sourceType,
    sourceLabel: meta.sourceLabel,
    youtubeUrl: meta.youtubeUrl,
    youtubeVideoId: meta.youtubeVideoId,
    youtubeAuthor: meta.youtubeAuthor,
    youtubeThumbnailUrl: meta.youtubeThumbnailUrl,
    fileSizeBytes: meta.fileSizeBytes,
    durationSeconds: meta.durationSeconds,
    outputLanguage: meta.outputLanguage,
    modelUsed: meta.modelUsed,
    zeroCostVerified: true,
    videoAnalysis: {
      category: va.category || 'General',
      topic: va.topic || meta.sourceLabel,
      summary: va.summary || '',
      beginning: va.beginning || '',
      middle: va.middle || '',
      ending: va.ending || '',
      spokenDialogueTranscript: va.spokenDialogueTranscript || '',
      voiceAndAudioStyle: va.voiceAndAudioStyle || '',
      backgroundMusic: va.backgroundMusic || '',
      onScreenCaptionsDetected: Array.isArray(va.onScreenCaptionsDetected) ? va.onScreenCaptionsDetected : [],
      importantMoments: Array.isArray(va.importantMoments) ? va.importantMoments : [],
      scenes: Array.isArray(va.scenes) ? va.scenes : [],
    },
    seo: {
      titles: Array.isArray(seo.titles) ? seo.titles.slice(0, 5) : [],
      recommendedTitle: seo.recommendedTitle || seo.titles?.[0] || '',
      recommendedTitleReason: seo.recommendedTitleReason || '',
      description: seo.description || '',
      hashtags: Array.isArray(seo.hashtags) ? seo.hashtags : [],
      tags: Array.isArray(seo.tags) ? seo.tags : [],
      keywords: Array.isArray(seo.keywords) ? seo.keywords : [],
      targetAudience: seo.targetAudience || '',
      suggestedPinnedComment: seo.suggestedPinnedComment || '',
      searchMetadataNotes: seo.searchMetadataNotes || '',
    },
    thumbnailConcepts: sanitizedThumbs,
    missingParts: {
      disclaimer:
        mp.disclaimer ||
        'Note: This analysis identifies editorial gaps and continuity issues based solely on the accessible footage. Original missing footage cannot be recovered.',
      overallContinuitySummary: mp.overallContinuitySummary || '',
      issues: Array.isArray(mp.issues) ? mp.issues : [],
    },
    improvements: {
      openingHook: imp.openingHook || '',
      betterEnding: imp.betterEnding || '',
      viewerRetentionTips: Array.isArray(imp.viewerRetentionTips) ? imp.viewerRetentionTips : [],
      captionImprovements: Array.isArray(imp.captionImprovements) ? imp.captionImprovements : [],
      editingSuggestions: Array.isArray(imp.editingSuggestions) ? imp.editingSuggestions : [],
      soundEffects: Array.isArray(imp.soundEffects) ? imp.soundEffects : [],
      sceneTransitions: Array.isArray(imp.sceneTransitions) ? imp.sceneTransitions : [],
    },
  };
}

function parseModelJson(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(unfenced) as Record<string, unknown>;
}

async function runWithFreeTierModels(
  ai: GoogleGenAI,
  parts: Array<Record<string, unknown>>,
): Promise<{ text: string; modelUsed: FreeTierModel }> {
  let lastError: ReturnType<typeof classifyGeminiError> | null = null;

  for (const model of FREE_TIER_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: { parts: parts as never },
        config: {
          responseMimeType: 'application/json',
          responseSchema: ANALYSIS_RESPONSE_SCHEMA,
        },
      });

      const text = response.text?.trim();
      if (!text) {
        throw new Error(`Model ${model} returned an empty analysis response.`);
      }
      return { text, modelUsed: model };
    } catch (err) {
      const info = classifyGeminiError(err, model);
      lastError = info;
      if (!info.retryableNextModel) {
        throw new FreeTierApiError(
          info.message,
          info.status,
          info.code,
          false,
          info.apiError,
          model,
        );
      }
    }
  }

  throw new FreeTierApiError(
    lastError?.message || 'All free-tier Gemini models are currently unavailable or rate-limited.',
    lastError?.status || 503,
    lastError?.code || 'MODEL_UNAVAILABLE',
    false,
    lastError?.apiError,
    lastError?.modelAttempted,
  );
}

async function uploadAndWaitForActiveFile(
  ai: GoogleGenAI,
  filePath: string,
  mimeType: string,
): Promise<{ uri: string; mimeType: string; name: string }> {
  const uploaded = await ai.files.upload({
    file: filePath,
    config: { mimeType },
  });

  if (!uploaded.name) {
    throw new Error('Gemini Files API did not return a file resource name.');
  }

  let current = uploaded;
  const maxAttempts = 40;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (current.state === 'ACTIVE') {
      if (!current.uri) {
        throw new Error('Uploaded Gemini file became active without a URI.');
      }
      return {
        uri: current.uri,
        mimeType: current.mimeType || mimeType,
        name: current.name || uploaded.name,
      };
    }
    if (current.state === 'FAILED') {
      const failReason =
        current.error?.message ||
        'Gemini Files API could not decode this video format. Try standard MP4 (H.264/AAC).';
      throw new Error(failReason);
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
    current = await ai.files.get({ name: uploaded.name });
  }

  throw new Error('Video processing timed out on Gemini Free Tier. Please try a shorter clip.');
}

export async function analyzeUploadedVideo(params: {
  filePath: string;
  originalName: string;
  mimeType: string;
  fileSizeBytes: number;
  durationSeconds?: number;
  outputLanguage: SeoOutputLanguage;
  onProgress?: (stage: string, percent: number) => void;
}): Promise<VideoAnalysisResult> {
  const ai = getFreeTierClient();
  const prompt = buildAnalysisPrompt(
    params.outputLanguage,
    `Uploaded local video file: ${params.originalName}`,
  );

  let uploadedFileName: string | null = null;
  let optimizedCleanupPath: string | null = null;
  let videoPart: Record<string, unknown>;

  try {
    params.onProgress?.('Optimizing video for fast Gemini Free Tier analysis...', 58);
    const prepared = await prepareVideoForFreeTier({
      inputPath: params.filePath,
      mimeType: params.mimeType,
      fileSizeBytes: params.fileSizeBytes,
      allowedBaseDir: path.dirname(params.filePath),
    });
    optimizedCleanupPath = prepared.cleanupPath;

    // Fast path: <= 8 MB (including optimized 14–40 MB phone clips) goes directly via inlineData,
    // avoiding slow Files API upload/polling stalls while preserving audio and visual scenes.
    if (prepared.sizeBytes <= 8 * 1024 * 1024) {
      params.onProgress?.('Sending video to Gemini Free Tier multimodal model...', 70);
      const buffer = await fs.readFile(prepared.filePath);
      videoPart = {
        inlineData: {
          mimeType: prepared.mimeType,
          data: buffer.toString('base64'),
        },
      };
    } else {
      params.onProgress?.('Uploading video via Gemini Files API...', 68);
      try {
        const activeFile = await uploadAndWaitForActiveFile(
          ai,
          prepared.filePath,
          prepared.mimeType,
        );
        uploadedFileName = activeFile.name;
        videoPart = {
          fileData: {
            fileUri: activeFile.uri,
            mimeType: activeFile.mimeType,
          },
        };
      } catch (uploadErr) {
        if (prepared.sizeBytes <= 14 * 1024 * 1024) {
          const buffer = await fs.readFile(prepared.filePath);
          videoPart = {
            inlineData: {
              mimeType: prepared.mimeType,
              data: buffer.toString('base64'),
            },
          };
        } else {
          const info = classifyGeminiError(uploadErr, 'files.upload');
          throw new FreeTierApiError(
            info.message,
            info.status,
            info.code,
            false,
            info.apiError,
            'files.upload',
          );
        }
      }
    }

    params.onProgress?.('Analyzing scenes, dialogue, audio, SEO, and missing parts...', 82);
    const { text, modelUsed } = await runWithFreeTierModels(ai, [
      videoPart,
      { text: prompt },
    ]);

    params.onProgress?.('Validating structured JSON SEO output...', 94);
    let parsed: Record<string, unknown>;
    try {
      parsed = parseModelJson(text);
    } catch (parseErr) {
      const detail = parseErr instanceof Error ? parseErr.message : 'Invalid JSON syntax';
      throw new FreeTierApiError(
        'Received an unexpected response format from Gemini Free Tier. Please retry the analysis.',
        502,
        'ANALYSIS_FAILED',
        false,
        `JSON parse failed (${modelUsed}): ${detail}`,
        modelUsed,
      );
    }

    return normalizeParsedResult(parsed, {
      sourceType: 'upload',
      sourceLabel: params.originalName,
      outputLanguage: params.outputLanguage,
      modelUsed,
      fileSizeBytes: params.fileSizeBytes,
      durationSeconds: params.durationSeconds,
    });
  } finally {
    if (optimizedCleanupPath) {
      await fs.unlink(optimizedCleanupPath).catch(() => {});
    }
    if (uploadedFileName) {
      await ai.files.delete({ name: uploadedFileName }).catch(() => {
        // Best-effort cleanup of temporary Gemini File resource
      });
    }
  }
}

export async function analyzePublicYoutubeVideo(params: {
  canonicalUrl: string;
  videoId: string;
  title?: string;
  authorName?: string;
  thumbnailUrl?: string;
  outputLanguage: SeoOutputLanguage;
}): Promise<VideoAnalysisResult> {
  const ai = getFreeTierClient();
  const prompt = buildAnalysisPrompt(
    params.outputLanguage,
    params.title
      ? `Public YouTube video titled "${params.title}"${params.authorName ? ` by ${params.authorName}` : ''}.`
      : 'Public YouTube video provided via URL.',
  );

  try {
    const { text, modelUsed } = await runWithFreeTierModels(ai, [
      {
        fileData: {
          fileUri: params.canonicalUrl,
          mimeType: 'video/mp4',
        },
      },
      { text: prompt },
    ]);

    let parsed: Record<string, unknown>;
    try {
      parsed = parseModelJson(text);
    } catch (parseErr) {
      const detail = parseErr instanceof Error ? parseErr.message : 'Invalid JSON syntax';
      throw new FreeTierApiError(
        'Direct YouTube video analysis returned unreadable data. Please upload the video file directly for accurate scene analysis.',
        422,
        'YOUTUBE_DIRECT_UNAVAILABLE',
        true,
        `JSON parse failed (${modelUsed}): ${detail}`,
        modelUsed,
      );
    }

    return normalizeParsedResult(parsed, {
      sourceType: 'youtube',
      sourceLabel: params.title || `YouTube Short (${params.videoId})`,
      outputLanguage: params.outputLanguage,
      modelUsed,
      youtubeUrl: params.canonicalUrl,
      youtubeVideoId: params.videoId,
      youtubeAuthor: params.authorName,
      youtubeThumbnailUrl: params.thumbnailUrl,
    });
  } catch (err) {
    if (err instanceof FreeTierApiError) {
      if (
        err.code === 'MISSING_KEY' ||
        err.code === 'INVALID_KEY' ||
        err.code === 'QUOTA_EXCEEDED'
      ) {
        throw err;
      }
      throw new FreeTierApiError(
        'Direct YouTube video analysis is unavailable for this link on the current Free Tier model or because of YouTube access restrictions. Please upload the MP4/MOV video file directly instead—we never generate fake analysis.',
        422,
        'YOUTUBE_DIRECT_UNAVAILABLE',
        true,
        err.apiError || err.message,
        err.modelAttempted,
      );
    }

    const rawDetail = sanitizeErrorText(err instanceof Error ? err.message : String(err));
    throw new FreeTierApiError(
      'Direct YouTube video analysis is unavailable for this link. Please upload the video file directly instead so we can analyze every scene accurately.',
      422,
      'YOUTUBE_DIRECT_UNAVAILABLE',
      true,
      rawDetail,
    );
  }
}
