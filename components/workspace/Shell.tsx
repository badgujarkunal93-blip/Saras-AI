'use client';
import { Brand, Theme } from './Tools';
import { usePathname, useRouter } from 'next/navigation';
import RubberSegment from '../bits/RubberSegment';
import { LetterGlitchBackdrop } from '../bits/LetterGlitchBackdrop';
import { DurationWheel } from '../dashboard/Interactions';
import { Button } from '../ui/button';
import {
  Search,
  Sparkles,
  Timer,
  RotateCcw,
  LayoutDashboard,
  NotebookPen,
  Route,
  Code2,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { formatTime } from '@/lib/utils';

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const icons = {
    Dashboard: LayoutDashboard,
    Notebook: NotebookPen,
    Roadmap: Route,
    Lab: Code2,
  };
  const items = Object.entries(icons).map(([name, Icon]) => ({
    label: (
      <>
        <Icon aria-hidden size={17} />
        <span className="sr-only sm:not-sr-only">{name}</span>
      </>
    ),
    value: '/' + name.toLowerCase(),
  }));
  return (
    <div className="s-work relative">
      <LetterGlitchBackdrop />
      <header className="relative z-10">
        <div className="s-wrap flex items-center justify-between gap-4">
          <Brand />
          <nav>
            <RubberSegment
              items={items}
              value={path.startsWith('/video/') ? '/notebook' : path}
              onChange={(url: string) => router.push(url)}
              size="md"
              equalSlots={false}
              trackColor="var(--paper)"
              textColor="var(--text)"
              thumbColor="#b8ff3d"
              aria-label="Workspace"
            />
          </nav>
          <div className="flex items-center gap-3">
            <Theme />
            <button
              aria-label="Search workspace"
              onClick={() => window.dispatchEvent(new Event('saras-search'))}
            >
              <Search size={20} />
            </button>
            <button
              className="s-btn lime"
              onClick={() => window.dispatchEvent(new Event('open-chat-drawer'))}
            >
              <Sparkles size={16} /> Ask Saras
            </button>
          </div>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="s-wrap relative z-10">{children}</main>
    </div>
  );
}
export function FocusClock() {
  const [minutes, setMinutes] = useState(25);
  const [seconds, set] = useState(1500),
    [end, start] = useState(0);
  useEffect(() => {
    if (!end) return;
    function update() {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      set(left);
      if (!left) start(0);
    }
    const timer = setInterval(update, 500);
    return () => clearInterval(timer);
  }, [end]);
  return (
    <section>
      <h2>
        <Timer /> Focus timer
      </h2>
      <p>Camera-free study session</p>
      {!end && (
        <details className="mt-3">
          <summary className="cursor-pointer">Set duration · {minutes} min</summary>
          <DurationWheel
            minutes={minutes}
            onChange={(n) => {
              setMinutes(n);
              set(n * 60);
            }}
          />
        </details>
      )}
      <div className="s-clock">{seconds ? formatTime(seconds) : 'Time for a break'}</div>
      <progress className="study-meter" aria-label="Focus time elapsed" value={minutes * 60 - seconds} max={minutes * 60} />
      <div className="flex items-center gap-4">
        <Button
          className="s-btn"
          disabled={!seconds}
          onClick={() => start(end ? 0 : Date.now() + seconds * 1000)}
        >
          {end ? 'Pause' : seconds === minutes * 60 ? 'Start session' : 'Resume'}
        </Button>
        <button
          aria-label="Reset timer"
          onClick={() => {
            set(minutes * 60);
            start(0);
          }}
        >
          <RotateCcw size={18} />
        </button>
      </div>
    </section>
  );
}
export function Goals() {
  return (
    <button className="s-row" onClick={() => window.dispatchEvent(new Event('open-tasks-panel'))}>
      Manage study tasks
    </button>
  );
}
