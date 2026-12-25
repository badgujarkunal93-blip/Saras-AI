'use client';

import Link from 'next/link';
import Review from './Review';
import Lessons, { type LessonLaunchTab } from './Lessons';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { MonitorPlay, Scissors, Workflow } from 'lucide-react';
import { EmbeddedNotebookStudio } from '@/components/notebook/EmbeddedNotebookStudio';
import { InteractiveLessonDemo } from '@/components/demo/InteractiveLessonDemo';
import { VideoTrimmerQuizStudio } from '@/components/dashboard/VideoTrimmerQuizStudio';
import { WorkflowDiagrams } from '@/components/workflow/WorkflowDiagrams';
import { InlineLessonWorkspace } from '@/components/player/InlineLessonWorkspace';
import type { StudySpaceData } from '@/components/study/NotebookLMWorkspace';

const VALID_LESSON_TABS: LessonLaunchTab[] = [
  'segments',
  'notes',
  'flashcards',
  'quiz_bank',
  'projects',
];

function Library() {
  const params = useSearchParams();
  const id = params.get('id') || '';
  const review = params.get('view') === 'review';
  const videoParam = params.get('video') || '';
  const rawT = params.get('t');
  const parsedT = rawT ? Number(rawT) : NaN;
  const seekParam = Number.isFinite(parsedT) && parsedT > 0 ? Math.floor(parsedT) : undefined;
  const rawTab = params.get('tab') as LessonLaunchTab | null;
  const videoTabParam: LessonLaunchTab =
    rawTab && VALID_LESSON_TABS.includes(rawTab) ? rawTab : 'segments';

  const router = useRouter();
  const [spaces, setSpaces] = useState<StudySpaceData[]>([]);
  const [extraPanel, setExtraPanel] = useState<'none' | 'demo' | 'trimmer' | 'workflow'>('none');
  const [inlineVideoId, setInlineVideoId] = useState(videoParam);
  const [inlineVideoTab, setInlineVideoTab] = useState<LessonLaunchTab>(videoTabParam);
  const [inlineSeekSeconds, setInlineSeekSeconds] = useState<number | undefined>(seekParam);

  useEffect(() => {
    setInlineVideoId(videoParam);
    setInlineVideoTab(videoTabParam);
    setInlineSeekSeconds(seekParam);
  }, [videoParam, videoTabParam, seekParam]);

  function openVideo(videoId: string, tab: LessonLaunchTab = 'segments', t?: number) {
    setInlineVideoId(videoId);
    setInlineVideoTab(tab);
    setInlineSeekSeconds(t);
    setExtraPanel('none');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('video', videoId);
      if (tab !== 'segments') url.searchParams.set('tab', tab);
      else url.searchParams.delete('tab');
      if (typeof t === 'number' && t > 0) url.searchParams.set('t', String(Math.floor(t)));
      else url.searchParams.delete('t');
      window.history.replaceState({}, '', url.pathname + url.search);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function closeVideo() {
    setInlineVideoId('');
    setInlineVideoTab('segments');
    setInlineSeekSeconds(undefined);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('video');
      url.searchParams.delete('tab');
      url.searchParams.delete('t');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  }

  return (
    <div className="s-hub space-y-6">
      <div className="s-heading">
        <div>
          <span className="s-label">Study library</span>
          <h1>Notebook Studio</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="s-chip m-0"
            aria-pressed={extraPanel === 'demo'}
            onClick={() => setExtraPanel((p) => (p === 'demo' ? 'none' : 'demo'))}
          >
            <MonitorPlay size={14} className="inline mr-1" /> Live Demo
          </button>
          <button
            type="button"
            className="s-chip m-0"
            aria-pressed={inlineVideoId ? false : extraPanel === 'trimmer'}
            onClick={() => {
              if (inlineVideoId) {
                document
                  .getElementById('prism-hero-trimmer')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                return;
              }
              setExtraPanel((p) => (p === 'trimmer' ? 'none' : 'trimmer'));
            }}
          >
            <Scissors size={14} className="inline mr-1" /> Trim Link &amp; Quizzes
          </button>
          <button
            type="button"
            className="s-chip m-0"
            aria-pressed={extraPanel === 'workflow'}
            onClick={() => setExtraPanel((p) => (p === 'workflow' ? 'none' : 'workflow'))}
          >
            <Workflow size={14} className="inline mr-1" /> Workflows
          </button>
        </div>
      </div>

      {(id || review) && !inlineVideoId && (
        <div className="mb-2">
          <Link href="/notebook" className="s-chip inline-flex items-center gap-1">
            ← All lessons
          </Link>
        </div>
      )}

      {inlineVideoId ? (
        <InlineLessonWorkspace
          initialVideoId={inlineVideoId}
          initialTab={inlineVideoTab}
          initialSeekSeconds={inlineSeekSeconds}
          onVideoChange={(nextId) => openVideo(nextId, 'segments')}
          onClose={closeVideo}
          backHref="/notebook"
        />
      ) : (
        <EmbeddedNotebookStudio
          activeId={id}
          onSelectId={(nextId) => router.push('/notebook?id=' + nextId)}
          spaces={spaces}
          onSpacesChange={setSpaces}
          emptyHint={<></>}
        />
      )}

      {extraPanel === 'demo' && (
        <div className="rounded-2xl border border-[#111218] bg-[var(--surface)] p-5">
          <InteractiveLessonDemo />
        </div>
      )}

      {extraPanel === 'trimmer' && !inlineVideoId && (
        <VideoTrimmerQuizStudio
          spaces={spaces}
          activeNotebookId={id}
          onOpenVideo={(vid) => openVideo(vid, 'segments')}
        />
      )}

      {extraPanel === 'workflow' && <WorkflowDiagrams />}

      {!id && !inlineVideoId && (review ? <Review onOpenVideo={(vid) => openVideo(vid, 'segments')} /> : <Lessons onOpenVideo={openVideo} />)}
    </div>
  );
}

export default function Notebook() {
  return (
    <Suspense fallback="Opening library…">
      <Library />
    </Suspense>
  );
}
