'use client';

import { useState } from 'react';
import {
  Link2,
  Scissors,
  Cpu,
  SquareCheckBig,
  NotebookPen,
  Network,
  ArrowRight,
  Code2,
  Database,
  Layers,
  BookOpen,
  PlayCircle,
  Sparkles,
} from 'lucide-react';

const WORKFLOW_STAGES = [
  {
    id: 'ingest',
    step: '01',
    title: 'Link, Trim & Source Input',
    short: 'YouTube / MP4 / PDF / Demo',
    badge: 'INPUT',
    color: '#e9dfff',
    Icon: Link2,
    inputs: 'YouTube URL (?t=, &start=, &end=), direct MP4, PDF/TXT/MD/CSV, or Demo Video',
    process: 'Extracts canonical video ID, parses URL trim bounds, and resolves English captions or browser PDF.js text.',
    outputs: 'Clean timestamped stream + trimmed time window [start_sec, end_sec]',
  },
  {
    id: 'ml',
    step: '02',
    title: 'Python ML Topic Trimmer',
    short: 'NumPy TF-IDF + Cosine Cut',
    badge: '0 TOKENS',
    color: '#b8ff3d',
    Icon: Scissors,
    inputs: 'Timestamped caption items + python_ml/dataset/video_quiz_dataset.jsonl',
    process: 'Builds L2-normalized TF-IDF matrices across sliding windows in NumPy and cuts chapters at cosine-similarity drops.',
    outputs: 'Contiguous topic-aligned chapters + top domain keywords + updated JSONL dataset',
  },
  {
    id: 'quiz',
    step: '03',
    title: 'Quiz & Recall Synthesizer',
    short: 'Grounded MCQs + Cards',
    badge: 'ML NLP',
    color: '#dceeff',
    Icon: SquareCheckBig,
    inputs: 'Trimmed chapter text + Pandas domain distractor corpus',
    process: 'Scores sentences by TF-IDF salience and position to produce 2 grounded 4-option MCQs + flashcards per segment.',
    outputs: 'Server-gradable Checkpoint Quizzes, Smart Notes, and Recall Cards (0 LLM tokens)',
  },
  {
    id: 'notebook',
    step: '04',
    title: 'In-Dashboard Notebook RAG',
    short: 'Sources, Q&A & Notes',
    badge: 'UNIFIED',
    color: '#ddf6bd',
    Icon: NotebookPen,
    inputs: 'Uploaded PDFs/docs + attached trimmed video chapters + your questions',
    process: 'Ranks evidence passages by term overlap, cites exact excerpts, and autosaves Markdown study notes.',
    outputs: 'Grounded answers with inline source verification + downloadable .md notes',
  },
  {
    id: 'mastery',
    step: '05',
    title: 'Mastery & Practice Loop',
    short: 'Map, Revision, Lab & Exam',
    badge: 'RETENTION',
    color: '#ffd1c7',
    Icon: Network,
    inputs: 'Checkpoint scores, Mistake Notebook intervals & Knowledge DAG edges',
    process: 'Schedules due reviews, orders prerequisite roadmaps, and runs local QuickJS code labs in-browser.',
    outputs: 'Evidence-backed study streak, adaptive exam schedule & hands-on practice',
  },
];

const CONTENT_TYPES = [
  {
    title: 'Trimmed Video Lessons',
    detail: 'Paste any YouTube or MP4 link with start/end timestamps to auto-split into gated chapters and quizzes.',
    tag: 'YouTube · MP4 · Demo',
    Icon: PlayCircle,
    bg: '#b8ff3d',
  },
  {
    title: 'Vertex GDNA Deep Learning',
    detail: '10 pre-ingested chapters covering neurons, gradient descent, backpropagation, self-attention & transformers.',
    tag: '10 Chapters · 66 Quizzes',
    Icon: Cpu,
    bg: '#e9dfff',
  },
  {
    title: 'Curated STEM Catalog',
    detail: 'Ready-to-study lessons across AI, React Server Components, Python, Docker, Quantum Computing & Linear Algebra.',
    tag: '6 Domains',
    Icon: BookOpen,
    bg: '#dceeff',
  },
  {
    title: 'PDF & Notebook Sources',
    detail: 'Upload PDFs up to 200 pages (parsed in-browser), Markdown, CSV, or video transcripts for citation-backed Q&A.',
    tag: 'Notebook Studio',
    Icon: NotebookPen,
    bg: '#ddf6bd',
  },
];

