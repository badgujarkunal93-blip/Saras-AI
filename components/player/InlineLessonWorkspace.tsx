'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  SegmentedPlayer,
  SegmentItem,
  type TrimRangeInfo,
} from '@/components/player/SegmentedPlayer';
import { InteractiveLessonDemo } from '@/components/demo/InteractiveLessonDemo';
import {
  PrismVideoTrimmerDeck,
  type TrimmedClipApplied,
} from '@/components/player/PrismVideoTrimmerDeck';
import {
  PrismFocusTimer,
  PrismConceptTree,
  PrismLectureCompanion,
  PrismVivaPractice,
} from '@/components/player/PrismCompanionTools';
import {
  Sparkles,
  Layers,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  RotateCw,
  Plus,
  Trash2,
  Loader2,
  HelpCircle,
  Lock,
  Hammer,
  ArrowRight,
  FileText,
  Folder,
  FolderOpen,
  FileVideo,
  ChevronRight,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Scissors,
  GitBranch,
  MessageSquarePlus,
  Mic,
  Download,
} from 'lucide-react';
import { ProjectRoadmapView } from '@/components/projects/ProjectRoadmapView';
import { LessonChoice } from '@/components/notebook/LessonChoice';
import { SmartNotesView } from '@/components/notes/SmartNotesView';
import { getVertexGdnaVideo, getAllVertexGdnaVideos } from '@/lib/data/vertexGdnaCourse';
import { CURATED_LESSONS } from '@/lib/data/curatedLessons';
import { formatTime } from '@/lib/utils';

export interface VideoDetail {
  id: string;
  youtube_video_id: string;
  title: string;
  channel: string;
  duration_seconds: number;
  thumbnail_url?: string;
  status: string;
  error_reason?: string | null;
  segments: SegmentItem[];
  flashcards: {
    id: string;
    front: string;
    back: string;
    mastered: boolean;
  }[];
  userProgress?: {
    current_segment_index: number;
    completed_segment_ids: string;
  };
}

interface VideoListEntry {
  id: string;
  youtube_video_id: string;
  title: string;
  channel: string;
}

interface SavedTrimClip {
  clipKey: string;
  videoId: string;
  youtubeVideoId: string;
  title: string;
  channel: string;
  trimStart: number;
  trimEnd: number;
  domain: string;
  keywords: string[];
  tokensUsed: number;
  segments: SegmentItem[];
  flashcards: { front: string; back: string }[];
}

export type LessonTab =
  | 'segments'
  | 'tree'
  | 'companion'
  | 'viva'
  | 'notes'
  | 'flashcards'
  | 'quiz_bank'
  | 'projects';

const ALL_COURSE_VIDEOS = getAllVertexGdnaVideos();
const TRIM_STORAGE_KEY = 'saras.prism.trimmedClips.v1';

