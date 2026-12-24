'use client';
import { Brand, Theme } from './Tools';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Search, Sparkles, Timer, RotateCcw } from 'lucide-react';
import { useState, useEffect } from 'react';
import { formatTime } from '@/lib/utils';

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <div className="s-work">
      <header>
        <div className="s-wrap flex items-center justify-between gap-4">
          <Brand />
          <nav>
            {['Dashboard', 'Notebook', 'Mistakes', 'Roadmap', 'Lab', 'Discover'].map((n) => (
              <Link
                key={n}
                aria-current={path === '/' + n.toLowerCase() ? 'page' : undefined}
                href={'/' + n.toLowerCase()}
              >
                {n}
              </Link>
            ))}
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
      <main className="s-wrap">{children}</main>
    </div>
  );
}
export function FocusClock() {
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
      <div className="s-clock">{seconds ? formatTime(seconds) : 'Time for a break'}</div>
      <div className="flex items-center gap-4">
        <button
          className="s-btn"
          disabled={!seconds}
          onClick={() => start(end ? 0 : Date.now() + seconds * 1000)}
        >
          {end ? 'Pause' : seconds === 1500 ? 'Start session' : 'Resume'}
        </button>
        <button
          aria-label="Reset timer"
          onClick={() => {
            set(1500);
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
      Manage study tasks ↗
    </button>
  );
}
