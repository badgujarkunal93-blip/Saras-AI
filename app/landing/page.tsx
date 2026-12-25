'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowUpRight,
  Play,
  Pause,
  NotebookPen,
  Network,
  Layers,
  Link2,
  Check,
  RotateCcw,
  Menu,
  X,
  ShieldCheck,
  Brain,
  BookOpen,
  GitBranch,
  Lightbulb,
  SquareCheckBig,
  ChevronRight,
} from 'lucide-react';
import { Brand, Theme } from '@/components/workspace/Tools';
import { Orbit } from '@/components/workspace/Orbit';
import { extractYouTubeId } from '@/lib/utils';

const tabs = ['Lesson', 'Notes', 'Quiz', 'Map'];
const captions = [
  'Saturn is a gas giant in our solar system.',
  'Gravity keeps nearby objects in orbit.',
  'Its rings are made mostly of ice particles.',
  'Each particle follows its own orbit around Saturn.',
];
const facts = [
  'Saturn is the sixth planet from the Sun.',
  'Gravity holds particles in orbit.',
  'The rings contain mostly water ice.',
];
function Demo({ request }: { request: number }) {
  const [tab, setTab] = useState(0),
    [playing, play] = useState(false),
    [time, tick] = useState(0),
    [answer, choose] = useState(''),
    [node, select] = useState(0);
  useEffect(() => {
    if (request) {
      setTab(0);
      tick(0);
      play(true);
      choose('');
    }
  }, [request]);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => tick((t) => Math.min(16, t + 1)), 1000);
    return () => clearInterval(timer);
  }, [playing]);
  useEffect(() => {
    if (time === 16) {
      play(false);
      setTab(2);
    }
  }, [time]);
  function toggle() {
    if (time === 16) tick(0);
    play(!playing);
  }
  return (
    <section className="s-demo" id="demo" aria-label="Interactive sample lesson">
      <div className="s-bar">
        <span className="s-lights">
          <i />
          <i />
          <i />
        </span>
        Saturn &amp; its rings<span className="s-sample">DEMO</span>
      </div>
      <div className="s-screen">
        {tab === 0 ? (
          <>
            <Orbit frame={time * 3} />
            <button
              className={'s-play ' + (playing ? 'active' : '')}
              aria-label={playing ? 'Pause sample' : 'Play sample'}
              onClick={toggle}
            >
              {playing ? (
                <Pause size={24} />
              ) : time === 16 ? (
                <RotateCcw />
              ) : (
                <Play fill="currentColor" size={26} />
              )}
            </button>
            {time > 0 && <p className="s-caption">{captions[Math.min(3, Math.floor(time / 4))]}</p>}
            <div className="s-seek">
              <button aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}>
                {playing ? <Pause size={14} /> : <Play size={14} fill="white" />}
              </button>
              <input
                aria-label="Seek sample"
                type="range"
                min={0}
                max={16}
                value={time}
                onChange={(e) => tick(+e.target.value)}
              />
              0:{String(time).padStart(2, '0')} / 0:16
            </div>
          </>
        ) : (
          <div className="s-pane">
            {tab === 1 ? (
              <>
                <NotebookPen />
                <h3>Lecture notes</h3>
                {facts.map((f, i) => (
                  <button
                    key={f}
                    onClick={() => {
                      tick(i * 4);
                      setTab(0);
                    }}
                  >
                    <b>0:0{i * 4}</b> {f}
                  </button>
                ))}
              </>
            ) : tab === 2 ? (
              <>
                <h3>What makes up most of Saturn’s rings?</h3>
                {['Rock', 'Water ice', 'Hydrogen'].map((a) => (
                  <button key={a} onClick={() => choose(a)} aria-pressed={answer === a}>
                    {a}
                  </button>
                ))}
                <p role="status">
                  {answer &&
                    (answer === 'Water ice'
                      ? 'Correct! Gravity keeps the ice in orbit.'
                      : 'Try again. Review the notes for a hint.')}
                </p>
              </>
            ) : (
              <>
                <div className="s-tree">
                  {['Saturn', 'Gravity', 'Rings'].map((n, i) => (
                    <button key={n} aria-pressed={node === i} onClick={() => select(i)}>
                      {n}
                    </button>
                  ))}
                </div>
                <p>{facts[node]}</p>
              </>
            )}
          </div>
        )}
      </div>
      <div className="s-tabs">
        {tabs.map((t, i) => {
          const Icon = [BookOpen, NotebookPen, SquareCheckBig, Network][i];
          return (
            <button
              key={t}
              aria-pressed={tab === i}
              onClick={() => {
                play(false);
                setTab(i);
              }}
            >
              <Icon size={16} />
              {t}
            </button>
          );
        })}
      </div>
    </section>
  );
}
const cards = [
  {
    title: 'Notebook Studio',
    text: 'Collect sources, ask questions and write your own notes.',
    href: '/notebook',
    Icon: NotebookPen,
    color: '#e9dfff',
  },
  {
    title: 'Knowledge map',
    text: 'Explore the connections between concepts across lessons.',
    href: '/knowledge',
    Icon: GitBranch,
    color: '#dceeff',
  },
  {
    title: 'Active recall',
    text: 'Test yourself with flashcards and revisit missed questions.',
    href: '/flashcards',
    Icon: Layers,
    color: '#ddf6bd',
  },
];
export default function Home() {
  const [demo, start] = useState(0);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [menu, setMenu] = useState(false);
  const router = useRouter(),
    request = useRef<AbortController>();
  useEffect(() => () => request.current?.abort(), []);
  return (
    <div className="s-home">
      <header>
        <div className="s-wrap">
          <Brand />
          <nav className={menu ? 'open' : ''} onClick={() => setMenu(false)}>
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
            <Link href="/notebook">Explore lessons</Link>
            <Link className="s-menu" href="/auth">Sign in</Link>
          </nav>
          <div className="s-actions">
            <Theme />
            <Link href="/auth">Sign in</Link>
            <Link className="s-btn lime" href="/dashboard">
              Open workspace <ArrowUpRight size={17} />
            </Link>
            <button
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
      <div className="s-wrap">
        <div className="s-hero">
          <div>
            <div className="s-kicker">
              <span /> AI-powered learning
            </div>
            <h1>
              Turn any video
              <br />
              into <em>a lesson.</em>
            </h1>
            <p>
              Paste a YouTube link and turn it into an interactive study session with smart notes,
              quizzes and flashcards.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy) {
                  request.current?.abort();
                  return;
                }
                const url = String(new FormData(e.currentTarget).get('url'));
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
                    body: JSON.stringify({ youtubeUrl: url }),
                    signal: request.current.signal,
                  });
                  const data = await res.json();
                  if (!res.ok || !data.video?.id) throw new Error();
                  router.push('/video/' + data.video.id);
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
                placeholder="Paste a YouTube link…"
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
              <button
                className="s-try"
                onClick={() => {
                  document.getElementById('demo')?.scrollIntoView({ block: 'center' });
                  start((n) => n + 1);
                }}
              >
                <Play size={14} fill="currentColor" /> Try the interactive demo{' '}
                <ChevronRight size={15} />
              </button>
            )}
          </div>
          <div className="s-stage">
            <Demo request={demo} />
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
        <section id="how" className="s-section">
          <h2>How it works</h2>
          <div className="s-bento">
            {[
              [Lightbulb, '01 · Understand', 'Watch in chapters and check your notes.'],
              [Brain, '02 · Practise', 'Answer checkpoint questions to unlock the next chapter.'],
              [Check, '03 · Review', 'Find missed questions in your mistake notebook.'],
            ].map(([Icon, title, desc]) => (
              <div key={String(title)}>
                <Icon />
                <h3>{String(title)}</h3>
                <p>{String(desc)}</p>
              </div>
            ))}
          </div>
        </section>
        <footer>
          <ShieldCheck />
          <p>
            Study without a camera. Use ⌘ or Ctrl + K to navigate, and choose a theme in the header. AI
            answers can be inaccurate. Check the sources.
          </p>
          <Link href="/flow-diagram">Technical overview ↗</Link>
        </footer>
      </div>
    </div>
  );
}
