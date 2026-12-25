'use client';

import Link from 'next/link';
import Review from './Review';
import Lessons from './Lessons';
import { Suspense, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { MonitorPlay, Scissors, Workflow } from 'lucide-react';
import { EmbeddedNotebookStudio } from '@/components/notebook/EmbeddedNotebookStudio';
import { InteractiveLessonDemo } from '@/components/demo/InteractiveLessonDemo';
import { VideoTrimmerQuizStudio } from '@/components/dashboard/VideoTrimmerQuizStudio';
import { WorkflowDiagrams } from '@/components/workflow/WorkflowDiagrams';
import type { StudySpaceData } from '@/components/study/NotebookLMWorkspace';

function Library() {
  const params = useSearchParams();
  const id = params.get('id') || '';
  const review = params.get('view') === 'review';
  const router = useRouter();
  const [spaces, setSpaces] = useState<StudySpaceData[]>([]);
  const [extraPanel, setExtraPanel] = useState<'none' | 'demo' | 'trimmer' | 'workflow'>('none');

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
            aria-pressed={extraPanel === 'trimmer'}
            onClick={() => setExtraPanel((p) => (p === 'trimmer' ? 'none' : 'trimmer'))}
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

      {(id || review) && (
        <div className="mb-2">
          <Link href="/notebook" className="s-chip inline-flex items-center gap-1">
            ← All lessons
          </Link>
        </div>
      )}

      <EmbeddedNotebookStudio
        activeId={id}
        onSelectId={(nextId) => router.push('/notebook?id=' + nextId)}
        spaces={spaces}
        onSpacesChange={setSpaces}
        emptyHint={<></>}
      />

      {extraPanel === 'demo' && (
        <div className="rounded-2xl border border-[#111218] bg-[var(--surface)] p-5">
          <InteractiveLessonDemo />
        </div>
      )}

      {extraPanel === 'trimmer' && (
        <VideoTrimmerQuizStudio spaces={spaces} activeNotebookId={id} />
      )}

      {extraPanel === 'workflow' && <WorkflowDiagrams />}

      {!id && (review ? <Review /> : <Lessons />)}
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
