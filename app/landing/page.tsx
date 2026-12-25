'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowUpRight,
  Play,
  NotebookPen,
  Layers,
  Link2,
  Check,
  Menu,
  X,
  ShieldCheck,
  Brain,
  Lightbulb,
  ChevronRight,
  Scissors,
  Terminal,
} from 'lucide-react';
import { Brand, Theme } from '@/components/workspace/Tools';
import { InteractiveLessonDemo } from '@/components/demo/InteractiveLessonDemo';
import { WorkflowDiagrams } from '@/components/workflow/WorkflowDiagrams';
import { LetterGlitchBackdrop } from '@/components/bits/LetterGlitchBackdrop';
import { extractYouTubeId, extractYouTubeTrimParams } from '@/lib/utils';

const cards = [
  {
    title: 'Unified Dashboard & Notebook',
    text: 'Choose notebooks, upload PDFs, paste video links and write notes inside one dashboard.',
    href: '/dashboard',
    Icon: NotebookPen,
    color: '#e9dfff',
  },
  {
    title: 'Video Trimmer & ML Quizzes',
    text: 'Trim any YouTube or video URL and parse chapters & checkpoint quizzes at 0 LLM tokens.',
    href: '/dashboard?tab=video',
    Icon: Scissors,
    color: '#dceeff',
  },
  {
    title: 'Active Recall & Knowledge Map',
    text: 'Test yourself with flashcards, concept DAGs, roadmaps and an in-browser coding lab.',
    href: '/flashcards',
    Icon: Layers,
    color: '#ddf6bd',
  },
];

