export const ROUTES = {
  home: '/',
  landing: '/landing',
  welcome: '/welcome',
  dashboard: '/dashboard',
  notebook: '/notebook',
  roadmap: '/roadmap',
  lab: '/lab',
  flashcards: '/flashcards',
  revision: '/revision',
  exam: '/exam',
  knowledge: '/knowledge',
  focus: '/focus',
  profile: '/profile',
  resources: '/resources',
  leaderboard: '/leaderboard',
  community: '/community',
  auth: '/auth',
  login: '/login',
  signup: '/signup',
  admin: '/admin',
  adminLogin: '/admin/login',
  courseVertexGdna: '/course/vertex-gdna',
  flowDiagram: '/flow-diagram',
  roomJoin: '/room/join',
} as const;

export function notebookRoute(spaceId?: string, view?: 'review') {
  const params = new URLSearchParams();
  if (spaceId) params.set('id', spaceId);
  if (view) params.set('view', view);
  const qs = params.toString();
  return qs ? `${ROUTES.notebook}?${qs}` : ROUTES.notebook;
}

export function notebookVideoRoute(
  videoId: string,
  options?: { t?: number; tab?: string },
) {
  const params = new URLSearchParams({ video: videoId });
  if (typeof options?.t === 'number' && Number.isFinite(options.t) && options.t > 0) {
    params.set('t', String(Math.floor(options.t)));
  }
  if (options?.tab && options.tab !== 'segments') {
    params.set('tab', options.tab);
  }
  return `${ROUTES.notebook}?${params.toString()}`;
}

export function roomRoute(code: string, sub?: string) {
  const base = `/room/${encodeURIComponent(code)}`;
  return sub ? `${base}/${sub.replace(/^\/+/, '')}` : base;
}

/**
 * Validates internal callback URLs against open-redirect payloads
 * (protocol-relative `//`, scheme URLs, backslashes, control chars).
 */
export function safeCallbackUrl(raw: string | null | undefined, fallback: string = ROUTES.dashboard): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\') || trimmed.includes('\\')) return fallback;
  if (/[\x00-\x1f\x7f]/.test(trimmed)) return fallback;
  try {
    const parsed = new URL(trimmed, 'http://localhost');
    if (parsed.origin !== 'http://localhost') return fallback;
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return fallback;
  }
}

export function isSafeExternalUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
