import type { ApiErrorResponse } from '../types/analysis';

export interface SafeJsonResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: ApiErrorResponse;
}

/**
 * Performs a same-origin API request with credentials included and STRICT
 * Content-Type verification before parsing JSON. Never treats an HTTP 200 HTML
 * interstitial (such as a preview proxy "Cookie check" page) as valid JSON.
 */
export async function safeFetchJson<T>(
  url: string,
  init: RequestInit = {},
): Promise<SafeJsonResult<T>> {
  const headers = new Headers(init.headers);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');

  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      credentials: 'include',
      headers,
    });
  } catch (networkErr) {
    const detail = networkErr instanceof Error ? networkErr.message : String(networkErr);
    return {
      ok: false,
      status: 0,
      error: {
        error: 'Network connection failed while reaching the Express backend.',
        apiError: detail,
        code: 'ANALYSIS_FAILED',
      },
    };
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const rawText = await res.text();
  const trimmed = rawText.trim();

  const looksLikeHtml =
    contentType.includes('text/html') ||
    trimmed.startsWith('<!') ||
    trimmed.startsWith('<html') ||
    trimmed.toLowerCase().includes('cookie check');

  if (looksLikeHtml || !contentType.includes('application/json')) {
    const cleanPreview = trimmed
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 180);

    const isCookieInterstitial =
      trimmed.toLowerCase().includes('cookie check') ||
      trimmed.toLowerCase().includes('set-cookie');

    return {
      ok: false,
      status: res.status,
      error: {
        error: isCookieInterstitial
          ? 'The AI Studio preview proxy intercepted this API request with an HTML Cookie Check page instead of reaching the Express JSON backend. Please refresh the page or open the preview URL directly in a browser tab with cookies enabled, then try again.'
          : `Expected JSON from the Express backend (${url}) but received ${contentType || 'non-JSON'} (HTTP ${res.status}).`,
        apiError: `HTTP ${res.status} · Content-Type: ${contentType || 'unknown'} · Body: "${cleanPreview || 'empty'}"`,
        code: 'PROXY_HTML_RESPONSE',
      },
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (parseErr) {
    return {
      ok: false,
      status: res.status,
      error: {
        error: `Backend returned malformed JSON (HTTP ${res.status}).`,
        apiError: parseErr instanceof Error ? parseErr.message : 'JSON.parse failed',
        code: 'ANALYSIS_FAILED',
      },
    };
  }

  if (!res.ok) {
    const errObj =
      typeof parsed === 'object' && parsed !== null && 'error' in parsed
        ? (parsed as ApiErrorResponse)
        : {
            error: `Backend returned HTTP ${res.status}.`,
            apiError: trimmed.slice(0, 240),
            code: 'ANALYSIS_FAILED' as const,
          };
    return { ok: false, status: res.status, error: errObj };
  }

  return { ok: true, status: res.status, data: parsed as T };
}