export function InlineLessonWorkspace({
  initialVideoId,
  initialTab = 'segments',
  initialSeekSeconds,
  onClose,
  onVideoChange,
  backHref = '/notebook',
}: {
  initialVideoId: string;
  initialTab?: LessonTab;
  initialSeekSeconds?: number;
  onClose?: () => void;
  onVideoChange?: (videoId: string) => void;
  backHref?: string;
}) {
  const [videoId, setVideoId] = useState(initialVideoId);
  const [video, setVideo] = useState<VideoDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [ingestingId, setIngestingId] = useState('');
  const [activeTab, setActiveTab] = useState<LessonTab>(initialTab);
  const [newCardFront, setNewCardFront] = useState('');
  const [newCardBack, setNewCardBack] = useState('');
  const [isAddingCard, setIsAddingCard] = useState(false);
  const [isRegeneratingCards, setIsRegeneratingCards] = useState(false);
  const [revealedQuizIds, setRevealedQuizIds] = useState<Set<string>>(new Set());

  // Live Player & PRISM Companion Telemetry
  const [playerSeconds, setPlayerSeconds] = useState(0);
  const [activeTrimRange, setActiveTrimRange] = useState<TrimRangeInfo | null>(null);
  const [companionCount, setCompanionCount] = useState(0);
  const [savedTrims, setSavedTrims] = useState<SavedTrimClip[]>([]);
  const skipNextLoadRef = useRef<string | null>(null);

  // File Navigation Explorer State
  const [explorerOpen, setExplorerOpen] = useState(true);
  const [explorerQuery, setExplorerQuery] = useState('');
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({
    trims: true,
    files: true,
    vertex: true,
    curated: true,
    library: false,
  });
  const [libraryVideos, setLibraryVideos] = useState<VideoListEntry[]>([]);

  const allCourseVideos = ALL_COURSE_VIDEOS;
  const currentChapterIdx = allCourseVideos.findIndex(
    (v) => v.id === videoId || v.youtube_video_id === videoId,
  );
  const isVertexCourseVideo = currentChapterIdx !== -1;
  const prevChapterVideo =
    isVertexCourseVideo && currentChapterIdx > 0 ? allCourseVideos[currentChapterIdx - 1] : null;
  const nextChapterVideo =
    isVertexCourseVideo && currentChapterIdx < allCourseVideos.length - 1
      ? allCourseVideos[currentChapterIdx + 1]
      : null;
  const isVertexGdna =
    (isVertexCourseVideo ||
      (video ? Boolean(getVertexGdnaVideo(video.youtube_video_id || video.id)) : false)) &&
    !activeTrimRange;

  useEffect(() => {
    if (skipNextLoadRef.current === initialVideoId) {
      return;
    }
    setVideoId(initialVideoId);
    setActiveTrimRange(null);
  }, [initialVideoId]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(TRIM_STORAGE_KEY);
      if (raw) setSavedTrims(JSON.parse(raw));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    fetch('/api/videos')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.videos) {
          setLibraryVideos(
            d.videos.filter(
              (v: VideoListEntry) =>
                !ALL_COURSE_VIDEOS.some((cv) => cv.youtube_video_id === v.youtube_video_id),
            ),
          );
        }
      })
      .catch(() => {});
  }, [videoId]);

  const loadVideo = useCallback(async (targetId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/videos/${encodeURIComponent(targetId)}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.video) {
          setVideo(data.video);
          setLoading(false);
          return;
        }
      }
    } catch (e) {
      console.warn('Network fetch video error:', e);
    }

    const fallbackCourseVideo = getVertexGdnaVideo(targetId);
    if (fallbackCourseVideo) {
      setVideo({
        id: fallbackCourseVideo.id,
        youtube_video_id: fallbackCourseVideo.youtube_video_id,
        title: fallbackCourseVideo.title,
        channel: fallbackCourseVideo.channel,
        duration_seconds: fallbackCourseVideo.duration_seconds,
        thumbnail_url: fallbackCourseVideo.thumbnail_url,
        status: 'ready',
        segments: fallbackCourseVideo.segments,
        flashcards: [],
        userProgress: {
          current_segment_index: 0,
          completed_segment_ids: '[]',
        },
      });
    } else {
      setVideo(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!videoId || videoId === 'saturn-demo') return;
    if (skipNextLoadRef.current === videoId) {
      skipNextLoadRef.current = null;
      return;
    }
    loadVideo(videoId);
  }, [videoId, loadVideo]);

  function seekPlayer(seconds: number) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('seek-video-player', { detail: { seconds } }));
    }
  }

  function selectVideoInPlace(nextId: string, nextTab?: LessonTab) {
    setActiveTrimRange(null);
    setPlayerSeconds(0);
    setVideoId(nextId);
    if (nextTab) setActiveTab(nextTab);
    onVideoChange?.(nextId);
  }

  function handleApplyTrim({ parsed }: TrimmedClipApplied) {
    const trimmedSegments: SegmentItem[] = parsed.segments.map((seg, idx) => ({
      id: `trim-seg-${parsed.video_id}-${idx}`,
      order_index: seg.order_index,
      title: seg.title,
      summary: seg.summary,
      start_seconds: seg.start_seconds,
      end_seconds: seg.end_seconds,
      quiz_questions: seg.quiz_questions.map((q, qIdx) => ({
        id: `trim-q-${parsed.video_id}-${idx}-${qIdx}`,
        question: q.question,
        options: q.options,
        correct_answer: q.correct_answer,
        explanation: q.explanation,
      })),
    }));

    const resolvedId = parsed.dbVideoId || parsed.video_id || videoId || 'saturn-demo';
    const nextDetail: VideoDetail = {
      id: resolvedId,
      youtube_video_id: parsed.video_id,
      title: parsed.title,
      channel: `${parsed.domain} · Trimmed`,
      duration_seconds: Math.max(parsed.trim_end, parsed.raw_duration_seconds),
      status: 'ready',
      segments: trimmedSegments,
      flashcards: parsed.flashcards.map((f, idx) => ({
        id: `trim-fc-${idx}-${Date.now()}`,
        front: f.front,
        back: f.back,
        mastered: false,
      })),
      userProgress: {
        current_segment_index: 0,
        completed_segment_ids: '[]',
      },
    };

    const trimMeta: TrimRangeInfo = {
      start: parsed.trim_start,
      end: parsed.trim_end,
      tokensUsed: parsed.ml_metrics.tokens_used,
      domain: parsed.domain,
    };

    const clipRecord: SavedTrimClip = {
      clipKey: `${parsed.video_id}:${parsed.trim_start}-${parsed.trim_end}`,
      videoId: resolvedId,
      youtubeVideoId: parsed.video_id,
      title: parsed.title,
      channel: parsed.domain,
      trimStart: parsed.trim_start,
      trimEnd: parsed.trim_end,
      domain: parsed.domain,
      keywords: parsed.keywords,
      tokensUsed: parsed.ml_metrics.tokens_used,
      segments: trimmedSegments,
      flashcards: parsed.flashcards,
    };

    setSavedTrims((prev) => {
      const next = [clipRecord, ...prev.filter((c) => c.clipKey !== clipRecord.clipKey)].slice(
        0,
        10,
      );
      try {
        localStorage.setItem(TRIM_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });

    skipNextLoadRef.current = resolvedId;
    setVideo(nextDetail);
    setVideoId(resolvedId);
    setActiveTrimRange(trimMeta);
    setActiveTab('segments');
    setLoading(false);
    if (parsed.dbVideoId) {
      onVideoChange?.(parsed.dbVideoId);
    }
    setTimeout(() => seekPlayer(parsed.trim_start), 250);
  }

  function loadSavedTrimClip(clip: SavedTrimClip) {
    skipNextLoadRef.current = clip.videoId;
    setVideo({
      id: clip.videoId,
      youtube_video_id: clip.youtubeVideoId,
      title: clip.title,
      channel: `${clip.channel} · Trimmed`,
      duration_seconds: clip.trimEnd,
      status: 'ready',
      segments: clip.segments,
      flashcards: clip.flashcards.map((f, idx) => ({
        id: `clip-fc-${idx}`,
        front: f.front,
        back: f.back,
        mastered: false,
      })),
      userProgress: {
        current_segment_index: 0,
        completed_segment_ids: '[]',
      },
    });
    setVideoId(clip.videoId);
    setActiveTrimRange({
      start: clip.trimStart,
      end: clip.trimEnd,
      tokensUsed: clip.tokensUsed,
      domain: clip.domain,
    });
    setLoading(false);
    setTimeout(() => seekPlayer(clip.trimStart), 200);
  }

  async function openCuratedInPlace(youtubeId: string) {
    if (ingestingId) return;
    setIngestingId(youtubeId);
    try {
      const res = await fetch('/api/videos/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          youtubeUrl: 'https://www.youtube.com/watch?v=' + youtubeId,
          source: 'manual',
        }),
      });
      const data = await res.json();
      if (res.ok && data.video?.id) {
        selectVideoInPlace(data.video.id);
      }
    } finally {
      setIngestingId('');
    }
  }

  function toggleFolder(key: string) {
    setOpenFolders((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function exportLessonBundle() {
    if (!video) return;
    const lines = [
      `# ${video.title}`,
      activeTrimRange
        ? `Trimmed Window: ${formatTime(activeTrimRange.start)} - ${formatTime(activeTrimRange.end)}`
        : `Full Lesson`,
      '',
      '## Chapters & Summaries',
      ...video.segments.map(
        (s, i) =>
          `### ${i + 1}. ${s.title} (${formatTime(s.start_seconds)} - ${formatTime(s.end_seconds)})\n${
            s.summary || ''
          }`,
      ),
    ];
    const blob = new Blob([lines.join('\n\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${video.youtube_video_id || 'lesson'}-study-pack.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const toggleQuizReveal = (qId: string) => {
    setRevealedQuizIds((prev) => {
      const next = new Set(prev);
      if (next.has(qId)) next.delete(qId);
      else next.add(qId);
      return next;
    });
  };

  const handleToggleCardMastered = async (cardId: string, current: boolean) => {
    if (!video) return;
    setVideo({
      ...video,
      flashcards: video.flashcards.map((f) =>
        f.id === cardId ? { ...f, mastered: !current } : f,
      ),
    });
    try {
      await fetch('/api/flashcards', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: cardId, mastered: !current }),
      });
    } catch (e) {
      console.error('Failed to update flashcard:', e);
    }
  };

  const handleAddFlashcard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCardFront.trim() || !newCardBack.trim() || !video) return;
    setIsAddingCard(true);
    try {
      const res = await fetch('/api/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoId: video.id,
          front: newCardFront.trim(),
          back: newCardBack.trim(),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setVideo({
          ...video,
          flashcards: [data.flashcard, ...video.flashcards],
        });
        setNewCardFront('');
        setNewCardBack('');
      }
    } finally {
      setIsAddingCard(false);
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    if (!video) return;
    setVideo({
      ...video,
      flashcards: video.flashcards.filter((f) => f.id !== cardId),
    });
    try {
      await fetch(`/api/flashcards?id=${cardId}`, { method: 'DELETE' });
    } catch (e) {
      console.error('Failed to delete card:', e);
    }
  };

  const handleRegenerateFlashcards = async () => {
    if (!video) return;
    setIsRegeneratingCards(true);
    try {
      const res = await fetch('/api/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'regenerate', videoId: video.id }),
      });
      if (res.ok) {
        const data = await res.json();
        setVideo({ ...video, flashcards: data.flashcards || [] });
      }
    } finally {
      setIsRegeneratingCards(false);
    }
  };

  let completedIds: string[] = [];
  if (video) {
    try {
      completedIds = JSON.parse(video.userProgress?.completed_segment_ids || '[]');
    } catch {
      completedIds = [];
    }
  }

  const activeSegmentIdx = Math.max(
    0,
    video?.segments.findIndex(
      (s) => playerSeconds >= s.start_seconds && playerSeconds <= s.end_seconds,
    ) ?? 0,
  );

  const q = explorerQuery.trim().toLowerCase();
  const filteredTrims = savedTrims.filter(
    (t) =>
      !q ||
      t.title.toLowerCase().includes(q) ||
      `${formatTime(t.trimStart)}-${formatTime(t.trimEnd)}`.includes(q),
  );
  const filteredCourse = allCourseVideos.filter(
    (v) => !q || v.title.toLowerCase().includes(q) || `chapter ${v.chapter_number}`.includes(q),
  );
  const filteredCurated = CURATED_LESSONS.filter(
    (l) => !q || l.title.toLowerCase().includes(q) || l.category.toLowerCase().includes(q),
  );
  const filteredLibrary = libraryVideos.filter(
    (v) => !q || v.title.toLowerCase().includes(q) || v.channel.toLowerCase().includes(q),
  );

  return (
    <div className="s-hub s-lesson-workspace space-y-5">
      {/* PRISM Top Control Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#111218] bg-[var(--surface)] px-4 py-3 shadow-[3px_3px_0_#111218]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {onClose ? (
            <button type="button" onClick={onClose} className="s-chip m-0 text-xs font-bold">
              <ArrowLeft size={14} className="inline mr-1" /> All lessons
            </button>
          ) : (
            <Link href={backHref} className="s-chip m-0 text-xs font-bold inline-flex items-center gap-1">
              <ArrowLeft size={14} /> All lessons
            </Link>
          )}
          <button
            type="button"
            onClick={() => setExplorerOpen((o) => !o)}
            className="s-chip m-0 text-xs font-bold"
            aria-label={explorerOpen ? 'Hide file explorer' : 'Show file explorer'}
          >
            {explorerOpen ? (
              <PanelLeftClose size={14} className="inline mr-1" />
            ) : (
              <PanelLeftOpen size={14} className="inline mr-1" />
            )}
            Explorer
          </button>
          <span className="text-xs font-mono text-[var(--muted)] truncate max-w-[260px] sm:max-w-md">
            prism / {activeTrimRange ? 'trimmed' : isVertexCourseVideo ? 'vertex-gdna' : 'lessons'} /{' '}
            <strong className="text-[var(--text)]">
              {video?.title?.split('|')[0].trim() || videoId}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PrismFocusTimer />
          {video && (
            <button
              type="button"
              onClick={exportLessonBundle}
              className="s-chip m-0 text-xs font-bold"
              title="Export trimmed study pack as Markdown"
            >
              <Download size={13} className="inline mr-1" /> Export .md
            </button>
          )}
          {prevChapterVideo && (
            <button
              type="button"
              onClick={() => selectVideoInPlace(prevChapterVideo.id)}
              className="s-chip m-0 text-xs font-bold"
            >
              <ArrowLeft size={13} className="inline mr-1" /> Prev
            </button>
          )}
          {nextChapterVideo && (
            <button
              type="button"
              onClick={() => selectVideoInPlace(nextChapterVideo.id)}
              className="s-btn lime text-xs py-1.5 px-3 m-0"
            >
              Next Ch {nextChapterVideo.chapter_number} <ArrowRight size={13} />
            </button>
          )}
        </div>
      </div>

      {/* PRISM Pastel Telemetry Strip */}
      {video && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border-2 border-[#111218] bg-[#B8FF3D] text-[#111218] p-3.5 shadow-[3px_3px_0_#111218]">
            <div className="text-[10px] font-mono font-extrabold uppercase tracking-wider">
              {activeTrimRange ? 'Active Trim Window' : 'Lesson Duration'}
            </div>
            <div className="text-lg font-black mt-0.5 font-display">
              {activeTrimRange
                ? `${formatTime(activeTrimRange.start)}–${formatTime(activeTrimRange.end)}`
                : formatTime(video.duration_seconds)}
            </div>
            <div className="text-[11px] font-semibold opacity-80">
              {video.segments.length} quiz checkpoints
            </div>
          </div>

          <div className="rounded-2xl border-2 border-[#111218] bg-[#E9DFFF] text-[#111218] p-3.5 shadow-[3px_3px_0_#111218]">
            <div className="text-[10px] font-mono font-extrabold uppercase tracking-wider">
              PRISM ML Parser
            </div>
            <div className="text-lg font-black mt-0.5 font-display">0 LLM Tokens</div>
            <div className="text-[11px] font-semibold opacity-80">
              {activeTrimRange?.domain || video.channel}
            </div>
          </div>

          <div className="rounded-2xl border-2 border-[#111218] bg-[#DCEEFF] text-[#111218] p-3.5 shadow-[3px_3px_0_#111218]">
            <div className="text-[10px] font-mono font-extrabold uppercase tracking-wider">
              Checkpoints Cleared
            </div>
            <div className="text-lg font-black mt-0.5 font-display">
              {completedIds.length} / {video.segments.length}
            </div>
            <div className="text-[11px] font-semibold opacity-80">
              Segment-locked recall
            </div>
          </div>

          <div className="rounded-2xl border-2 border-[#111218] bg-[#FFE7B3] text-[#111218] p-3.5 shadow-[3px_3px_0_#111218]">
            <div className="text-[10px] font-mono font-extrabold uppercase tracking-wider">
              Companion Log
            </div>
            <div className="text-lg font-black mt-0.5 font-display">
              {companionCount} notes · {savedTrims.length} clips
            </div>
            <div className="text-[11px] font-semibold opacity-80">
              Click Companion tab to add
            </div>
          </div>
        </div>
      )}

      {/* MAIN FEATURE: PRISM Interactive Video Trimmer Deck */}
      <PrismVideoTrimmerDeck
        activeVideoId={video?.id || videoId}
        activeYoutubeId={
          video?.youtube_video_id || (/^[a-zA-Z0-9_-]{11}$/.test(videoId) ? videoId : '')
        }
        activeTitle={video?.title || ''}
        durationSeconds={video?.duration_seconds || 600}
        currentPlayerSeconds={playerSeconds}
        onApplyTrim={handleApplyTrim}
        onSeekSeconds={seekPlayer}
      />

      {/* Main Split PRISM Desk Grid: File Navigation System + Player + Companion */}
      <div
        className={`grid grid-cols-1 gap-5 items-start ${
          explorerOpen ? 'lg:grid-cols-12' : ''
        }`}
      >
        {/* Left: PRISM File Navigation Explorer */}
        {explorerOpen && (
          <aside
            aria-label="Lesson file navigation"
            className="lg:col-span-4 xl:col-span-3 rounded-2xl border-2 border-[#111218] bg-[var(--surface)] p-3.5 space-y-3 shadow-[3px_3px_0_#111218] lg:sticky lg:top-4 max-h-[82vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--line)]">
              <span className="s-label">File Explorer</span>
              <span className="text-[11px] font-mono text-[var(--muted)]">
                {savedTrims.length + allCourseVideos.length + CURATED_LESSONS.length + libraryVideos.length} items
              </span>
            </div>

            <input
              type="search"
              aria-label="Filter files and chapters"
              placeholder="Filter files, clips & chapters…"
              className="w-full text-xs"
              value={explorerQuery}
              onChange={(e) => setExplorerQuery(e.target.value)}
            />

            {/* Folder 0: Saved Trimmed Clips */}
            {filteredTrims.length > 0 && (
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleFolder('trims')}
                  className="w-full flex items-center gap-1.5 text-left text-xs font-bold py-1 text-[var(--text)]"
                >
                  {openFolders.trims ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  {openFolders.trims ? <FolderOpen size={14} /> : <Folder size={14} />}
                  <span>trimmed-clips/ ({filteredTrims.length})</span>
                </button>
                {openFolders.trims && (
                  <div className="pl-3 space-y-1 border-l border-[var(--line)] ml-2">
                    {filteredTrims.map((clip) => {
                      const isCurrent =
                        activeTrimRange &&
                        video?.youtube_video_id === clip.youtubeVideoId &&
                        activeTrimRange.start === clip.trimStart &&
                        activeTrimRange.end === clip.trimEnd;
                      return (
                        <button
                          key={clip.clipKey}
                          type="button"
                          onClick={() => loadSavedTrimClip(clip)}
                          className="w-full flex items-center justify-between gap-2 text-left text-xs px-2 py-1.5 rounded-lg transition-colors"
                          style={{
                            background: isCurrent ? '#b8ff3d' : 'transparent',
                            color: isCurrent ? '#111218' : 'var(--text)',
                            fontWeight: isCurrent ? 700 : 500,
                          }}
                        >
                          <span className="flex items-center gap-1.5 min-w-0">
                            <Scissors size={12} className="shrink-0" />
                            <span className="truncate">{clip.title}</span>
                          </span>
                          <span className="text-[10px] font-mono opacity-80 shrink-0">
                            {formatTime(clip.trimStart)}–{formatTime(clip.trimEnd)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Folder 1: Active Video Virtual Workspace Files */}
            {video && (
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleFolder('files')}
                  className="w-full flex items-center gap-1.5 text-left text-xs font-bold py-1 text-[var(--text)]"
                >
                  {openFolders.files ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  {openFolders.files ? <FolderOpen size={14} /> : <Folder size={14} />}
                  <span>current-lesson/</span>
                </button>
                {openFolders.files && (
                  <div className="pl-4 space-y-1 border-l border-[var(--line)] ml-2">
                    {[
                      { id: 'segments' as LessonTab, name: 'chapters.md', Icon: BookOpen },
                      { id: 'tree' as LessonTab, name: 'concept_tree.dag', Icon: GitBranch },
                      { id: 'companion' as LessonTab, name: 'lecture_notes.log', Icon: MessageSquarePlus },
                      { id: 'viva' as LessonTab, name: 'viva_check.qa', Icon: Mic },
                      { id: 'notes' as LessonTab, name: 'smart_notes.md', Icon: FileText },
                      { id: 'flashcards' as LessonTab, name: `flashcards.deck (${video.flashcards.length})`, Icon: Layers },
                      { id: 'quiz_bank' as LessonTab, name: 'checkpoints.quiz', Icon: HelpCircle },
                      { id: 'projects' as LessonTab, name: 'project_roadmap.plan', Icon: Hammer },
                    ].map(({ id: tabId, name, Icon }) => (
                      <button
                        key={tabId}
                        type="button"
                        onClick={() => setActiveTab(tabId)}
                        className="w-full flex items-center gap-2 text-left text-xs px-2 py-1.5 rounded-lg transition-colors"
                        style={{
                          background: activeTab === tabId ? '#b8ff3d' : 'transparent',
                          color: activeTab === tabId ? '#111218' : 'var(--text)',
                          fontWeight: activeTab === tabId ? 700 : 500,
                        }}
                      >
                        <Icon size={13} className="shrink-0" />
                        <span className="truncate font-mono">{name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Folder 2: Vertex GDNA Module 1 */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => toggleFolder('vertex')}
                className="w-full flex items-center gap-1.5 text-left text-xs font-bold py-1 text-[var(--text)]"
              >
                {openFolders.vertex ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                {openFolders.vertex ? <FolderOpen size={14} /> : <Folder size={14} />}
                <span>vertex-gdna/ ({filteredCourse.length})</span>
              </button>
              {openFolders.vertex && (
                <div className="pl-3 space-y-1 border-l border-[var(--line)] ml-2">
                  {filteredCourse.map((cv) => {
                    const isCurrent =
                      !activeTrimRange &&
                      (videoId === cv.id || videoId === cv.youtube_video_id);
                    return (
                      <button
                        key={cv.id}
                        type="button"
                        onClick={() => selectVideoInPlace(cv.id)}
                        className="w-full flex items-center justify-between gap-2 text-left text-xs px-2 py-1.5 rounded-lg transition-colors"
                        style={{
                          background: isCurrent ? '#b8ff3d' : 'transparent',
                          color: isCurrent ? '#111218' : 'var(--text)',
                          fontWeight: isCurrent ? 700 : 500,
                        }}
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <FileVideo size={13} className="shrink-0" />
                          <span className="truncate">
                            {String(cv.chapter_number).padStart(2, '0')} · {cv.title.split('|')[0].trim()}
                          </span>
                        </span>
                        <span className="text-[10px] font-mono opacity-75 shrink-0">
                          {formatTime(cv.duration_seconds)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Folder 3: Curated STEM Lessons */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => toggleFolder('curated')}
                className="w-full flex items-center gap-1.5 text-left text-xs font-bold py-1 text-[var(--text)]"
              >
                {openFolders.curated ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                {openFolders.curated ? <FolderOpen size={14} /> : <Folder size={14} />}
                <span>curated-lessons/ ({filteredCurated.length})</span>
              </button>
              {openFolders.curated && (
                <div className="pl-3 space-y-1 border-l border-[var(--line)] ml-2">
                  {filteredCurated.map((l) => {
                    const isCurrent =
                      videoId === l.youtubeId || video?.youtube_video_id === l.youtubeId;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        disabled={Boolean(ingestingId)}
                        onClick={() => openCuratedInPlace(l.youtubeId)}
                        className="w-full flex items-center justify-between gap-2 text-left text-xs px-2 py-1.5 rounded-lg transition-colors"
                        style={{
                          background: isCurrent ? '#b8ff3d' : 'transparent',
                          color: isCurrent ? '#111218' : 'var(--text)',
                          fontWeight: isCurrent ? 700 : 500,
                        }}
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <FileVideo size={13} className="shrink-0" />
                          <span className="truncate">
                            {ingestingId === l.youtubeId ? 'Opening…' : l.title.split('|')[0].trim()}
                          </span>
                        </span>
                        <span className="text-[10px] font-mono opacity-75 shrink-0">{l.categoryTag}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Folder 4: Imported Library Videos */}
            {filteredLibrary.length > 0 && (
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleFolder('library')}
                  className="w-full flex items-center gap-1.5 text-left text-xs font-bold py-1 text-[var(--text)]"
                >
                  {openFolders.library ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  {openFolders.library ? <FolderOpen size={14} /> : <Folder size={14} />}
                  <span>imported-videos/ ({filteredLibrary.length})</span>
                </button>
                {openFolders.library && (
                  <div className="pl-3 space-y-1 border-l border-[var(--line)] ml-2">
                    {filteredLibrary.map((lv) => {
                      const isCurrent = videoId === lv.id || videoId === lv.youtube_video_id;
                      return (
                        <button
                          key={lv.id}
                          type="button"
                          onClick={() => selectVideoInPlace(lv.id)}
                          className="w-full flex items-center gap-1.5 text-left text-xs px-2 py-1.5 rounded-lg transition-colors"
                          style={{
                            background: isCurrent ? '#b8ff3d' : 'transparent',
                            color: isCurrent ? '#111218' : 'var(--text)',
                            fontWeight: isCurrent ? 700 : 500,
                          }}
                        >
                          <FileVideo size={13} className="shrink-0" />
                          <span className="truncate">{lv.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </aside>
        )}

        {/* Right: Video Player & PRISM Desk Companion Tabs */}
        <div
          className={
            explorerOpen ? 'lg:col-span-8 xl:col-span-9 space-y-5 min-w-0' : 'space-y-5 min-w-0'
          }
        >
          {loading ? (
            <div className="rounded-2xl border-2 border-[#111218] bg-[var(--surface)] p-12 flex flex-col items-center justify-center gap-3 text-[var(--muted)]">
              <Loader2 className="w-6 h-6 animate-spin text-[#b8ff3d]" />
              <p className="text-xs font-bold uppercase font-mono">Loading lesson workspace…</p>
            </div>
          ) : !video ? (
            <div className="rounded-2xl border-2 border-[#111218] bg-[var(--surface)] p-10 text-center space-y-3">
              <h2 className="text-lg font-bold">Reopen your lesson</h2>
              <p className="text-xs text-[var(--muted)]">
                This saved link is unavailable. Retry it or paste the original YouTube link to create a new lesson.
              </p>
              <button className="s-chip" onClick={()=>loadVideo(videoId)}>Retry saved link</button>
              <div className="lesson-recover"><LessonChoice/></div>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border-2 border-[#111218] bg-[var(--surface)] p-4 sm:p-5 space-y-4 shadow-[3px_3px_0_#111218]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge-lime px-2.5 py-0.5 text-[10px] font-extrabold uppercase font-display">
                      {video.channel}
                    </span>
                    {activeTrimRange && (
                      <span className="px-2 py-0.5 rounded bg-[#E9DFFF] text-[#111218] border border-[#111218] text-[10px] font-mono font-bold">
                        Trimmed {formatTime(activeTrimRange.start)}–{formatTime(activeTrimRange.end)}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('companion')}
                      className="s-chip m-0 text-[11px] font-bold"
                    >
                      <MessageSquarePlus size={12} className="inline mr-1" /> Note @{' '}
                      {formatTime(Math.floor(playerSeconds))}
                    </button>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded border border-[var(--line)] bg-[var(--paper)] text-[var(--muted)]">
                      ID: {video.youtube_video_id}
                    </span>
                  </div>
                </div>

                <h2 className="text-xl sm:text-2xl font-extrabold m-0 leading-tight">
                  {video.title}
                </h2>
                {video.error_reason && (
                  <p role="status" className="rounded-xl p-3 bg-[#e9dfff] text-[#111218] text-xs font-medium m-0">
                    {video.error_reason}
                  </p>
                )}

                {!/^[a-zA-Z0-9_-]{11}$/.test(video.youtube_video_id) ? (
                  <div className="space-y-4">
                    <InteractiveLessonDemo
                      customLesson={{
                        title: video.title,
                        captions: video.segments.map((s) => `${s.title}: ${s.summary || ''}`),
                        notes: video.segments.map((s, idx) => ({
                          time: formatTime(s.start_seconds),
                          text: s.title,
                          seconds: Math.min(12, idx * 4),
                        })),
                        question:
                          video.segments[0]?.quiz_questions[0]?.question ||
                          'What keeps Saturn’s ring particles in orbit?',
                        options:
                          video.segments[0]?.quiz_questions[0]?.options || [
                            'Gravity balanced by orbital velocity',
                            'Solid metallic rings',
                          ],
                        correctAnswer:
                          video.segments[0]?.quiz_questions[0]?.correct_answer ||
                          'Gravity balanced by orbital velocity',
                        explanation:
                          video.segments[0]?.quiz_questions[0]?.explanation ||
                          'Verified by Python ML parser.',
                        mapNodes: video.segments.slice(0, 3).map((s) => ({
                          label: s.title.replace(/^\d+\.\s*/, '').slice(0, 18),
                          detail: s.summary || '',
                        })),
                      }}
                    />
                    <div className="bg-[var(--paper)] border border-[var(--line)] p-4 rounded-xl">
                      <span className="text-xs font-extrabold uppercase font-display">
                        Topic Checkpoints
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
                        {video.segments.map((seg, i) => (
                          <div
                            key={seg.id}
                            className="p-2.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] text-xs"
                          >
                            <div className="font-mono text-[10px] opacity-75">
                              Part {i + 1} · {formatTime(seg.start_seconds)}–{formatTime(seg.end_seconds)}
                            </div>
                            <div className="font-bold mt-0.5">{seg.title}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <SegmentedPlayer
                    key={video.id}
                    videoId={video.id}
                    youtubeVideoId={video.youtube_video_id}
                    title={video.title}
                    channel={video.channel}
                    durationSeconds={video.duration_seconds}
                    segments={video.segments}
                    initialSegmentIndex={(() => {
                      if (typeof initialSeekSeconds === 'number' && initialSeekSeconds > 0) {
                        const idx = video.segments.findIndex(
                          (s) =>
                            initialSeekSeconds >= s.start_seconds &&
                            initialSeekSeconds <= s.end_seconds,
                        );
                        if (idx !== -1) return idx;
                      }
                      return video.userProgress?.current_segment_index || 0;
                    })()}
                    initialSeekSeconds={initialSeekSeconds}
                    initialCompletedSegmentIds={completedIds}
                    onTimeTick={setPlayerSeconds}
                    trimRange={activeTrimRange}
                    onNavigateVideo={(nextId) => selectVideoInPlace(nextId)}
                    nextVideo={
                      nextChapterVideo
                        ? {
                            id: nextChapterVideo.id,
                            title: nextChapterVideo.title,
                            chapter_number: nextChapterVideo.chapter_number,
                          }
                        : null
                    }
                    prevVideo={
                      prevChapterVideo
                        ? {
                            id: prevChapterVideo.id,
                            title: prevChapterVideo.title,
                            chapter_number: prevChapterVideo.chapter_number,
                          }
                        : null
                    }
                  />
                )}
              </div>

              {/* PRISM Desk Companion Tabs */}
              <div className="rounded-2xl border-2 border-[#111218] bg-[var(--surface)] p-4 sm:p-5 space-y-5 shadow-[3px_3px_0_#111218]">
                <div className="flex items-center gap-2 border-b border-[var(--line)] pb-3 overflow-x-auto">
                  {[
                    { id: 'segments' as LessonTab, label: `Chapters (${video.segments.length})`, Icon: BookOpen },
                    { id: 'tree' as LessonTab, label: 'Concept Tree', Icon: GitBranch },
                    { id: 'companion' as LessonTab, label: `Lecture Companion (${companionCount})`, Icon: MessageSquarePlus },
                    { id: 'viva' as LessonTab, label: 'Viva & Practice', Icon: Mic },
                    { id: 'notes' as LessonTab, label: 'Smart Notes', Icon: FileText },
                    { id: 'flashcards' as LessonTab, label: `Flashcards (${video.flashcards.length})`, Icon: Layers },
                    { id: 'quiz_bank' as LessonTab, label: 'Quiz Bank', Icon: HelpCircle },
                    { id: 'projects' as LessonTab, label: 'Build Project', Icon: Hammer },
                  ].map(({ id, label, Icon }) => {
                    const active = activeTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setActiveTab(id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border"
                        style={{
                          background: active ? '#b8ff3d' : 'var(--paper)',
                          color: active ? '#111218' : 'var(--text)',
                          borderColor: active ? '#111218' : 'var(--line)',
                          boxShadow: active ? '2px 2px 0 #111218' : 'none',
                        }}
                      >
                        <Icon size={14} />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                {activeTab === 'segments' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {video.segments.map((seg, idx) => {
                      const isCompleted = completedIds.includes(seg.id);
                      return (
                        <div
                          key={seg.id}
                          className="p-4 rounded-xl border space-y-1.5"
                          style={{
                            background: isCompleted ? '#ddf6bd' : 'var(--paper)',
                            color: isCompleted ? '#111218' : 'var(--text)',
                            borderColor: isCompleted ? '#111218' : 'var(--line)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => seekPlayer(seg.start_seconds)}
                              className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-[#111218] text-white hover:bg-[#b8ff3d] hover:text-[#111218]"
                            >
                              Part {idx + 1} · {formatTime(seg.start_seconds)}–{formatTime(seg.end_seconds)} ↗
                            </button>
                            {isCompleted && (
                              <span className="badge-lime px-2 py-0.5 text-[10px] font-bold flex items-center gap-1">
                                <CheckCircle2 size={12} /> Cleared
                              </span>
                            )}
                          </div>
                          <h4 className="text-sm font-bold m-0 pt-1">{seg.title}</h4>
                          <p className="text-xs opacity-85 m-0 leading-relaxed">
                            {seg.summary || 'Summary generated for this chapter.'}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {activeTab === 'tree' && (
                  <PrismConceptTree
                    segments={video.segments}
                    completedIds={completedIds}
                    activeSegmentIdx={activeSegmentIdx}
                    onSelectSeconds={seekPlayer}
                  />
                )}

                {activeTab === 'companion' && (
                  <PrismLectureCompanion
                    videoId={video.id}
                    videoTitle={video.title}
                    currentPlayerSeconds={playerSeconds}
                    onSeekSeconds={seekPlayer}
                    onEntriesCountChange={setCompanionCount}
                  />
                )}

                {activeTab === 'viva' && (
                  <PrismVivaPractice
                    segment={video.segments[activeSegmentIdx] || video.segments[0]}
                    videoTitle={video.title}
                    onJumpToSegment={seekPlayer}
                  />
                )}

                {activeTab === 'flashcards' && (
                  isVertexGdna ? (
                    <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-6 text-center space-y-2">
                      <Layers className="w-6 h-6 mx-auto text-[#b8ff3d]" />
                      <h3 className="text-base font-bold m-0">Flashcards Inside Deck Studio</h3>
                      <p className="text-xs text-[var(--muted)] max-w-md mx-auto">
                        Practice interactive spaced-repetition cards from this course inside the Flashcards view.
                      </p>
                      <Link href="/flashcards" className="s-btn lime text-xs inline-flex mt-2">
                        Open Flashcards Studio
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <form
                        onSubmit={handleAddFlashcard}
                        className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-3"
                      >
                        <div className="flex items-center gap-2 text-xs font-bold">
                          <Plus size={14} /> Add Custom Flashcard
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            value={newCardFront}
                            onChange={(e) => setNewCardFront(e.target.value)}
                            placeholder="Front: Concept or question..."
                          />
                          <input
                            type="text"
                            value={newCardBack}
                            onChange={(e) => setNewCardBack(e.target.value)}
                            placeholder="Back: Definition or recall answer..."
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={handleRegenerateFlashcards}
                            disabled={isRegeneratingCards}
                            className="s-chip m-0 text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <RotateCw size={13} className={isRegeneratingCards ? 'animate-spin' : ''} />
                            {isRegeneratingCards ? 'Regenerating…' : 'Regenerate from Transcript'}
                          </button>
                          <button
                            type="submit"
                            disabled={isAddingCard || !newCardFront.trim() || !newCardBack.trim()}
                            className="s-btn lime text-xs py-2 px-4 m-0"
                          >
                            {isAddingCard ? 'Saving…' : 'Save Card'}
                          </button>
                        </div>
                      </form>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {video.flashcards.map((card) => (
                          <div
                            key={card.id}
                            className="p-4 rounded-xl border border-[var(--line)] bg-[var(--paper)] flex flex-col justify-between gap-3"
                          >
                            <div>
                              <div className="text-xs font-bold">{card.front}</div>
                              <div className="text-xs text-[var(--muted)] mt-2 pt-2 border-t border-[var(--line)]">
                                {card.back}
                              </div>
                            </div>
                            <div className="flex items-center justify-between pt-2">
                              <button
                                type="button"
                                onClick={() => handleToggleCardMastered(card.id, card.mastered)}
                                className="s-chip m-0 text-xs font-bold inline-flex items-center gap-1"
                                style={{
                                  background: card.mastered ? '#b8ff3d' : 'var(--surface)',
                                  color: card.mastered ? '#111218' : 'var(--text)',
                                }}
                              >
                                <CheckCircle2 size={13} />
                                {card.mastered ? 'Mastered' : 'Mark Mastered'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCard(card.id)}
                                className="p-1.5 text-[var(--muted)] hover:text-rose-500"
                                title="Delete card"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                )}

                {activeTab === 'quiz_bank' && (
                  <div className="space-y-3">
                    {video.segments.map((seg, sIdx) => {
                      const isCompleted = completedIds.includes(seg.id) || Boolean(activeTrimRange);
                      if (!isCompleted) {
                        return (
                          <div
                            key={seg.id}
                            className="p-4 rounded-xl border border-[var(--line)] bg-[var(--paper)] flex items-center justify-between opacity-70"
                          >
                            <div className="flex items-center gap-3">
                              <Lock size={16} />
                              <div>
                                <div className="text-[10px] font-mono uppercase">
                                  Part {sIdx + 1} · Locked Checkpoint
                                </div>
                                <div className="text-xs font-bold">{seg.title}</div>
                              </div>
                            </div>
                            <span className="text-[11px] font-mono">Pass quiz to unlock</span>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={seg.id}
                          className="p-4 rounded-xl border border-[var(--line)] bg-[var(--paper)] space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="badge-lime px-2 py-0.5 text-[10px] font-bold">
                              {activeTrimRange ? `Trim Part ${sIdx + 1}` : `Part ${sIdx + 1} Cleared`}
                            </span>
                            <span className="text-xs font-bold">{seg.title}</span>
                          </div>
                          {seg.quiz_questions?.map((q, qIdx) => {
                            const isRevealed = revealedQuizIds.has(q.id || `${sIdx}-${qIdx}`);
                            return (
                              <div
                                key={q.id || qIdx}
                                className="p-3 rounded-lg border border-[var(--line)] bg-[var(--surface)] space-y-2"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-xs font-bold m-0">
                                    Q{qIdx + 1}: {q.question}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => toggleQuizReveal(q.id || `${sIdx}-${qIdx}`)}
                                    className="text-[11px] font-bold underline shrink-0"
                                  >
                                    {isRevealed ? 'Hide' : 'Show Answer'}
                                  </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                                  {q.options.map((opt, oIdx) => {
                                    const isCorrect = opt.trim() === q.correct_answer.trim();
                                    return (
                                      <div
                                        key={oIdx}
                                        className="p-2 rounded border"
                                        style={{
                                          background: isRevealed && isCorrect ? '#b8ff3d' : 'var(--paper)',
                                          color: isRevealed && isCorrect ? '#111218' : 'var(--text)',
                                          borderColor: 'var(--line)',
                                        }}
                                      >
                                        {opt}
                                      </div>
                                    );
                                  })}
                                </div>
                                {isRevealed && q.explanation && (
                                  <div className="p-2.5 rounded bg-[#e9dfff] text-[#111218] text-[11px]">
                                    <strong>Explanation:</strong> {q.explanation}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                )}

                {activeTab === 'notes' && (
                  isVertexGdna ? (
                    <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-6 text-center space-y-2">
                      <Sparkles className="w-6 h-6 mx-auto text-[#b8ff3d]" />
                      <h3 className="text-base font-bold m-0">Curriculum Video Chapters Active</h3>
                      <p className="text-xs text-[var(--muted)] max-w-md mx-auto">
                        Use the Chapters, Concept Tree, or Lecture Companion tabs above alongside the Video Trimmer.
                      </p>
                    </div>
                  ) : (
                    <SmartNotesView videoId={video.id} videoTitle={video.title} />
                  )
                )}

                {activeTab === 'projects' && (
                  <ProjectRoadmapView videoId={video.id} videoTitle={video.title} />
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
