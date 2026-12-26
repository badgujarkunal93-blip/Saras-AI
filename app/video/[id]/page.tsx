'use client';

import { Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { InlineLessonWorkspace } from '@/components/player/InlineLessonWorkspace';

type LessonTab = 'segments' | 'notes' | 'flashcards' | 'quiz_bank' | 'projects';

const VALID_TABS: LessonTab[] = ['segments', 'notes', 'flashcards', 'quiz_bank', 'projects'];

function VideoWorkspaceContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const videoId = (params?.id as string) || '';
  const tabParam = searchParams.get('tab') as LessonTab | null;
  const rawT = searchParams.get('t');
  const parsedT = rawT ? Number(rawT) : NaN;
  const initialSeekSeconds = Number.isFinite(parsedT) && parsedT > 0 ? Math.floor(parsedT) : undefined;
  const initialTab: LessonTab = tabParam && VALID_TABS.includes(tabParam) ? tabParam : 'segments';

  return (
    <div className="s-hub">
      <InlineLessonWorkspace
        initialVideoId={videoId}
        initialTab={initialTab}
        initialSeekSeconds={initialSeekSeconds}
        backHref="/notebook"
        onVideoChange={(nextId) => {
          if (typeof window !== 'undefined') {
            window.history.replaceState({}, '', `/video/${nextId}`);
          }
        }}
        onClose={() => router.push('/notebook')}
      />
    </div>
  );
}

export default function VideoPage() {
  return (
    <Suspense fallback={<div className="s-hub py-10 text-sm">Loading lesson studio…</div>}>
      <VideoWorkspaceContent />
    </Suspense>
  );
}
