'use client';
import {requestLesson} from '@/components/notebook/LessonChoice';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Brain, Play, Sparkles } from 'lucide-react';
import { CURATED_LESSONS, TOPIC_CATEGORIES, QUICK_PRACTICE_DECKS } from '@/lib/data/curatedLessons';
import { getAllVertexGdnaVideos, getVertexGdnaVideo } from '@/lib/data/vertexGdnaCourse';
import { extractYouTubeId, formatTime } from '@/lib/utils';
import RubberSegment from '@/components/bits/RubberSegment';

type Video = {
  id: string;
  youtube_video_id: string;
  title: string;
  channel: string;
  segments: { id: string }[];
  progress: { last_watched_at: string; completed_segment_ids: string }[];
};

const course = getAllVertexGdnaVideos();
const tabs = ['Lessons', 'Vertex GDNA', 'History', 'Practice'];

export type LessonLaunchTab = 'segments' | 'notes' | 'flashcards' | 'quiz_bank' | 'projects';

export default function Lessons({
  onOpenVideo,
}: {
  onOpenVideo?: (videoId: string, tab?: LessonLaunchTab) => void;
} = {}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState(tabs[0]);
  const [category, setCategory] = useState(TOPIC_CATEGORIES[0]);
  const [status, setStatus] = useState('All');
  const [history, setHistory] = useState<Video[]>();
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/videos', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const { videos }: { videos: Video[] } = await res.json();
        setHistory(
          videos
            .filter((v) => v.progress.length)
            .sort((a, b) => b.progress[0].last_watched_at.localeCompare(a.progress[0].last_watched_at)),
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);
  const text = query.trim();
  const id = extractYouTubeId(text);
  const matches = (value: string) => !text || value.toLowerCase().includes(text.toLowerCase());
  const lessons = CURATED_LESSONS.filter(
    (l) =>
      (category === TOPIC_CATEGORIES[0] || l.category === category) &&
      matches([l.title, l.creator, l.category, l.categoryTag, l.summary].join(' ')),
  );
  const chapters = course.filter((v) => matches(v.title + ' ' + v.channel));
  const recent = (history ?? []).map((v) => {
    const total = getVertexGdnaVideo(v.youtube_video_id)?.segments.length ?? v.segments.length;
    const done = JSON.parse(v.progress[0].completed_segment_ids).length;
    return { ...v, total, done, complete: total > 0 && done >= total };
  });
  const filtered = recent.filter(
    (v) =>
      matches(v.title + ' ' + v.channel) &&
      (status === 'All' || v.complete === (status === 'Completed')),
  );
  const decks = QUICK_PRACTICE_DECKS.filter((d) => matches(d.topic));
  const resume = recent.find((v) => !v.complete);
  function openLesson(videoId: string, nextTab: LessonLaunchTab = 'segments') {
    if (onOpenVideo) {
      onOpenVideo(videoId, nextTab);
      return;
    }
    router.push(
      '/notebook?video=' +
        encodeURIComponent(videoId) +
        (nextTab !== 'segments' ? '&tab=' + nextTab : ''),
    );
  }
  async function start(videoId: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/videos/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          youtubeUrl: 'https://www.youtube.com/watch?v=' + videoId,
          source: 'manual',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.video?.id) throw Error(data.error || 'Could not open this video.');
      openLesson(data.video.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not import this video. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  function ask(prompt = 'Help me study this topic: ' + text) {
    window.dispatchEvent(new Event('open-chat-drawer'));
    window.dispatchEvent(new CustomEvent('open-learnly-ai', { detail: { prompt } }));
  }
  function practice(deck: (typeof QUICK_PRACTICE_DECKS)[number]) {
    ask(`Quiz me on ${deck.topic} with ${deck.questionCount} questions, one at a time.`);
  }
  const empty = (
    <p className="py-4">
      No matches here.{' '}
      {text && (
        <button className="font-bold" onClick={() => ask()}>
          Ask Saras about “{text}” ↗
        </button>
      )}
    </p>
  );
  return (
    <>
      <div className="s-grid lesson-home">
        <section className="wide">
          <span className="s-label">Start a lesson</span>
          <h2>What do you want to learn?</h2>
          <p>Search by topic or paste a YouTube link to create chapters and quizzes.</p>
          <form
            className="flex flex-wrap gap-2 mt-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!text) return;
              if (id && (id !== text || !lessons.length)) return requestLesson(text);
              if (/^https?:|youtu\.be|youtube\.com/i.test(text))
                return setError('Please enter a valid YouTube video link.');
              if (tab === 'Lessons' && lessons.length) return void start(lessons[0].youtubeId);
              if (tab === 'History' && filtered.length) return openLesson(filtered[0].id);
              if (tab === 'Vertex GDNA' && chapters.length)
                return openLesson(chapters[0].id);
              if (tab === 'Practice' && decks.length) return practice(decks[0]);
              ask();
            }}
          >
            <input
              type="search"
              data-lesson-url aria-label="Topic or YouTube link"
              placeholder="Topic or YouTube link"
              className="flex-1 basis-48"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setError('');
              }}
            />
            <button className="s-btn" disabled={busy || !text}>
              {busy ? 'Opening…' : 'Start'} <ArrowRight size={16} />
            </button>
          </form>
          {resume && (
            <button
              type="button"
              className="s-row mt-4"
              onClick={() => openLesson(resume.id)}
            >
              Continue · {resume.title} ↗
            </button>
          )}
        </section>
        <section>
          <h2>
            <Brain /> Active recall
          </h2>
          <Link className="s-row" href="/notebook?view=review">
            Review missed questions ↗
          </Link>
          <Link className="s-row" href="/revision">
            Start revision ↗
          </Link>
          <Link className="s-row" href="/exam">
            Exam mode ↗
          </Link>
          <Link className="s-row" href="/focus">
            Deep focus ↗
          </Link>
        </section>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 mt-9 mb-5">
        <RubberSegment
          aria-label="Notebook resources"
          items={tabs}
          value={tab}
          onChange={setTab}
          size="md"
          equalSlots={false}
          trackColor="var(--surface)"
          textColor="var(--text)"
          thumbColor="#b8ff3d"
        />
        {tab === 'Lessons' && (
          <select
            aria-label="Topic category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {TOPIC_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        )}
        {tab === 'History' && (
          <select aria-label="Lesson status" value={status} onChange={(e) => setStatus(e.target.value)}>
            {['All', 'In progress', 'Completed'].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        )}
      </div>
      {error && (
        <p role="alert" className="mb-4">
          {error}
        </p>
      )}
      {tab === 'Lessons' &&
        (lessons.length ? (
          <div className="s-grid">
            {lessons.map((l) => (
              <section key={l.id} className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="rounded-full h-3 w-3" style={{ background: l.color }} />
                  <span className="s-label">
                    {l.categoryTag} · {l.duration}
                  </span>
                </div>
                <h2>{l.title}</h2>
                <p>{l.summary}</p>
                <div className="mt-auto pt-5">
                  <button
                    disabled={busy}
                    onClick={() => start(l.youtubeId)}
                    className="s-row flex items-center gap-2"
                  >
                    <Play size={15} /> {l.creator}
                  </button>
                </div>
              </section>
            ))}
          </div>
        ) : (
          empty
        ))}
      {tab === 'Vertex GDNA' && (
        <section>
          <h2>
            <BookOpen /> Vertex GDNA Course
          </h2>
          {chapters.length
            ? chapters.map((c) => (
                <button
                  type="button"
                  className="s-row"
                  key={c.id}
                  onClick={() => openLesson(c.id)}
                >
                  {c.title} · {formatTime(c.duration_seconds)} ↗
                </button>
              ))
            : empty}
        </section>
      )}
      {tab === 'History' && (
        <section>
          <h2>Lesson history</h2>
          {failed
            ? 'Unable to load study history.'
            : !history
              ? 'Loading…'
              : !history.length
                ? 'Lessons you start will appear here.'
                : filtered.length
                  ? filtered.map((v) => (
                      <div className="s-row flex justify-between gap-3 flex-wrap" key={v.id}>
                        <button
                          type="button"
                          className="text-left font-semibold hover:underline"
                          onClick={() => openLesson(v.id)}
                        >
                          {v.title} · {v.done}/{v.total} checkpoints ↗
                        </button>
                        <button
                          type="button"
                          className="text-left font-semibold hover:underline"
                          onClick={() => openLesson(v.id, 'projects')}
                        >
                          Build projects ↗
                        </button>
                      </div>
                    ))
                  : empty}
        </section>
      )}
      {tab === 'Practice' && (
        <section>
          <h2>
            <Sparkles /> Quick practice
          </h2>
          {decks.length
            ? decks.map((d) => (
                <button key={d.id} className="s-row" onClick={() => practice(d)}>
                  {d.topic} · {d.questionCount} questions ↗
                </button>
              ))
            : empty}
          <Link href="/flashcards" className="s-btn lime">
            Open flashcards
          </Link>
        </section>
      )}
    </>
  );
}
