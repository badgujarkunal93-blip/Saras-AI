'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  NotebookPen,
  MonitorPlay,
  Scissors,
  BookOpen,
  Workflow,
  Play,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { EmbeddedNotebookStudio } from '@/components/notebook/EmbeddedNotebookStudio';
import { InteractiveLessonDemo } from '@/components/demo/InteractiveLessonDemo';
import { VideoTrimmerQuizStudio } from '@/components/dashboard/VideoTrimmerQuizStudio';
import { WorkflowDiagrams } from '@/components/workflow/WorkflowDiagrams';
import { InlineLessonWorkspace } from '@/components/player/InlineLessonWorkspace';
import type { DashboardLessonTab } from '@/components/dashboard/OpenDashboardVideoButton';
import type { StudySpaceData } from '@/components/study/NotebookLMWorkspace';
import { CURATED_LESSONS, TOPIC_CATEGORIES } from '@/lib/data/curatedLessons';
import { getAllVertexGdnaVideos } from '@/lib/data/vertexGdnaCourse';
import { formatTime } from '@/lib/utils';

type HubTab = 'notebook' | 'demo' | 'video' | 'modules' | 'workflows';

const VALID_LESSON_TABS: DashboardLessonTab[] = [
  'segments',
  'notes',
  'flashcards',
  'quiz_bank',
  'projects',
];

const HUB_TABS: { id: HubTab; label: string; Icon: typeof NotebookPen }[] = [
  { id: 'notebook', label: 'Notebook Studio', Icon: NotebookPen },
  { id: 'demo', label: 'Live Demo & Computer', Icon: MonitorPlay },
  { id: 'video', label: 'Video Link Trimmer & Quizzes', Icon: Scissors },
  { id: 'modules', label: 'Modules & Lessons', Icon: BookOpen },
  { id: 'workflows', label: 'Workflows & Feature Bases', Icon: Workflow },
];

const COURSE_VIDEOS = getAllVertexGdnaVideos();

