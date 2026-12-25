import { Progress, QuickTools, Trend } from '@/components/dashboard/Interactions';
import { DashboardStudioHub } from '@/components/dashboard/DashboardStudioHub';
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
} from 'lucide-react';
import { FocusClock, Goals } from '@/components/workspace/Shell';
import { db } from '@/lib/db';
import { getVertexGdnaVideo } from '@/lib/data/vertexGdnaCourse';
export default async function Dashboard() {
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
  let notes: { id: string; title: string }[] = [];
  let allSpaces: { id: string; title: string; description: string | null; is_shared: boolean }[] = [];
  let exams: { id: string; name: string; exam_date: Date }[] = [];
  let due = 0;
  let tasks: { id: string; label: string }[] = [];
  let weak: { id: string; mastery_score: number; concept: { name: string } }[] = [];
  let projects: { id: string; project_idea: { video_id: string; title: string } }[] = [];
  let activity: { answered_at: Date | null }[] = [];
  let pending = 0;
  let chapters: { title: string; start_seconds: number; end_seconds: number }[] = [];

  try {
    [profile, history, notes, allSpaces, exams, due, tasks, weak, projects, activity] = await Promise.all([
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
      db.studySpace.findMany({ where, take: 4, orderBy: { updated_at: 'desc' } }),
      db.studySpace.findMany({
        where: { OR: [{ user_id }, { is_shared: true }] },
        orderBy: { updated_at: 'desc' },
        include: { _count: { select: { sources: true, notes: true } } },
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
      db.task.findMany({ where: { user_id, done: false }, take: 3, orderBy: { created_at: 'desc' } }),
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
    pending = (await deck(user_id)).filter(
      (c) => !c.mastered && history.some((h) => h.video_id === c.video_id),
    ).length;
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
      <div className="s-heading">
        <div>
          <div className="s-label">
            {user_id.startsWith('guest:') ? 'Guest workspace · This browser' : 'My workspace'}
          </div>
          <h1>{profile?.name ? 'Welcome, ' + profile.name : 'Your study dashboard'}</h1>
        </div>
        <a href="#dashboard-studio-hub" className="s-btn lime">
          + Trim Video &amp; Notebook
        </a>
      </div>
      <div className="s-grid">
        <section className="wide">
          <div className="s-label">{current ? 'Continue learning' : 'Recommended first lesson'}</div>
          <h2>{current?.video.title || 'How neural networks work'}</h2>
          <p>
            {current
              ? `${completed} of ${total} checkpoints cleared`
              : 'Explore the first chapter of the Vertex GDNA course.'}
          </p>
          {current && (
            <Progress
              chapters={chapters}
              index={current.current_segment_index}
              done={completed >= total}
            />
          )}
          <OpenDashboardVideoButton
            videoId={course?.id || current?.video_id || 'aircAruvnKk'}
            className="s-btn"
          >
            {current ? 'Resume lesson' : 'Start lesson'} <ArrowRight size={16} />
          </OpenDashboardVideoButton>
        </section>
        <section>
          <h2>
            <ListChecks /> Today’s plan
          </h2>
          {tasks.length ? (
            tasks.map((t) => <p key={t.id}>○ {t.label}</p>)
          ) : (
            <p>Add a task to plan your study time.</p>
          )}
          <Goals />
        </section>
        <section>
          <h2>
            <Flame /> {streak} day streak
          </h2>
          <Trend data={trend} />
          <p className="mt-3 text-xs">28 days · Latest visit per lesson and revision answers (UTC)</p>
        </section>
        <FocusClock />
        <section>
          <h2>Quick access</h2>
          <QuickTools />
        </section>
        <section>
          <h2>
            <Brain /> Active recall
          </h2>
          <p>{due} missed questions due for review</p>
          <Link className="s-row" href="/notebook?view=review">
            Review questions ↗
          </Link>
          <Link className="s-row" href="/flashcards">
            {pending} pending lesson cards ↗
          </Link>
        </section>
        <RecentNotebooksCard notes={notes.map((n) => ({ id: n.id, title: n.title }))} />
        <section>
          <h2>
            <CalendarDays /> Upcoming exams
          </h2>
          {exams.map((e) => (
            <p key={e.id}>
              {e.name} · {e.exam_date.toISOString().slice(0, 10)}
            </p>
          ))}
          <Link className="s-row" href="/exam">
            Plan exam prep ↗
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
              </p>
            ))
          ) : (
            <p>No missed concepts recorded yet.</p>
          )}
          <Link className="s-row" href="/revision">
            Start revision ↗
          </Link>
        </section>
        <section>
          <h2>
            <Blocks /> Projects
          </h2>
          <Link className="s-row" href="/roadmap">
            Build a roadmap ↗
          </Link>
          <Link className="s-row" href="/lab">
            Coding lab ↗
          </Link>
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
          <a href="#dashboard-studio-hub" className="s-row">
            Embedded Notebook &amp; Demo ↓
          </a>
          <Link href="/course/vertex-gdna" className="s-row">
            Vertex GDNA Specialization ↗
          </Link>
          <Link href="/knowledge" className="s-row">
            Knowledge map ↗
          </Link>
        </section>
      </div>
      <DashboardStudioHub
        initialSpaces={allSpaces.map((s) => ({
          id: s.id,
          title: s.title,
          description: s.description,
          is_shared: s.is_shared,
          sources: [],
          conversations: [],
          notes: [],
        }))}
      />
    </>
  );
}
