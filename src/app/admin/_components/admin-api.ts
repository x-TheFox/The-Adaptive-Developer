export interface AdminApiResult<T = unknown> {
  ok: boolean;
  status: number;
  data?: T;
  raw?: Record<string, unknown>;
  error?: string;
}

/**
 * Fetch wrapper for Admin Studio API calls.
 * Automatically redirects to /admin/login on HTTP 401 unless already on login.
 */
export async function adminFetch<T = unknown>(
  url: string,
  init?: RequestInit
): Promise<AdminApiResult<T>> {
  try {
    const response = await fetch(url, init);

    if (response.status === 401) {
      if (typeof window !== 'undefined' && window.location.pathname !== '/admin/login') {
        window.location.assign('/admin/login');
      }
      let message = 'Unauthorized. Redirecting to login…';
      try {
        const errBody = (await response.json()) as { error?: string };
        if (errBody?.error) message = errBody.error;
      } catch {
        // Ignore parse error on 401
      }
      return { ok: false, status: 401, error: message };
    }

    let payload: Record<string, unknown> = {};
    try {
      payload = (await response.json()) as Record<string, unknown>;
    } catch {
      return {
        ok: false,
        status: response.status,
        error: response.ok ? 'Invalid response format' : `Request failed (${response.status})`,
      };
    }

    const explicitFail = payload.success === false;
    if (!response.ok || explicitFail) {
      const errorMessage =
        typeof payload.error === 'string' && payload.error.length > 0
          ? payload.error
          : `Request failed (${response.status})`;
      return {
        ok: false,
        status: response.status,
        raw: payload,
        error: errorMessage,
      };
    }

    return {
      ok: true,
      status: response.status,
      data: (payload.data !== undefined ? payload.data : payload) as T,
      raw: payload,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : 'Network error. Please try again.',
    };
  }
}

export function toNullableString(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function isSafeImageSrc(value: string | null | undefined): value is string {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed !== value) return false;
  if (trimmed.startsWith('/')) return true;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return URL.canParse(trimmed);
  }
  return false;
}

export function slugifyInput(value: string, fallback = 'item'): string {
  const normalized = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
  return normalized || fallback;
}

export function formatAdminDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatAdminDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export interface SourceBadgeMeta {
  label: string;
  tone: 'mcp' | 'webhook' | 'manual' | 'cms' | 'notion' | 'local' | 'github' | 'neutral';
}

export function getSourceMeta(source: string | null | undefined): SourceBadgeMeta {
  const normalized = (source ?? '').toLowerCase().trim();
  switch (normalized) {
    case 'mcp':
      return { label: 'mcp', tone: 'mcp' };
    case 'notion-webhook':
      return { label: 'notion-webhook', tone: 'webhook' };
    case 'webhook':
      return { label: 'webhook', tone: 'webhook' };
    case 'manual':
      return { label: 'manual', tone: 'manual' };
    case 'cms':
      return { label: 'cms', tone: 'cms' };
    case 'notion':
      return { label: 'notion', tone: 'notion' };
    case 'local':
      return { label: 'local', tone: 'local' };
    case 'github':
      return { label: 'github', tone: 'github' };
    default:
      return { label: normalized || 'unknown', tone: 'neutral' };
  }
}