export function DashboardStudioHub({
  initialSpaces = [],
}: {
  initialSpaces?: StudySpaceData[];
}) {
  const [activeTab, setActiveTab] = useState<HubTab>('notebook');
  const [spaces, setSpaces] = useState<StudySpaceData[]>(initialSpaces);
  const [activeNotebookId, setActiveNotebookId] = useState<string>(initialSpaces[0]?.id || '');
  const [activeVideoId, setActiveVideoId] = useState<string>('');
  const [activeVideoTab, setActiveVideoTab] = useState<DashboardLessonTab>('segments');
  const [refreshToken, setRefreshToken] = useState(0);
  const [demoRequest, setDemoRequest] = useState(0);
  const [lessonCategory, setLessonCategory] = useState(TOPIC_CATEGORIES[0]);
  const [ingestingId, setIngestingId] = useState('');
  const [moduleError, setModuleError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const nb = params.get('notebook');
    const tab = params.get('tab') as HubTab | null;
    const vid = params.get('video');
    const ltab = params.get('lessonTab') as DashboardLessonTab | null;
    if (nb) setActiveNotebookId(nb);
    if (vid) {
      setActiveVideoId(vid);
      setActiveVideoTab(ltab && VALID_LESSON_TABS.includes(ltab) ? ltab : 'segments');
      setActiveTab('modules');
    } else if (tab && HUB_TABS.some((t) => t.id === tab)) {
      setActiveTab(tab);
    }

    function onOpenNotebook(e: Event) {
      const detail = (e as CustomEvent<{ id?: string; tab?: HubTab }>).detail;
      if (detail?.id !== undefined) {
        setActiveNotebookId(detail.id);
      }
      if (detail?.tab && HUB_TABS.some((t) => t.id === detail.tab)) {
        setActiveTab(detail.tab);
      } else {
        setActiveTab('notebook');
      }
    }

    function onOpenVideo(e: Event) {
      const detail = (e as CustomEvent<{ videoId?: string; tab?: DashboardLessonTab }>).detail;
      if (detail?.videoId) {
        setActiveVideoId(detail.videoId);
        setActiveVideoTab(
          detail.tab && VALID_LESSON_TABS.includes(detail.tab) ? detail.tab : 'segments',
        );
        setActiveTab('modules');
      }
    }

    window.addEventListener('saras-open-dashboard-notebook', onOpenNotebook);
    window.addEventListener('saras-open-dashboard-video', onOpenVideo);
    return () => {
      window.removeEventListener('saras-open-dashboard-notebook', onOpenNotebook);
      window.removeEventListener('saras-open-dashboard-video', onOpenVideo);
    };
  }, []);

  function openVideoInline(videoId: string, lessonTab: DashboardLessonTab = 'segments') {
    setActiveVideoId(videoId);
    setActiveVideoTab(lessonTab);
    setActiveTab('modules');
    const url = new URL(window.location.href);
    url.searchParams.set('tab', 'modules');
    url.searchParams.set('video', videoId);
    if (lessonTab !== 'segments') url.searchParams.set('lessonTab', lessonTab);
    else url.searchParams.delete('lessonTab');
    window.history.replaceState({}, '', url.pathname + url.search);
  }

  function closeVideoInline() {
    setActiveVideoId('');
    setActiveVideoTab('segments');
    const url = new URL(window.location.href);
    url.searchParams.delete('video');
    url.searchParams.delete('lessonTab');
    window.history.replaceState({}, '', url.pathname + url.search);
  }

  function selectNotebookInPlace(id: string) {
    setActiveNotebookId(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('notebook', id);
    else url.searchParams.delete('notebook');
    window.history.replaceState({}, '', url.pathname + url.search);
  }

  function switchTab(tab: HubTab) {
    setActiveTab(tab);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', tab);
    window.history.replaceState({}, '', url.pathname + url.search);
  }

  async function launchCuratedLesson(youtubeId: string) {
    if (ingestingId) return;
    setIngestingId(youtubeId);
    setModuleError('');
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
      if (!res.ok || !data.video?.id) throw new Error(data.error || 'Could not open lesson');
      openVideoInline(data.video.id);
    } catch (e) {
      setModuleError(e instanceof Error ? e.message : 'Could not open lesson.');
    } finally {
      setIngestingId('');
    }
  }

  const filteredLessons = CURATED_LESSONS.filter(
    (l) => lessonCategory === TOPIC_CATEGORIES[0] || l.category === lessonCategory,
  );

  return (
    <div id="dashboard-studio-hub" className="s-hub mt-8 space-y-5">
      <div className="rounded-2xl border border-[#111218] bg-[var(--surface)] p-5 sm:p-6 shadow-[4px_4px_0_#111218] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="s-label flex items-center gap-1.5">
              <Sparkles size={13} /> Unified Learning Studio · Right inside Dashboard
            </span>
            <h2 className="text-2xl font-bold mt-1 m-0">
              Notebook, Live Demo, Video Trimmer &amp; Workflows
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="s-btn text-xs"
              onClick={() => {
                switchTab('demo');
                setDemoRequest((n) => n + 1);
              }}
            >
              <Play size={14} /> Run Live Demo
            </button>
            <button
              type="button"
              className="s-btn lime text-xs"
              onClick={() => switchTab('video')}
            >
              <Scissors size={14} /> Paste &amp; Trim Video Link
            </button>
          </div>
        </div>

        {/* In-Dashboard Studio Tab Switcher (role="tab" keeps Shell role="radio" unambiguous) */}
        <div role="tablist" aria-label="Dashboard studio modules" className="flex flex-wrap gap-2">
          {HUB_TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchTab(id)}
                className="px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all"
                style={{
                  background: active ? '#b8ff3d' : 'var(--paper)',
                  color: '#111218',
                  borderColor: '#111218',
                  boxShadow: active ? '2px 2px 0 #111218' : 'none',
                }}
              >
                <Icon size={15} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Embedded Notebook Studio + Live Demo preview */}
        {activeTab === 'notebook' && (
          <div className="space-y-6 pt-2">
            <EmbeddedNotebookStudio
              activeId={activeNotebookId}
              onSelectId={selectNotebookInPlace}
              spaces={spaces}
              onSpacesChange={setSpaces}
              refreshToken={refreshToken}
            />
            <div className="pt-4 border-t border-[var(--line)] grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-5 space-y-2">
                <span className="s-label">Interactive Preview</span>
                <h3 className="text-xl font-bold m-0">
                  Live Demo Computer &amp; Graphics
                </h3>
                <p className="text-xs text-[var(--muted)] leading-relaxed">
                  Test interactive video chapters, synced notes, checkpoint quizzes, and concept maps
                  directly inside your dashboard alongside your active notebook.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    className="s-btn text-xs"
                    onClick={() => setDemoRequest((n) => n + 1)}
                  >
                    <Play size={14} /> Play Saturn Demo
                  </button>
                  <button
                    type="button"
                    className="s-btn lime text-xs"
                    onClick={() => switchTab('video')}
                  >
                    <Scissors size={14} /> Trim Custom Video
                  </button>
                </div>
              </div>
              <div className="lg:col-span-7">
                <InteractiveLessonDemo request={demoRequest} />
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Live Demo & Interactive Computer */}
        {activeTab === 'demo' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-2">
            <div className="lg:col-span-5 space-y-3">
              <span className="s-label">Interactive Computer Studio</span>
              <h3 className="text-2xl font-bold m-0">
                Graphics, Chapters, Notes &amp; Checkpoint Quizzes
              </h3>
              <p className="text-sm text-[var(--muted)]">
                Explore the interactive Saturn &amp; orbital gravity demo, scrub chapters, jump from
                lecture notes, solve the checkpoint quiz, and inspect the concept graph — or switch to
                the Video Trimmer tab to load your own YouTube link.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="s-btn lime text-xs"
                  onClick={() => setDemoRequest((n) => n + 1)}
                >
                  <Play size={14} /> Start Interactive Demo
                </button>
                <button
                  type="button"
                  className="s-btn text-xs"
                  onClick={() => switchTab('video')}
                >
                  Paste Your Own Video Link <ArrowRight size={14} />
                </button>
              </div>
            </div>
            <div className="lg:col-span-7">
              <InteractiveLessonDemo request={demoRequest} />
            </div>
          </div>
        )}

        {/* Tab 3: Video Link Trimmer & Python ML Quiz Parser */}
        {activeTab === 'video' && (
          <div className="pt-2">
            <VideoTrimmerQuizStudio
              spaces={spaces}
              activeNotebookId={activeNotebookId}
              onNotebookUpdated={(nbId) => {
                setActiveNotebookId(nbId);
                setRefreshToken((n) => n + 1);
              }}
              onOpenVideo={(vid) => openVideoInline(vid, 'segments')}
            />
          </div>
        )}

        {/* Tab 4: Modules & Curated Lessons right in Dashboard */}
        {activeTab === 'modules' && (
          <div className="space-y-6 pt-2">
            {activeVideoId ? (
              <InlineLessonWorkspace
                initialVideoId={activeVideoId}
                initialTab={activeVideoTab}
                onVideoChange={(nextId) => openVideoInline(nextId, 'segments')}
                onClose={closeVideoInline}
                backHref="/dashboard"
              />
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="s-label">Curated STEM &amp; AI Modules</span>
                <h3 className="text-xl font-bold m-0 mt-1">
                  Start any pre-ingested module or Vertex GDNA chapter
                </h3>
              </div>
              <select
                aria-label="Filter dashboard modules"
                value={lessonCategory}
                onChange={(e) => setLessonCategory(e.target.value)}
              >
                {TOPIC_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>

            {moduleError && <p role="alert" className="text-sm text-red-600">{moduleError}</p>}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className="p-4 rounded-xl border border-[var(--line)] bg-[var(--paper)] flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ background: lesson.color }}
                      />
                      <span>
                        {lesson.categoryTag} · {lesson.duration}
                      </span>
                    </div>
                    <h4 className="font-bold text-base mt-2 mb-1">{lesson.title}</h4>
                    <p className="text-xs text-[var(--muted)] m-0">{lesson.summary}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--line)]">
                    <span className="text-xs font-semibold">{lesson.creator}</span>
                    <button
                      type="button"
                      disabled={Boolean(ingestingId)}
                      onClick={() => launchCuratedLesson(lesson.youtubeId)}
                      className="s-btn lime text-xs py-1.5 px-3 m-0"
                    >
                      <Play size={13} />
                      <span>{ingestingId === lesson.youtubeId ? 'Opening…' : 'Open'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-[var(--line)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-base m-0">
                  Vertex GDNA Specialization ({COURSE_VIDEOS.length} Chapters)
                </h4>
                <Link href="/course/vertex-gdna" className="text-xs font-bold underline">
                  Full course view ↗
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {COURSE_VIDEOS.map((cv) => (
                  <button
                    type="button"
                    key={cv.id}
                    onClick={() => openVideoInline(cv.id)}
                    className="p-3 rounded-xl border border-[var(--line)] bg-[var(--paper)] flex items-center justify-between gap-2 text-xs font-semibold text-left hover:bg-[#b8ff3d] hover:text-[#111218] transition-colors"
                  >
                    <span className="truncate">
                      Ch {String(cv.chapter_number).padStart(2, '0')} · {cv.title}
                    </span>
                    <span className="font-mono shrink-0">{formatTime(cv.duration_seconds)} ↗</span>
                  </button>
                ))}
              </div>
            </div>
              </>
            )}
          </div>
        )}

        {/* Tab 5: Workflows & Feature Bases */}
        {activeTab === 'workflows' && (
          <div className="pt-2">
            <WorkflowDiagrams />
          </div>
        )}
      </div>
    </div>
  );
}