const FEATURE_BASES = [
  {
    name: 'Python ML & Dataset Engine',
    stack: 'Python 3 · NumPy · Pandas · JSONL',
    desc: 'TF-IDF cosine-similarity chapter trimmer and extractive quiz generator running locally at 0 external LLM tokens.',
    Icon: Cpu,
  },
  {
    name: 'Grounded Notebook Studio',
    stack: 'PDF.js · Term-Overlap RAG · Markdown',
    desc: 'Multi-source notebooks embedded directly inside your dashboard with excerpt citations and autosaved notes.',
    Icon: NotebookPen,
  },
  {
    name: 'Gated Video & Quiz Engine',
    stack: 'YouTube IFrame · HTML5 · Server Grading',
    desc: 'Chapter-locked playback, ?t= / start–end trimming, server-verified quiz checkpoints, and mistake scheduling.',
    Icon: Layers,
  },
  {
    name: 'Knowledge DAG & Roadmaps',
    stack: 'Topological Sort · Concept Graph',
    desc: 'Links concepts across lessons and builds daily study schedules based on your skill level and target date.',
    Icon: Network,
  },
  {
    name: 'In-Browser Coding Lab',
    stack: 'Monaco Editor · QuickJS WebAssembly',
    desc: 'Executes JavaScript exercises safely inside a disposable browser Web Worker with zero server code execution.',
    Icon: Code2,
  },
  {
    name: 'Local-First Persistence',
    stack: 'Next.js 14 · Prisma · SQLite / Postgres',
    desc: 'Signed HTTP-only learner sessions isolate personal notebooks, flashcards, tasks, and progress cleanly.',
    Icon: Database,
  },
];

export function WorkflowDiagrams({ compact = false }: { compact?: boolean }) {
  const [selectedId, setSelectedId] = useState(WORKFLOW_STAGES[1].id);
  const active = WORKFLOW_STAGES.find((s) => s.id === selectedId) || WORKFLOW_STAGES[0];

  return (
    <div className="space-y-8">
      {/* Interactive End-to-End Workflow Diagram */}
      <div className="rounded-2xl border border-[#111218] bg-[var(--surface)] p-5 sm:p-6 shadow-[4px_4px_0_#111218]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <span className="s-label flex items-center gap-1.5">
              <Sparkles size={13} /> Interactive System Workflow
            </span>
            <h3 className="text-xl sm:text-2xl font-bold mt-1">
              How Saras turns links &amp; sources into active mastery
            </h3>
          </div>
          <span className="text-xs font-mono px-2.5 py-1 rounded-md border border-[#111218] bg-[#b8ff3d] text-[#111218] font-bold">
            Click any stage to inspect
          </span>
        </div>

        {/* Connected Pipeline Nodes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-stretch">
          {WORKFLOW_STAGES.map((stage, idx) => {
            const Icon = stage.Icon;
            const isSelected = stage.id === active.id;
            return (
              <div key={stage.id} className="flex items-stretch gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedId(stage.id)}
                  aria-pressed={isSelected}
                  className="flex-1 text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between min-w-0"
                  style={{
                    background: isSelected ? stage.color : 'var(--paper)',
                    color: '#111218',
                    borderColor: '#111218',
                    borderWidth: isSelected ? '2px' : '1px',
                    boxShadow: isSelected ? '3px 3px 0 #111218' : 'none',
                  }}
                >
                  <div className="flex items-center justify-between gap-1 mb-2">
                    <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-white/80 border border-[#111218]/40">
                      {stage.step} · {stage.badge}
                    </span>
                    <Icon size={16} />
                  </div>
                  <div>
                    <div className="font-bold text-sm leading-tight">{stage.title}</div>
                    <div className="text-xs opacity-80 mt-1">{stage.short}</div>
                  </div>
                </button>
                {idx < WORKFLOW_STAGES.length - 1 && (
                  <div className="hidden lg:flex items-center justify-center text-[var(--muted)] shrink-0">
                    <ArrowRight size={15} />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Selected Stage Inspector */}
        <div className="mt-4 p-4 rounded-xl border border-[#111218]/30 bg-[var(--paper)] grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <div className="s-label mb-1">Input</div>
            <p className="m-0 font-medium text-[var(--text)]">{active.inputs}</p>
          </div>
          <div>
            <div className="s-label mb-1">Processing Module</div>
            <p className="m-0 font-medium text-[var(--text)]">{active.process}</p>
          </div>
          <div>
            <div className="s-label mb-1">Output</div>
            <p className="m-0 font-medium text-[var(--text)]">{active.outputs}</p>
          </div>
        </div>
      </div>

      {/* What Content We Provide & Feature Bases */}
      {!compact && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
            <span className="s-label">Content provided</span>
            <h3 className="text-xl font-bold mt-1 mb-4">What you can learn &amp; import</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CONTENT_TYPES.map((item) => {
                const Icon = item.Icon;
                return (
                  <div
                    key={item.title}
                    className="p-4 rounded-xl border border-[#111218] text-[#111218] flex flex-col justify-between gap-2"
                    style={{ background: item.bg }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Icon size={18} />
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-white/80 border border-[#111218]/40">
                        {item.tag}
                      </span>
                    </div>
                    <div>
                      <div className="font-bold text-sm">{item.title}</div>
                      <p className="text-xs opacity-85 mt-1 mb-0 leading-snug">{item.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
            <span className="s-label">Feature bases</span>
            <h3 className="text-xl font-bold mt-1 mb-4">Core modules powering Saras AI</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {FEATURE_BASES.map((fb) => {
                const Icon = fb.Icon;
                return (
                  <div
                    key={fb.name}
                    className="p-3.5 rounded-xl border border-[var(--line)] bg-[var(--paper)] space-y-1"
                  >
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <Icon size={16} />
                      <span>{fb.name}</span>
                    </div>
                    <div className="text-[11px] font-mono text-[var(--muted)]">{fb.stack}</div>
                    <p className="text-xs text-[var(--muted)] m-0 leading-snug">{fb.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
