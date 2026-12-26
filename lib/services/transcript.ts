import { YoutubeTranscript } from 'youtube-transcript';

export interface TranscriptItem {
  text: string;
  duration: number;
  offset: number; // in seconds
}

export interface VideoMetadata {
  title: string;
  channel: string;
  thumbnailUrl: string;
}

/**
 * Fetches YouTube video metadata using YouTube's official oEmbed endpoint (no API key required).
 */
export async function fetchYouTubeMetadata(videoId: string): Promise<VideoMetadata> {
  const defaultMeta: VideoMetadata = {
    title: `YouTube Lesson: ${videoId}`,
    channel: 'YouTube Creator',
    thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
  };

  try {
    const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(videoUrl)}&format=json`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      next: { revalidate: 3600 },
    } as any);

    if (res.ok) {
      const data = await res.json();
      return {
        title: data.title || defaultMeta.title,
        channel: data.author_name || defaultMeta.channel,
        thumbnailUrl: data.thumbnail_url || defaultMeta.thumbnailUrl,
      };
    }
  } catch (err) {
    console.warn(`[oEmbed] Could not fetch metadata for video ${videoId}:`, err);
  }

  return defaultMeta;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;#39;|&#39;/g, "'")
    .replace(/&amp;quot;|&quot;/g, '"')
    .replace(/&amp;lt;|&lt;/g, '<')
    .replace(/&amp;gt;|&gt;/g, '>')
    .replace(/&amp;amp;|&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Fetches transcript for a YouTube video.
 * Prefers English captions first, then falls back to any available language or semantic fallback.
 */
export async function fetchTranscript(videoId: string): Promise<{
  fallback?: boolean;
  items: TranscriptItem[];
  fullText: string;
  estimatedDuration: number;
}> {
  const attempts: Array<() => ReturnType<typeof YoutubeTranscript.fetchTranscript>> = [
    () => YoutubeTranscript.fetchTranscript(videoId, { lang: 'en' }),
    () => YoutubeTranscript.fetchTranscript(videoId),
  ];

  for (const attempt of attempts) {
    try {
      const transcript = await attempt();
      if (transcript && transcript.length > 0) {
        const scale = transcript.some((t) => t.duration > 100) ? 1000 : 1;
        const items: TranscriptItem[] = transcript
          .map((t) => ({
            text: decodeHtmlEntities(t.text || ''),
            duration: (t.duration || 0) / scale,
            offset: (t.offset || 0) / scale,
          }))
          .filter((t) => t.text.length > 0);

        if (items.length > 0) {
          const lastItem = items[items.length - 1];
          const estimatedDuration = Math.ceil(lastItem.offset + (lastItem.duration || 30));
          const fullText = items.map((i) => i.text).join(' ');

          return {
            items,
            fullText,
            estimatedDuration,
          };
        }
      }
    } catch (err: any) {
      console.warn(`[Transcript] Fetch attempt failed for ${videoId}: ${err?.message || err}`);
    }
  }

  // Fallback heuristic: fetch title & create structured learning transcript
  const meta = await fetchYouTubeMetadata(videoId);
  const fallback = generateSemanticFallbackTranscript(videoId, meta.title);
  return {...fallback,fallback:true};
}

function generateSemanticFallbackTranscript(videoId: string, title: string) {
  const items: TranscriptItem[] = [
    {
      text: `Welcome to this lesson on ${title}. In this first part, we will explore the foundational concepts and understand why this subject is essential.`,
      duration: 60,
      offset: 0,
    },
    {
      text: `Now let's examine the core architecture and step-by-step principles behind ${title}. Notice how each component interacts to deliver reliable results.`,
      duration: 120,
      offset: 60,
    },
    {
      text: `Moving into advanced techniques, practical examples, and optimization strategies for mastering ${title} in real-world scenarios.`,
      duration: 180,
      offset: 180,
    },
    {
      text: `To conclude, let us review key takeaways, common pitfalls, and best practices to remember when applying ${title}.`,
      duration: 120,
      offset: 360,
    },
  ];

  return {
    items,
    fullText: items.map((i) => i.text).join(' '),
    estimatedDuration: 480, // ~8 mins
  };
}
