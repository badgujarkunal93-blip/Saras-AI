'use client';
import { useEffect, useState } from 'react';
import type { Mistake } from '@prisma/client';
import Link from 'next/link';
import { formatTime } from '@/lib/utils';
export default function Review({
  onOpenVideo,
}: {
  onOpenVideo?: (videoId: string) => void;
} = {}) {
  const [items, set] = useState<Mistake[]>(),
    [error, fail] = useState(false),
    [busy, save] = useState(false),
    [all, show] = useState(false);
  async function load() {
    fail(false);
    try {
      const response = await fetch('/api/mistakes');
      if (!response.ok) throw Error();
      set(await response.json());
    } catch {
      fail(true);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function review(id: string, remembered: boolean) {
    save(true);
    try {
      const res = await fetch('/api/mistakes', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, remembered }),
      });
      if (!res.ok) throw Error();
      await load();
    } catch {
      fail(true);
    } finally {
      save(false);
    }
  }
  const list = items?.filter((m) => all || +new Date(m.due) <= Date.now());
  return (
    <>
      <div className="s-heading">
        <div>
          <span className="s-label">Active recall</span>
          <h2>Checkpoint review</h2>
        </div>
        <button className="s-btn" onClick={() => show(!all)}>
          {all ? 'Due now' : 'All questions'}
        </button>
      </div>
      {error ? (
        <button onClick={load}>Couldn’t load reviews. Retry</button>
      ) : !list ? (
        'Loading…'
      ) : !list.length ? (
        <section>
          No questions {all ? 'saved' : 'due'}. Missed checkpoint answers appear here when you finish a
          quiz.{' '}
          <Link className="s-row" href="/notebook">
            Browse lessons ↗
          </Link>
        </section>
      ) : (
        <div className="s-grid">
          {list.map((m) => (
            <section key={m.id + String(m.due)}>
              <Link
                href={'/notebook?video=' + m.video_id}
                onClick={(e) => {
                  if (onOpenVideo) {
                    e.preventDefault();
                    onOpenVideo(m.video_id);
                  }
                }}
                className="s-label"
              >
                {formatTime(m.start_seconds)} · {m.topic} ↗
              </Link>
              <h2>{m.question}</h2>
              <p>Previous answer · {m.answer}</p>
              <p>Due {new Date(m.due).toLocaleDateString()}</p>
              <details>
                <summary>Reveal answer</summary>
                <strong>{m.correct}</strong>
                <p>{m.explanation}</p>
                <div className="flex gap-3">
                  <button disabled={busy} onClick={() => review(m.id, false)}>
                    Again
                  </button>
                  <button className="s-btn lime" disabled={busy} onClick={() => review(m.id, true)}>
                    Remembered
                  </button>
                </div>
              </details>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
