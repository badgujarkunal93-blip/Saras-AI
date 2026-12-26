import MagicBento from '@/components/bits/MagicBento';
import { StudyChart } from '@/components/workspace/StudyVisuals';
import { PinBoard } from '@/components/workspace/PinBoard';
import { labs } from '@/lib/practiceLabs';
import { headers } from 'next/headers';
import Link from 'next/link';
import { db } from '@/lib/db';
import {
  getConceptsForPlanning,
  sortConceptsWithPrerequisites,
} from '@/lib/services/examPlanner';
import { ArrowDown } from 'lucide-react';
type Search = {
  goal?: string;
  level?: string;
  minutes?: string;
  date?: string;
};
export default async function Roadmap({
  searchParams: p,
}: {
  searchParams: Search;
}) {
  const id = headers().get('x-saras-learner');
  if (!id) throw Error('Session required');
  let topics: { name: string; id: string }[] = [];
  const path = new Set<string>();
  const today = new Date().toISOString().slice(0, 10);
  const minutes = Math.max(
    10,
    Math.min(480, Math.round(Number(p.minutes) || 30)),
  );
  const level = ['Beginner', 'Intermediate', 'Advanced'].includes(p.level || '')
    ? p.level
    : 'Beginner';
  const end =
    p.date &&
    /^\d{4}-\d{2}-\d{2}$/.test(p.date) &&
    Number.isFinite(Date.parse(p.date))
      ? p.date
      : '';
  const days = end
    ? Math.floor((Date.parse(end) - Date.parse(today)) / 86400000) + 1
    : 0;
  let steps: ReturnType<typeof sortConceptsWithPrerequisites> = [];
  try {
    topics = await db.concept.findMany({
      select: { name: true, id: true },
      orderBy: { name: 'asc' },
    });
    const goal = topics.find((t) => t.id === p.goal);
    if (goal) {
      const edges = await db.conceptRelationship.findMany({
        where: { relationship_type: 'prerequisite' },
      });
      const queue = [goal.id];
      while (queue.length) {
        const current = queue.pop()!;
        if (path.has(current)) continue;
        path.add(current);
        for (const edge of edges)
          if (edge.target_concept_id === current)
            queue.push(edge.source_concept_id);
      }
    }
    steps = sortConceptsWithPrerequisites(
      await getConceptsForPlanning(Array.from(path), id),
    );
  } catch (dbErr) {
    console.warn(
      '[Roadmap SSR] Database fallback active:',
      dbErr instanceof Error ? dbErr.message : dbErr,
    );
  }
  const goal = topics.find((t) => t.id === p.goal);
  let spent = 0;
  const plan = steps.map(({ concept }) => {
    const c = concept!;
    const duration =
      c.status === 'strong'
        ? 5
        : (level === 'Beginner' ? 45 : level === 'Intermediate' ? 30 : 20) +
          (c.status === 'weak' ? 20 : 0);
    const day = Math.floor(spent / minutes) + 1;
    spent += duration;
    return { ...c, duration, day };
  });
  return (
    <>
      <div className="s-heading">
        <div>
          <div className="s-label">Learning paths</div>
          <h1>Build a roadmap</h1>
        </div>
        <Link className="s-btn" href="/knowledge">
          Knowledge map ↗
        </Link>
      </div>
      <section>
        {topics.length ? (
          <form className="flex flex-wrap items-end gap-4">
            <label>
              Learning goal
              <br />
              <select name="goal" defaultValue={goal?.id}>
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Skill level
              <br />
              <select name="level" defaultValue={level}>
                {['Beginner', 'Intermediate', 'Advanced'].map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <label>
              Daily minutes
              <br />
              <input
                type="number"
                required
                min={10}
                max={480}
                name="minutes"
                defaultValue={minutes}
              />
            </label>
            <label>
              Finish by
              <br />
              <input
                type="date"
                min={today}
                required
                name="date"
                defaultValue={end}
              />
            </label>
            <button className="s-btn lime">Plan my path</button>
          </form>
        ) : (
          <Link href="/notebook">
            Import a lesson with concepts to generate your first path ↗
          </Link>
        )}
      </section>
      {!goal && (
        <div id="practice" className="mt-8">
          <div className="s-label">Demo workspace · JavaScript</div>
          <h2>Arrays in one hour</h2>
          <MagicBento>
            <section className="wide">
              <h2>Practice path</h2>
              <p>
                Start with a working solution. Run the tests, change the code
                and compare the results.
              </p>
              {labs.map((lab, i) => (
                <Link
                  key={lab.title}
                  href={'/lab?exercise=' + (i + 1)}
                  className="s-row"
                >
                  {i + 1}. {lab.title} · {lab.minutes} min ↗
                </Link>
              ))}
            </section>
            <section>
              <h2>Practice minutes</h2>
              <StudyChart
                label="Practice minutes"
                data={labs.map((lab, i) => ({
                  label: 'Lab ' + (i + 1),
                  value: lab.minutes,
                }))}
              />
            </section>
          </MagicBento>
        </div>
      )}
      {goal && (
        <>
          <h2>
            {goal.name} · {Math.ceil(spent / minutes)} study days
          </h2>
          <p>
            Estimated from your level and recorded practice. Strong topics get a
            short review. Weak ones get extra practice. Reopen this link after
            revision to recalculate.
          </p>
          {days > 0 && days * minutes < spent && (
            <p role="status">
              To finish by {end}, allow at least {Math.ceil(spent / days)}{' '}
              minutes per day.
            </p>
          )}
          {plan.map((c, i) => (
            <div key={c.id}>
              {i > 0 && <ArrowDown className="my-3 ml-6" />}
              <section>
                <span className="s-label">
                  Day {c.day} · {c.duration} min · {c.status}
                </span>
                <h2>{c.name}</h2>
                <p>{c.description}</p>
                {c.prerequisites.length > 0 && (
                  <p>
                    Requires{' '}
                    {topics
                      .filter((t) => c.prerequisites.includes(t.id))
                      .map((t) => t.name)
                      .join(', ')}
                  </p>
                )}
                <p>
                  Practice · Explain {c.name} from memory and work through one
                  example.
                </p>
                {c.video_segments.slice(0, 2).map((v) => (
                  <Link
                    className="s-row"
                    href={'/notebook?video=' + v.video_id}
                    key={v.segment_id}
                  >
                    {v.video_title} ↗
                  </Link>
                ))}
                <Link className="s-row" href="/revision">
                  Review concepts ↗
                </Link>
              </section>
            </div>
          ))}
        </>
      )}
      <div className="mt-5">
        <MagicBento>
          <PinBoard
            topic={goal?.name ?? 'JavaScript arrays'}
            prompt={
              goal
                ? 'Explain ' + goal.name + ' in your own words.'
                : 'What should each function return for an empty array?'
            }
          />
          <section>
            <h2>{goal ? 'Minutes per topic' : 'Study tools'}</h2>
            {goal && (
              <StudyChart
                label="Minutes per topic"
                data={plan.map((c, i) => ({
                  label: String(i + 1),
                  value: c.duration,
                }))}
              />
            )}
            <Link className="s-row" href="/notebook">
              Open Notebook Studio ↗
            </Link>
            <Link className="s-row" href="/lab">
              Coding lab ↗
            </Link>
          </section>
        </MagicBento>
      </div>
    </>
  );
}