export default function Home() {
  const [demo, start] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [menu, setMenu] = useState(false);
  const router = useRouter();
  const request = useRef<AbortController>();

  useEffect(() => () => request.current?.abort(), []);

  return (
    <div className="s-home relative">
      <LetterGlitchBackdrop />
      <header className="relative z-10">
        <div className="s-wrap relative z-10">
          <Brand />
          <nav className={menu ? 'open' : ''} onClick={() => setMenu(false)}>
            <a href="#features">Features</a>
            <a href="#workflow">Workflow &amp; Content</a>
            <a href="#how">How it works</a>
            <Link href="/notebook">Explore lessons</Link>
            <Link className="s-menu" href="/auth">
              Sign in
            </Link>
          </nav>
          <div className="s-actions">
            <Theme />
            <Link href="/auth">Sign in</Link>
            <Link className="s-btn lime" href="/dashboard">
              Open workspace <ArrowUpRight size={17} />
            </Link>
            <button
              type="button"
              className="s-menu"
              aria-label="Navigation"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <div className="s-wrap relative z-10">
        <div className="s-hero">
          <div>
            <div className="s-kicker">
              <span /> AI &amp; ML active learning · 0-token Python parser
            </div>
            <h1>
              Turn any video
              <br />
              into <em>a lesson.</em>
            </h1>
            <p>
              Paste a YouTube link (including <code>?t=</code> or trim bounds) to split it into
              chapters, checkpoint quizzes and flashcards — or open your unified Notebook &amp;
              Dashboard studio.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy) {
                  request.current?.abort();
                  return;
                }
                const url = String(new FormData(e.currentTarget).get('url'));
                const trim = extractYouTubeTrimParams(url);
                if (!extractYouTubeId(url)) {
                  setError('Enter a valid YouTube video link.');
                  return;
                }
                setBusy(true);
                setError('');
                request.current = new AbortController();
                try {
                  const res = await fetch('/api/videos/ingest', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      youtubeUrl: url,
                      ...(trim.startSeconds !== null ? { trimStart: trim.startSeconds } : {}),
                      ...(trim.endSeconds !== null ? { trimEnd: trim.endSeconds } : {}),
                    }),
                    signal: request.current.signal,
                  });
                  const data = await res.json();
                  if (!res.ok || !data.video?.id) throw new Error();
                  router.push('/notebook?video=' + data.video.id);
                } catch {
                  if (!request.current.signal.aborted)
                    setError('Could not import this video. Check your connection or try another link.');
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Link2 size={20} />
              <input
                required
                name="url"
                aria-label="YouTube video URL"
                placeholder="Paste a YouTube link (e.g. ?t=30)…"
                readOnly={busy}
              />
              <button className="s-btn">
                {busy ? 'Cancel' : 'Start learning'} <ArrowRight size={18} />
              </button>
            </form>
            {busy || error ? (
              <div className="s-feedback" role="status">
                {error || 'Preparing your lesson…'}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  className="s-try"
                  onClick={() => {
                    document.getElementById('demo')?.scrollIntoView({ block: 'center' });
                    start((n) => n + 1);
                  }}
                >
                  <Play size={14} fill="currentColor" /> Try the interactive demo{' '}
                  <ChevronRight size={15} />
                </button>
                <Link href="/dashboard?tab=video" className="s-try">
                  <Scissors size={14} /> Trim &amp; Quiz in Dashboard <ChevronRight size={15} />
                </Link>
              </div>
            )}
          </div>
          <div className="s-stage">
            <InteractiveLessonDemo request={demo} />
          </div>
        </div>

        <section id="features" className="s-section">
          <h2>
            One workspace, <span>every study tool.</span>
          </h2>
          <div className="s-bento">
            {cards.map(({ title, text, href, Icon, color }) => (
              <Link
                key={href}
                href={href}
                style={{ background: color }}
                onPointerMove={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty(
                    '--spot',
                    e.clientX - r.left + 'px ' + (e.clientY - r.top) + 'px',
                  );
                }}
              >
                <ArrowUpRight className="float-right" />
                <Icon size={34} />
                <h3>{title}</h3>
                <p>{text}</p>
              </Link>
            ))}
          </div>
        </section>

        <section id="workflow" className="s-section">
          <div className="mb-6">
            <span className="s-label">Platform Architecture &amp; Content</span>
            <h2 className="mt-2 mb-2">
              How Saras works, <span>what you get &amp; the feature bases.</span>
            </h2>
          </div>
          <WorkflowDiagrams />
        </section>

        <section id="how" className="s-section space-y-6">
          <h2>How it works</h2>
          <div className="s-bento">
            {[
              [
                Lightbulb,
                '01 · Paste & Trim',
                'Drop any YouTube or video URL, set start/end bounds, or choose our Vertex GDNA & STEM modules.',
              ],
              [
                Brain,
                '02 · Python ML Parse',
                'NumPy TF-IDF cosine-similarity detects topic shifts, trims chapters, and extracts grounded quizzes at 0 tokens.',
              ],
              [
                Check,
                '03 · Notebook & Retain',
                'Review sources, Q&A citations, notes, flashcards, roadmaps and QuickJS labs right inside your dashboard.',
              ],
            ].map(([Icon, title, desc]) => (
              <div key={String(title)}>
                <Icon />
                <h3>{String(title)}</h3>
                <p>{String(desc)}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#111218] bg-[var(--surface)] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="s-label flex items-center gap-1.5">
                <Terminal size={13} /> Easy Local Python ML Runner (0 External Tokens)
              </div>
              <p className="text-xs text-[var(--muted)] m-0">
                Runs automatically inside the Dashboard &amp; Notebook APIs, or invoke directly from your terminal:
              </p>
              <code className="block text-xs p-2.5 rounded-lg border border-[var(--line)] bg-[var(--paper)] overflow-x-auto max-w-full">
                npm run ml:parse -- --url &quot;https://youtu.be/aircAruvnKk?t=30&quot; --end 240
              </code>
            </div>
            <Link href="/dashboard?tab=video" className="s-btn lime shrink-0">
              Open Video Trimmer <ArrowUpRight size={16} />
            </Link>
          </div>
        </section>

        <footer>
          <ShieldCheck />
          <p>
            Study without a camera. Use ⌘ or Ctrl + K to navigate, and choose a theme in the header. AI
            answers can be inaccurate. Check the sources.
          </p>
          <Link href="/info/about">About &amp; help</Link>
          <Link href="/flow-diagram">Technical overview ↗</Link>
        </footer>
      </div>
    </div>
  );
}
