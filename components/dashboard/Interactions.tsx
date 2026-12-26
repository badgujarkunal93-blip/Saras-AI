'use client';

import { useRouter } from 'next/navigation';
import { BookOpen, Code2, Layers, NotebookPen, Timer } from 'lucide-react';
import ChapterRail from '../bits/ChapterRail';
import TimeWheel from '../bits/TimeWheel';

export function DurationWheel({
  minutes,
  onChange,
}: {
  minutes: number;
  onChange: (n: number) => void;
}) {
  return (
    <TimeWheel
      ariaLabel="Duration in hours and minutes"
      format="24h"
      value={Math.floor(minutes / 60) + ':' + (minutes % 60)}
      visibleRows={3}
      rowHeight={32}
      fontSize={18}
      onChange={(time: string) => {
        const [h, m] = time.split(':').map(Number);
        onChange(Math.max(1, h * 60 + m));
      }}
    />
  );
}

export function Trend({ data }: { data: { label: string; value: number }[] }) {
  const active = data.filter(day => day.value > 0).length;
  return (
    <figure className="study-days">
      <figcaption><strong>Activity trend</strong><span>{active} / {data.length} days active</span></figcaption>
      {data.filter((_, i) => i % 7 === 0).map(({ label }, week) => (
        <div className="study-week" key={label}>
          <span>{label.replace('-', '/')}</span>
          {data.slice(week * 7, week * 7 + 7).map(({ label, value }) => (
            <span key={label} data-level={Math.min(value, 3)} title={label + ' · ' + value + ' events'}>
              <span className="sr-only">{label}, {value} events</span>
              <span aria-hidden>{value || '·'}</span>
            </span>
          ))}
        </div>
      ))}
    </figure>
  );
}

export function Progress({
  chapters,
  index,
  done,
}: {
  chapters: { title: string; start_seconds: number; end_seconds: number }[];
  index: number;
  done: boolean;
}) {
  if (!chapters.length) return null;
  const current = Math.min(Math.max(0, index), chapters.length - 1);
  const duration = chapters[chapters.length - 1].end_seconds;
  return (
    <div className="my-5">
      <div className="mb-2 text-sm font-semibold">
        {done ? 'Lesson complete' : 'Chapter ' + (current + 1) + ' · ' + chapters[current].title}
      </div>
      <ChapterRail
        chapters={chapters.map((c) => ({ title: c.title, start: c.start_seconds }))}
        duration={duration}
        value={done ? duration : chapters[current].start_seconds}
        disabled
        ariaLabel="Saved chapter position"
        surfaceColor="var(--surface)"
        inkColor="var(--text)"
        accentColor="#9678ff"
      />
    </div>
  );
}

const pins = [
  { id: '/notebook', title: 'Notebook', color: '#bdabff', icon: <NotebookPen size={18} /> },
  { id: '/flashcards', title: 'Flashcards', color: '#ffae86', icon: <Layers size={18} /> },
  { id: '/focus', title: 'Deep focus', color: '#b8ff3d', icon: <Timer size={18} /> },
  { id: '/lab', title: 'Coding lab', color: '#91caff', icon: <Code2 size={18} /> },
  { id: '/revision', title: 'Revision', color: '#ffd679', icon: <BookOpen size={18} /> },
];
export function QuickTools() {
  const router = useRouter();
  return (
    <div className="tool-links" role="group" aria-label="Quick access">
      {pins.map(({ id, color, icon, title }) => (
        <button key={id} onClick={() => router.push(id)}>
          <span aria-hidden style={{ background: color }}>{icon}</span>{title}
        </button>
      ))}
    </div>
  );
}
