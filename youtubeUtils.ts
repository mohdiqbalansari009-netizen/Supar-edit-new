import type { YoutubeInspectResponse } from '../src/types/analysis.js';

const ALLOWED_YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);

const VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

const ALLOWED_THUMB_PREFIXES = [
  'https://i.ytimg.com/',
  'https://img.youtube.com/',
  'https://i1.ytimg.com/',
  'https://i2.ytimg.com/',
  'https://i3.ytimg.com/',
  'https://i4.ytimg.com/',
];

export interface ParsedYoutubeUrl {
  videoId: string;
  canonicalUrl: string;
  shortsUrl: string;
  isShortUrl: boolean;
}

export function parseYoutubeUrl(rawInput: string): ParsedYoutubeUrl | null {
  if (typeof rawInput !== 'string') return null;
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 512) return null;

  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_YT_HOSTS.has(hostname)) {
    return null;
  }

  let videoId: string | null = null;
  let isShortUrl = false;

  if (hostname === 'youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
    videoId = seg;
  } else {
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments[0] === 'shorts' && segments[1]) {
      videoId = segments[1];
      isShortUrl = true;
    } else if (parsed.pathname === '/watch' || segments[0] === 'watch') {
      videoId = parsed.searchParams.get('v');
    } else if (segments[0] === 'embed' && segments[1]) {
      videoId = segments[1];
    }
  }

  if (!videoId || !VIDEO_ID_REGEX.test(videoId)) {
    return null;
  }

  return {
    videoId,
    canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
    shortsUrl: `https://www.youtube.com/shorts/${videoId}`,
    isShortUrl,
  };
}

function sanitizeThumbnailUrl(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  const ok = ALLOWED_THUMB_PREFIXES.some((prefix) => url.startsWith(prefix));
  return ok ? url : undefined;
}

/**
 * Fetches public video metadata strictly via YouTube's official oEmbed API.
 * Never scrapes YouTube HTML or bypasses access controls.
 */
export async function inspectYoutubePublicMetadata(rawUrl: string): Promise<YoutubeInspectResponse | null> {
  const parsed = parseYoutubeUrl(rawUrl);
  if (!parsed) return null;

  const oembedEndpoint = new URL('https://www.youtube.com/oembed');
  oembedEndpoint.searchParams.set('url', parsed.canonicalUrl);
  oembedEndpoint.searchParams.set('format', 'json');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(oembedEndpoint.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        valid: true,
        videoId: parsed.videoId,
        canonicalUrl: parsed.canonicalUrl,
        isShortUrl: parsed.isShortUrl,
        metadataAvailable: false,
        message:
          res.status === 401 || res.status === 403
            ? 'This YouTube video appears private, restricted, or embedding is disabled. Upload the video file directly for full analysis.'
            : res.status === 404
              ? 'This YouTube video was not found or is private. Verify the link or upload the video file directly.'
              : 'Public YouTube metadata is currently unavailable for this URL. You can upload the video directly instead.',
      };
    }

    const data = (await res.json()) as Record<string, unknown>;
    return {
      valid: true,
      videoId: parsed.videoId,
      canonicalUrl: parsed.canonicalUrl,
      isShortUrl: parsed.isShortUrl,
      title: typeof data.title === 'string' ? data.title : undefined,
      authorName: typeof data.author_name === 'string' ? data.author_name : undefined,
      authorUrl: typeof data.author_url === 'string' ? data.author_url : undefined,
      thumbnailUrl:
        sanitizeThumbnailUrl(data.thumbnail_url) ??
        `https://i.ytimg.com/vi/${parsed.videoId}/hqdefault.jpg`,
      providerName: typeof data.provider_name === 'string' ? data.provider_name : 'YouTube',
      metadataAvailable: true,
    };
  } catch {
    return {
      valid: true,
      videoId: parsed.videoId,
      canonicalUrl: parsed.canonicalUrl,
      isShortUrl: parsed.isShortUrl,
      metadataAvailable: false,
      message:
        'Could not reach YouTube oEmbed right now. You can still try public analysis or upload the video file directly.',
    };
  } finally {
    clearTimeout(timeout);
  }
}
