import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Extracts standard 11-character YouTube video ID from various URL patterns:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 * - https://www.youtube.com/shorts/VIDEO_ID
 * - Plain VIDEO_ID (11 chars)
 */
export function extractYouTubeId(urlOrId: string): string | null {
  if (!urlOrId) return null;
  const trimmed = urlOrId.trim();

  // If already an 11-char alphanumeric ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try{
    const url=new URL(/^https?:\/\//i.test(trimmed)?trimmed:'https://'+trimmed)
    const host=url.hostname.replace(/^(www\.|m\.|music\.)/,'')
    const [,kind,id]=url.pathname.split('/')
    if(host==='studio.youtube.com'&&kind==='video'&&/^[a-zA-Z0-9_-]{11}$/.test(id||''))return id;
    const candidate=host==='youtu.be'?kind:host!=='youtube.com'?null:kind==='watch'?url.searchParams.get('v'):['shorts','embed','live','v'].includes(kind)?id:null
    return candidate&&/^[a-zA-Z0-9_-]{11}$/.test(candidate)?candidate:null
  }catch{return null}

}

export function parseTimeToken(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? Math.max(0, Math.round(raw)) : null;
  const txt = String(raw).trim().toLowerCase();
  if (!txt) return null;
  if (/^\d+$/.test(txt)) return Number(txt);
  if (txt.includes(':')) {
    const parts = txt.split(':').map((p) => Number(p));
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
    if (parts.length === 2) return Math.round(parts[0] * 60 + parts[1]);
    if (parts.length === 3) return Math.round(parts[0] * 3600 + parts[1] * 60 + parts[2]);
    return null;
  }
  const m = txt.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  if (!m || (!m[1] && !m[2] && !m[3])) return null;
  return Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
}

export function extractYouTubeTrimParams(urlOrId: string): {
  videoId: string | null;
  startSeconds: number | null;
  endSeconds: number | null;
  sourceType: 'youtube' | 'direct' | 'demo';
} {
  const trimmed = (urlOrId || '').trim();
  if (!trimmed || /^(demo|saturn|saturn-demo)$/i.test(trimmed)) {
    return { videoId: 'saturn-demo', startSeconds: 0, endSeconds: null, sourceType: 'demo' };
  }
  const videoId = extractYouTubeId(trimmed);
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : 'https://' + trimmed);
    const startSeconds =
      parseTimeToken(url.searchParams.get('start')) ?? parseTimeToken(url.searchParams.get('t'));
    const endSeconds = parseTimeToken(url.searchParams.get('end'));
    if (videoId) {
      return { videoId, startSeconds, endSeconds, sourceType: 'youtube' };
    }
    if (/\.(mp4|webm|ogg|mov)$/i.test(url.pathname)) {
      let fragStart = startSeconds;
      let fragEnd = endSeconds;
      const fragMatch = url.hash.match(/t=(\d+)(?:,(\d+))?/);
      if (fragMatch) {
        fragStart = fragStart ?? Number(fragMatch[1]);
        fragEnd = fragEnd ?? (fragMatch[2] ? Number(fragMatch[2]) : null);
      }
      return { videoId: null, startSeconds: fragStart, endSeconds: fragEnd, sourceType: 'direct' };
    }
  } catch {
    // ignore malformed URL
  }
  return {
    videoId,
    startSeconds: null,
    endSeconds: null,
    sourceType: videoId ? 'youtube' : 'demo',
  };
}

export function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '0:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function getYouTubeThumbnail(videoId: string): string {
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
}

export function getYouTubeMaxResThumbnail(videoId: string): string {
  return `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
}
