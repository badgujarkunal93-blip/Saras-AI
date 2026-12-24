'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Monitor, Moon, Sun, Search, X } from 'lucide-react';
export function Brand() {
  return (
    <Link className="s-brand" href="/">
      <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden>
        <rect width="36" height="36" rx="11" fill="#b8ff3d" stroke="#111218" strokeWidth="2" />
        <path d="M18 5v26M5 18h26M9 9l18 18M9 27L27 9" stroke="#111218" strokeWidth="4.5" />
      </svg>
      Saras AI
    </Link>
  );
}
const modes = ['system', 'light', 'dark'];
export function Theme() {
  const [mode, set] = useState(0);
  useEffect(() => {
    set(Math.max(0, modes.indexOf(localStorage.getItem('appearance') || '')));
  }, []);
  const Icon = [Monitor, Sun, Moon][mode];
  const title = 'Theme: ' + modes[mode] + '. Switch to ' + modes[(mode + 1) % 3];
  return (
    <button
      className="s-theme"
      title={title}
      aria-label={title}
      onClick={() => {
        const n = (mode + 1) % 3;
        set(n);
        localStorage.setItem('appearance', modes[n]);
        document.documentElement.dataset.theme = modes[n];
      }}
    >
      <Icon size={19} />
    </button>
  );
}
const pages = [
  'Dashboard',
  'Discover',
  'Notebook',
  'Mistakes',
  'Roadmap',
  'Lab',
  'Exam',
  'Revision',
  'Flashcards',
  'Focus',
  'Knowledge',
  'Profile',
  'Community',
  'FY',
  'Auth',
  'Flow-diagram',
];
export function Commands() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<{ name: string; href: string }[]>([]);
  useEffect(() => {
    function open() {
      setQuery('');
      setItems([]);
      dialog.current?.showModal();
      Promise.all(
        ['/api/study-spaces', '/api/videos', '/api/flashcards', '/api/projects', '/api/knowledge'].map(
          async (path) => (await fetch(path)).json(),
        ),
      )
        .then(([spaces, videos, cards, projects, knowledge]) =>
          setItems([
            ...spaces.spaces.map((s: { title: string; id: string }) => ({
              name: s.title,
              href: '/notebook?id=' + s.id,
            })),
            ...videos.videos.map((v: { title: string; id: string }) => ({
              name: v.title,
              href: '/video/' + v.id,
            })),
            ...projects.projects.map(
              ({ project_idea: p }: { project_idea: { title: string; video_id: string } }) => ({
                name: p.title,
                href: '/video/' + p.video_id + '?tab=projects',
              }),
            ),
            ...knowledge.nodes.map((n: { name: string; id: string }) => ({
              name: n.name,
              href: '/roadmap?goal=' + n.id,
            })),
            ...cards.flashcards.map((c: { front: string; video_id: string }) => ({
              name: c.front,
              href: '/video/' + c.video_id + '?tab=flashcards',
            })),
          ]),
        )
        .catch(() => setItems([]));
    }
    function key(e: KeyboardEvent) {
      if (location.pathname.startsWith('/room/')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        open();
      }
    }
    window.addEventListener('keydown', key);
    window.addEventListener('saras-search', open);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('saras-search', open);
    };
  }, []);
  return (
    <dialog className="s-dialog" ref={dialog} aria-label="Search workspace">
      <div className="flex gap-3 items-center">
        <Search size={18} />
        <input
          autoFocus
          placeholder="Find a lesson, notebook or tool"
          className="bg-transparent min-w-0 flex-1"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button aria-label="Close" onClick={() => dialog.current?.close()}>
          <X size={19} />
        </button>
      </div>
      {[...pages.map((name) => ({ name, href: '/' + name.toLowerCase() })), ...items]
        .filter((item) => item.name.toLowerCase().includes(query.toLowerCase()))
        .slice(0, 30)
        .map((item, i) => (
          <Link key={i} href={item.href} onClick={() => dialog.current?.close()}>
            {item.name}
          </Link>
        ))}
    </dialog>
  );
}
