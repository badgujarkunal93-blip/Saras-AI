import { previewKey } from '@/lib/preview.generated';
import { TodaysPlan } from '@/components/dashboard/TodaysPlan';
import CountUp from '@/components/bits/CountUp';
import MagicBento from '@/components/bits/MagicBento';
import {redirectStudio} from '@/components/dashboard/DashboardStudioHub';
import { Progress, QuickTools, Trend } from '@/components/dashboard/Interactions';

import { OpenDashboardVideoButton } from '@/components/dashboard/OpenDashboardVideoButton';
import { RecentNotebooksCard } from '@/components/dashboard/RecentNotebooksCard';
import { headers } from 'next/headers';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarDays,
  Brain,
  Flame,
  ListChecks,
  BookMarked,
  Network,
  Blocks,
  LayoutGrid,
  Play,
  Sparkles,
} from 'lucide-react';
import { FocusClock, Goals } from '@/components/workspace/Shell';
import { db } from '@/lib/db';
import { getVertexGdnaVideo } from '@/lib/data/vertexGdnaCourse';
export default async function Dashboard({searchParams}:{searchParams:Record<string,string|string[]|undefined>}) {
  redirectStudio(searchParams);
  const user_id = headers().get('x-saras-learner');
  if (!user_id) throw new Error('Missing session');
  const where = { user_id };
  let profile: { name: string | null } | null = null;
  let history: {
    video_id: string;
    last_watched_at: Date;
    current_segment_index: number;
    completed_segment_ids: string;
    video: { title: string; youtube_video_id: string; _count: { segments: number } };
  }[] = [];
  let exams: { id: string; name: string; exam_date: Date }[] = [];
  let due = 0;
  let tasks: { id: string; label: string; done: boolean }[] = [];
  let weak: { id: string; mastery_score: number; concept: { name: string } }[] = [];
  let projects: { id: string; project_idea: { video_id: string; title: string } }[] = [];
  let activity: { answered_at: Date | null }[] = [];
  let pending = 0;
  let cardTotal = 0;
  let chapters: { title: string; start_seconds: number; end_seconds: number }[] = [];

  try {
    [profile, history, exams, due, tasks, weak, projects, activity] = await Promise.all([
      db.userProfile.findUnique({ where }),
      db.userVideoProgress.findMany({
        where,
        orderBy: { last_watched_at: 'desc' },
        include: {
          video: {
            select: { title: true, youtube_video_id: true, _count: { select: { segments: true } } },
          },
        },
      }),
      db.exam.findMany({
        where: {
          user_id,
          status: 'active',
          exam_date: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        },
        orderBy: { exam_date: 'asc' },
        take: 3,
      }),
      db.mistake.count({ where: { user_id, due: { lte: new Date() } } }),
      db.task.findMany({
        where,
        select: { id: true, label: true, done: true },
        take: 3,
        orderBy: [{ done: 'asc' }, { created_at: 'desc' }],
      }),
      db.userConceptMastery.findMany({
        where: { user_id, wrong_count: { gt: 0 } },
        orderBy: { mastery_score: 'asc' },
        include: { concept: true },
        take: 3,
      }),
      db.userProject.findMany({
        where: { user_id, status: 'in_progress' },
        include: { project_idea: true },
        take: 3,
      }),
      db.revisionSessionItem.findMany({
        where: { session: { user_id }, answered_at: { not: null } },
        select: { answered_at: true },
      }),
    ]);
    const { deck } = await import('@/lib/services/deck');
    const visited = new Set(history.map(h => h.video_id));
    const cards = (await deck(user_id)).filter(c => visited.has(c.video_id));
    cardTotal = cards.length;
    pending = cards.filter(c => !c.mastered).length;
    const currentVideo = history[0];
    const courseVideo = currentVideo && getVertexGdnaVideo(currentVideo.video.youtube_video_id);
    chapters =
      courseVideo?.segments ??
      (currentVideo
        ? await db.segment.findMany({
            where: { video_id: currentVideo.video_id },
            orderBy: { order_index: 'asc' },
            select: { title: true, start_seconds: true, end_seconds: true },
          })
        : []);
  } catch (dbErr) {
    console.warn('[Dashboard SSR] Database fallback active:', dbErr instanceof Error ? dbErr.message : dbErr);
  }

  const events = [...activity.map((a) => a.answered_at!), ...history.map((h) => h.last_watched_at)].map(
    (d) => d.toISOString().slice(0, 10),
  );
  const day = (n: number) => new Date(Date.now() - 86400000 * n).toISOString().slice(0, 10);
  const dates = new Set(events);
  const trend = Array.from({ length: 28 }, (_, i) => {
    const date = day(27 - i);
    return { label: date.slice(5), value: events.filter((d) => d === date).length };
  });
  let streak = 0;
  const offset = dates.has(day(0)) ? 0 : 1;
  while (dates.has(day(streak + offset))) streak++;
  const current = history[0];
  const course = current && getVertexGdnaVideo(current.video.youtube_video_id);
  const total = course?.segments.length ?? current?.video._count.segments ?? 0;
  const completed = current ? JSON.parse(current.completed_segment_ids).length : 0;
  return (
    <>
      <div className="s-heading dashboard-title">
        <div>
          <div className="s-label">
            {previewKey ? 'Temporary demo · Use sample data only' : user_id.startsWith('guest:') ? 'Guest workspace · This browser' : 'My workspace'}
          </div>
          <h1>{profile?.name ? 'Welcome, ' + profile.name : 'Your study dashboard'}</h1>
        </div>
        <Link href="/notebook" className="s-btn lime">
          Open Notebook Studio <ArrowRight aria-hidden size={18} />
        </Link>
      </div>
      <MagicBento>
        <section className={current ? 'wide' : 'wide mb-start'}>
          {!current && (
            <div className="mb-lecture-art" aria-hidden="true">
              <div><Play fill="currentColor" size={34} /></div>
              <Sparkles size={30} />
            </div>
          )}
          <div className="s-label">{current ? 'Course history' : 'Start learning'}</div>
          <h2>{current?.video.title || 'Create a lesson from your video'}</h2>
          <p>
            {current
              ? `${completed} of ${total} checkpoints cleared`
              : 'Paste a YouTube link to study in short chapters.'}
          </p>
          {current && (
            <Progress
              chapters={chapters}
              index={current.current_segment_index}
              done={completed >= total}
            />
          )}
          {current?<OpenDashboardVideoButton videoId={course?.id||current.video_id}>Resume course <ArrowRight size={16}/></OpenDashboardVideoButton>:<Link className="s-btn" href="/notebook?kind=video">New video notebook</Link>}
        </section>
        <section>
          <h2>
            <ListChecks /> Today’s plan
          </h2>
          <TodaysPlan initial={tasks} />
          <Goals />
        </section>
        <section>
          <h2>
            <Flame aria-hidden /> <span><CountUp to={streak} /> day streak</span>
          </h2>
          <Trend data={trend} />
          <p className="mt-3 text-xs">Daily counts include the latest visit per lesson and revision answers (UTC).</p>
        </section>
        <FocusClock />
        <section>
          <h2><LayoutGrid aria-hidden /> Quick access</h2>
          <QuickTools />
        </section>
        <section>
          <h2>
            <Brain /> Active recall
          </h2>
          <div className="recall-stats">
            <div className="mastery-ring" aria-hidden style={{ backgroundImage:
              'conic-gradient(var(--accent) ' + (cardTotal ? 100 * (cardTotal - pending) / cardTotal : 0) + '%, var(--line) 0)' }}>
              <strong>{cardTotal ? Math.round(100 * (cardTotal - pending) / cardTotal) + '%' : '—'}</strong>
            </div>
            <div>
              <strong>{cardTotal ? (cardTotal - pending) + ' of ' + cardTotal + ' cards mastered' : 'No lesson cards yet'}</strong>
              <p><CountUp to={due} /> missed questions due for review</p>
            </div>
          </div>
          <Link className="s-row primary-action" href="/notebook?view=review">
            Review questions
          </Link>
          <Link className="s-row" href="/flashcards">
            <CountUp to={pending} /> pending lesson cards
          </Link>
        </section>
        <RecentNotebooksCard />
        <section>
          <h2>
            <CalendarDays /> Upcoming exams
          </h2>
          {!exams.length && <p>No exams scheduled. Add a date to plan your revision.</p>}
          {exams.map((e) => (
            <p key={e.id}>
              <time dateTime={e.exam_date.toISOString()}>{e.exam_date.toISOString().slice(0, 10)}</time> {e.name}
            </p>
          ))}
          <Link className="s-row primary-action" href="/exam">
            Plan exam prep
          </Link>
        </section>
        <section>
          <h2>
            <Network /> Weak concepts
          </h2>
          {weak.length ? (
            weak.map((w) => (
              <p key={w.id}>
                {w.concept.name} · {w.mastery_score}%
                <progress className="study-meter" aria-label={w.concept.name + ' mastery'} value={w.mastery_score} max={100} />
              </p>
            ))
          ) : (
            <p>No missed concepts recorded yet.</p>
          )}
          <Link className="s-row primary-action" href="/revision">
            Start revision
          </Link>
        </section>
        <section>
          <h2>
            <Blocks /> Projects
          </h2>
          <Link className="s-row" href="/roadmap">
            Build a roadmap
          </Link>
          <Link className="s-row" href="/lab">
            Coding lab
          </Link>
          <Link className="s-row" href="/roadmap#practice">Demo workspace · Arrays</Link>
          {projects.length ? (
            projects.map((p) => (
              <OpenDashboardVideoButton
                key={p.id}
                videoId={p.project_idea.video_id}
                lessonTab="projects"
                className="s-row"
              >
                {p.project_idea.title}
              </OpenDashboardVideoButton>
            ))
          ) : (
            <p>Start a project from a lecture.</p>
          )}
        </section>
        <section>
          <h2>
            <BookMarked /> More learning
          </h2>
          <Link href="/notebook" className="s-row">All notebooks</Link>
          <Link href="/course/vertex-gdna" className="s-row">
            Vertex GDNA Specialization
          </Link>
          <Link href="/knowledge" className="s-row">
            Knowledge map
          </Link>
        </section>
      </MagicBento>
    </>
  );
}
