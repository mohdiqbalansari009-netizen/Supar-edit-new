export type UiLanguage = 'en' | 'hi';

export type SeoOutputLanguage = 'English' | 'Hindi' | 'Urdu' | 'Hinglish';

export type DashboardTab =
  | 'upload'
  | 'youtube'
  | 'watermark'
  | 'analysis'
  | 'seo'
  | 'thumbnails'
  | 'missing'
  | 'editing'
  | 'report';

export type WatermarkPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

export interface SceneBreakdown {
  timestamp: string;
  visual: string;
  dialogue: string;
  audioAndMusic: string;
  onScreenCaption: string;
  importance: 'High' | 'Medium' | 'Low';
}

export interface MissingPartItem {
  timestamp: string;
  issueType: string;
  severity: 'High' | 'Medium' | 'Low';
  problemDescription: string;
  suggestedCorrection: string;
  suggestedReplacementScene: string;
  aiVisualPrompt: string;
}

export interface ThumbnailConcept {
  id: string;
  styleName: string;
  headline: string;
  subheadline: string;
  badgeText: string;
  subjectFocus: string;
  backgroundMood: string;
  colorPalette: [string, string, string];
  suggestedFrameTimestamp: string;
  externalAiImagePrompt: string;
}

export interface SoundEffectSuggestion {
  timestamp: string;
  effect: string;
  purpose: string;
}

export interface SceneTransitionSuggestion {
  atTimestamp: string;
  transition: string;
  reason: string;
}

export interface VideoAnalysisResult {
  id: string;
  createdAt: string;
  sourceType: 'upload' | 'youtube';
  sourceLabel: string;
  youtubeUrl?: string;
  youtubeVideoId?: string;
  youtubeAuthor?: string;
  youtubeThumbnailUrl?: string;
  fileSizeBytes?: number;
  durationSeconds?: number;
  outputLanguage: SeoOutputLanguage;
  modelUsed: string;
  zeroCostVerified: boolean;

  videoAnalysis: {
    category: string;
    topic: string;
    summary: string;
    beginning: string;
    middle: string;
    ending: string;
    spokenDialogueTranscript: string;
    voiceAndAudioStyle: string;
    backgroundMusic: string;
    onScreenCaptionsDetected: string[];
    importantMoments: Array<{ timestamp: string; moment: string }>;
    scenes: SceneBreakdown[];
  };

  seo: {
    titles: string[];
    recommendedTitle: string;
    recommendedTitleReason: string;
    description: string;
    hashtags: string[];
    tags: string[];
    keywords: string[];
    targetAudience: string;
    suggestedPinnedComment: string;
    searchMetadataNotes: string;
  };

  thumbnailConcepts: ThumbnailConcept[];

  missingParts: {
    disclaimer: string;
    overallContinuitySummary: string;
    issues: MissingPartItem[];
  };

  improvements: {
    openingHook: string;
    betterEnding: string;
    viewerRetentionTips: string[];
    captionImprovements: string[];
    editingSuggestions: string[];
    soundEffects: SoundEffectSuggestion[];
    sceneTransitions: SceneTransitionSuggestion[];
  };
}

export interface YoutubeInspectResponse {
  valid: boolean;
  videoId: string;
  canonicalUrl: string;
  isShortUrl: boolean;
  title?: string;
  authorName?: string;
  authorUrl?: string;
  thumbnailUrl?: string;
  providerName?: string;
  metadataAvailable: boolean;
  message?: string;
}

export interface FreeTierStatus {
  ok: boolean;
  zeroCostMode: true;
  apiKeyConfigured: boolean;
  activeModel: string | null;
  checkedModels: Array<{
    model: string;
    available: boolean;
    errorCode?: string;
    message?: string;
    apiError?: string;
  }>;
  errorCode?: 'MISSING_KEY' | 'INVALID_KEY' | 'QUOTA_EXCEEDED' | 'MODEL_UNAVAILABLE' | 'UNKNOWN';
  message: string;
  apiError?: string;
}

export interface ApiErrorResponse {
  error: string;
  apiError?: string;
  modelAttempted?: string;
  code?:
    | 'MISSING_KEY'
    | 'INVALID_KEY'
    | 'QUOTA_EXCEEDED'
    | 'YOUTUBE_DIRECT_UNAVAILABLE'
    | 'PROXY_HTML_RESPONSE'
    | 'FILE_TOO_LARGE'
    | 'INVALID_FILE_TYPE'
    | 'INVALID_YOUTUBE_URL'
    | 'MODEL_UNAVAILABLE'
    | 'ANALYSIS_FAILED';
  suggestUpload?: boolean;
  retryAfterSeconds?: number;
}
