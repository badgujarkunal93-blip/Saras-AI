'use client';

import React, { useEffect, useState } from 'react';
import {
  Timer,
  Play,
  Pause,
  RotateCcw,
  GitBranch,
  List,
  CheckCircle2,
  Lock,
  MessageSquarePlus,
  Download,
  Mic,
  MicOff,
  Sparkles,
  Volume2,
  HelpCircle,
  BookOpen,
} from 'lucide-react';
import { formatTime } from '@/lib/utils';
import type { SegmentItem } from './SegmentedPlayer';

/* ───────────────────────────────────────────────────────────────────────────
   1. PRISM FOCUS TIMER (inspired by sukrut07/prism StudyTimer.jsx)
─────────────────────────────────────────────────────────────────────────── */
const TIMER_MODES = {
  Focus: 25,
  'Short break': 5,
  'Long break': 15,
  Stopwatch: 0,
} as const;

type TimerMode = keyof typeof TIMER_MODES;

interface TimerState {
  mode: TimerMode;
  minutes: number;
  elapsed: number;
  started: number | null;
  sessions: number;
}

export function PrismFocusTimer() {
  const [open, setOpen] = useState(false);
  const [timer, setTimer] = useState<TimerState>({
    mode: 'Focus',
    minutes: 25,
    elapsed: 0,
    started: null,
    sessions: 0,
  });
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    try {
      const saved = localStorage.getItem('saras.prism.timer.v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.mode in TIMER_MODES) setTimer(parsed);
      }
    } catch {
      // ignore storage failure
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('saras.prism.timer.v1', JSON.stringify(timer));
    } catch {
      // ignore
    }
  }, [timer]);

  useEffect(() => {
    if (timer.started === null) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [timer.started]);

  const elapsedMs =
    timer.elapsed + (timer.started === null ? 0 : Math.max(0, now - timer.started));
  const stopwatch = timer.mode === 'Stopwatch';
  const durationMs = timer.minutes * 60000;
  const finished = !stopwatch && elapsedMs >= durationMs;

  useEffect(() => {
    if (finished && timer.started !== null) {
      setTimer((t) => ({
        ...t,
        elapsed: durationMs,
        started: null,
        sessions: t.sessions + 1,
      }));
    }
  }, [finished, timer.started, durationMs]);

  const displaySeconds = stopwatch
    ? Math.floor(elapsedMs / 1000)
    : Math.ceil(Math.max(0, durationMs - elapsedMs) / 1000);

  function toggleTimer() {
    const tNow = Date.now();
    setNow(tNow);
    setTimer((t) =>
      t.started === null
        ? { ...t, started: tNow, elapsed: finished ? 0 : t.elapsed }
        : { ...t, started: null, elapsed: t.elapsed + Math.max(0, tNow - t.started) },
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="s-chip m-0 text-xs font-mono font-bold inline-flex items-center gap-1.5"
        style={{
          background: timer.started !== null ? '#B8FF3D' : '#FFE7B3',
          color: '#111218',
          borderColor: '#111218',
        }}
        title="PRISM Study Focus Clock"
      >
        <Timer size={13} />
        <span>
          {timer.mode} · {formatTime(displaySeconds)}
        </span>
      </button>

      {open && (
        <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] z-30 rounded-2xl border-2 border-[#111218] bg-[var(--surface)] text-[var(--text)] p-4 shadow-[4px_4px_0_#111218] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase font-display">PRISM Focus Clock</span>
            <span className="text-[11px] font-mono text-[var(--muted)]">
              {timer.sessions} completed
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(TIMER_MODES) as TimerMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() =>
                  setTimer((t) => ({
                    ...t,
                    mode: m,
                    minutes: TIMER_MODES[m],
                    elapsed: 0,
                    started: null,
                  }))
                }
                className="px-2 py-1 rounded-lg border text-[11px] font-bold"
                style={{
                  background: timer.mode === m ? '#B8FF3D' : 'var(--paper)',
                  color: timer.mode === m ? '#111218' : 'var(--text)',
                  borderColor: 'var(--line)',
                }}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="text-center py-2 rounded-xl border border-[var(--line)] bg-[var(--paper)]">
            <div className="text-3xl font-black font-mono">{formatTime(displaySeconds)}</div>
            <div className="text-[11px] text-[var(--muted)]">
              {finished ? 'Session complete' : timer.started ? 'Running' : 'Paused'}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTimer}
              className="s-btn lime text-xs py-1.5 px-3 flex-1 m-0"
            >
              {timer.started !== null ? <Pause size={13} /> : <Play size={13} />}
              <span>
                {timer.started !== null ? 'Pause' : finished ? 'Restart' : timer.elapsed ? 'Resume' : 'Start'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTimer((t) => ({ ...t, elapsed: 0, started: null }))}
              className="s-chip m-0 text-xs"
            >
              <RotateCcw size={13} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────────────────
   2. PRISM CONCEPT TREE (inspired by sukrut07/prism Academy Learning Tree)
─────────────────────────────────────────────────────────────────────────── */
export function PrismConceptTree({
  segments,
  completedIds,
  activeSegmentIdx,
  onSelectSeconds,
}: {
  segments: SegmentItem[];
  completedIds: string[];
  activeSegmentIdx: number;
  onSelectSeconds: (seconds: number) => void;
}) {
  const [listMode, setListMode] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = segments.filter(
    (s) =>
      !query.trim() ||
      s.title.toLowerCase().includes(query.toLowerCase()) ||
      (s.summary || '').toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="s-label">PRISM Learning Tree</span>
          <h3 className="text-base font-extrabold m-0 mt-0.5">
            Segment Prerequisite Flow ({completedIds.length} / {segments.length} cleared)
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Filter concept tree"
            placeholder="Find a segment…"
            className="text-xs w-44"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="button"
            onClick={() => setListMode((v) => !v)}
            className="s-chip m-0 text-xs font-bold inline-flex items-center gap-1.5"
          >
            {listMode ? <GitBranch size={13} /> : <List size={13} />}
            <span>{listMode ? 'Graph View' : 'List View'}</span>
          </button>
        </div>
      </div>

      {listMode ? (
        <div className="space-y-2">
          {filtered.map((seg, idx) => {
            const cleared = completedIds.includes(seg.id);
            const active = idx === activeSegmentIdx;
            const unlocked = idx === 0 || completedIds.includes(segments[idx - 1]?.id) || cleared;
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => onSelectSeconds(seg.start_seconds)}
                className="w-full p-3.5 rounded-xl border border-[#111218] text-left flex items-center justify-between gap-3 transition-all"
                style={{
                  background: active ? '#B8FF3D' : cleared ? '#DDF6BD' : 'var(--paper)',
                  color: active || cleared ? '#111218' : 'var(--text)',
                }}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-bold truncate">
                    Node {idx + 1}: {seg.title}
                  </div>
                  <div className="text-[11px] opacity-80 truncate">
                    {formatTime(seg.start_seconds)}–{formatTime(seg.end_seconds)} ·{' '}
                    {seg.quiz_questions?.length || 0} checkpoints
                  </div>
                </div>
                <span className="text-[11px] font-mono font-bold shrink-0">
                  {cleared ? 'Cleared ✓' : active ? 'Active' : unlocked ? 'Ready' : 'Locked'}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#111218] bg-[var(--paper)] p-4 overflow-x-auto">
          <div className="flex flex-col items-center gap-2 min-w-[260px]">
            {filtered.map((seg, idx) => {
              const cleared = completedIds.includes(seg.id);
              const active = idx === activeSegmentIdx;
              const unlocked = idx === 0 || completedIds.includes(segments[idx - 1]?.id) || cleared;
              return (
                <React.Fragment key={seg.id}>
                  <button
                    type="button"
                    onClick={() => onSelectSeconds(seg.start_seconds)}
                    className="w-full max-w-md p-3.5 rounded-xl border-2 border-[#111218] text-left shadow-[3px_3px_0_#111218] transition-transform hover:-translate-y-0.5"
                    style={{
                      background: active ? '#d7f75b' : cleared ? '#DDF6BD' : 'var(--surface)',
                      color: active || cleared ? '#111218' : 'var(--text)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase font-bold">
                      <span>
                        Part {idx + 1} · {formatTime(seg.start_seconds)}–{formatTime(seg.end_seconds)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {cleared ? (
                          <>
                            <CheckCircle2 size={12} /> Cleared
                          </>
                        ) : !unlocked ? (
                          <>
                            <Lock size={11} /> Requires Part {idx}
                          </>
                        ) : (
                          'Ready · Click to jump'
                        )}
                      </span>
                    </div>
                    <div className="text-xs font-extrabold mt-1">{seg.title}</div>
                  </button>
                  {idx < filtered.length - 1 && (
                    <div className="flex flex-col items-center" aria-hidden="true">
                      <div className="w-0.5 h-4 bg-[#73639c]" />
                      <div className="w-0 h-0 border-l-4 border-r-4 border-t-[6px] border-l-transparent border-r-transparent border-t-[#73639c]" />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────────────────
   3. PRISM LECTURE COMPANION (inspired by sukrut07/prism Conversation.jsx)
─────────────────────────────────────────────────────────────────────────── */
export type LectureEntryKind = 'Note' | 'Definition' | 'Doubt';

export interface LectureEntry {
  id: string;
  kind: LectureEntryKind;
  text: string;
  seconds: number;
  createdAt: string;
}

export function PrismLectureCompanion({
  videoId,
  videoTitle,
  currentPlayerSeconds,
  onSeekSeconds,
  onEntriesCountChange,
}: {
  videoId: string;
  videoTitle: string;
  currentPlayerSeconds: number;
  onSeekSeconds: (seconds: number) => void;
  onEntriesCountChange?: (count: number) => void;
}) {
  const storageKey = `saras.lecture.v1.${videoId}`;
  const [entries, setEntries] = useState<LectureEntry[]>([]);
  const [draft, setDraft] = useState('');
  const [filterKind, setFilterKind] = useState<'All' | LectureEntryKind>('All');
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState('');
  const [localCards, setLocalCards] = useState<{ q: string; a: string }[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed: LectureEntry[] = raw ? JSON.parse(raw) : [];
      setEntries(parsed);
      onEntriesCountChange?.(parsed.length);
    } catch {
      setEntries([]);
    }
  }, [storageKey]); // eslint-disable-line react-hooks/exhaustive-deps

  function persist(next: LectureEntry[]) {
    setEntries(next);
    onEntriesCountChange?.(next.length);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }

  function addEntry(kind: LectureEntryKind, text = draft) {
    const clean = text.trim();
    if (!clean) return;
    const item: LectureEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      text: clean,
      seconds: Math.max(0, Math.floor(currentPlayerSeconds)),
      createdAt: new Date().toISOString(),
    };
    persist([item, ...entries]);
    setDraft('');
  }

  function removeEntry(id: string) {
    persist(entries.filter((e) => e.id !== id));
  }

  function generateRecallFromNotes() {
    const generated = entries.slice(0, 6).map((e) => ({
      q:
        e.kind === 'Doubt'
          ? `Resolve doubt (${formatTime(e.seconds)}): ${e.text}`
          : `Explain ${e.kind.toLowerCase()} noted at ${formatTime(e.seconds)}:`,
      a: e.text,
    }));
    setLocalCards(generated);
  }

  function exportMarkdown() {
    const md = [
      `# ${videoTitle} — PRISM Lecture Companion`,
      '',
      ...entries
        .slice()
        .reverse()
        .map((e) => `- **[${formatTime(e.seconds)}] (${e.kind})** ${e.text}`),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${videoTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36) || 'lesson'}-notes.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function toggleSpeech() {
    if (typeof window === 'undefined') return;
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setMicNote('Speech input is not supported in this browser.');
      return;
    }
    setMicNote('');
    setListening(true);
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.onresult = (ev: any) => {
      const spoken = ev.results?.[0]?.[0]?.transcript || '';
      if (spoken) {
        const autoKind: LectureEntryKind = /\b(means|defined as|refers to)\b/i.test(spoken)
          ? 'Definition'
          : spoken.includes('?')
          ? 'Doubt'
          : 'Note';
        addEntry(autoKind, spoken);
      }
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  }

  const shown = entries.filter((e) => filterKind === 'All' || e.kind === filterKind);
  const doubtCount = entries.filter((e) => e.kind === 'Doubt').length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="s-label">PRISM Lecture Companion</span>
          <h3 className="text-base font-extrabold m-0 mt-0.5">
            Timestamped Notes, Definitions &amp; Unresolved Doubts
          </h3>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!entries.length}
            onClick={generateRecallFromNotes}
            className="s-chip m-0 text-xs font-bold inline-flex items-center gap-1"
          >
            <Sparkles size={12} /> Quick Quiz
          </button>
          <button
            type="button"
            disabled={!entries.length}
            onClick={exportMarkdown}
            className="s-chip m-0 text-xs font-bold inline-flex items-center gap-1"
          >
            <Download size={12} /> Export .md
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-[11px] font-mono text-[var(--muted)]">
          <span>Capture @ {formatTime(Math.floor(currentPlayerSeconds))}</span>
          <button
            type="button"
            onClick={toggleSpeech}
            className="inline-flex items-center gap-1 font-bold underline"
          >
            {listening ? <MicOff size={12} /> : <Mic size={12} />}
            {listening ? 'Listening…' : 'Dictate note'}
          </button>
        </div>
        <textarea
          rows={2}
          aria-label="Lecture companion note"
          placeholder="Write a key idea, formal definition, or question while trimming/watching…"
          className="w-full text-xs"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        {micNote && <p className="text-[11px] text-[var(--muted)] m-0">{micNote}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(['Note', 'Definition', 'Doubt'] as LectureEntryKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                disabled={!draft.trim()}
                onClick={() => addEntry(kind)}
                className="s-btn text-xs py-1.5 px-3 m-0"
                style={{
                  background:
                    kind === 'Definition'
                      ? '#E9DFFF'
                      : kind === 'Doubt'
                      ? '#FFE7B3'
                      : '#B8FF3D',
                  color: '#111218',
                }}
              >
                <MessageSquarePlus size={12} /> + {kind}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-mono text-[var(--muted)]">
            {doubtCount} doubt{doubtCount === 1 ? '' : 's'} to resolve
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-1.5">
        {(['All', 'Note', 'Definition', 'Doubt'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilterKind(k)}
            className="s-chip m-0 text-[11px] font-bold"
            style={{
              background: filterKind === k ? '#B8FF3D' : 'var(--paper)',
              color: filterKind === k ? '#111218' : 'var(--text)',
            }}
          >
            {k} ({k === 'All' ? entries.length : entries.filter((e) => e.kind === k).length})
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="text-xs text-[var(--muted)] py-2 m-0">
          No {filterKind === 'All' ? 'entries' : filterKind.toLowerCase() + 's'} logged yet. Click a capture button above as you watch.
        </p>
      ) : (
        <div className="space-y-2">
          {shown.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-xl border border-[var(--line)] bg-[var(--paper)] flex items-start justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSeekSeconds(item.seconds)}
                    className="px-2 py-0.5 rounded bg-[#B8FF3D] text-[#111218] border border-[#111218] text-[10px] font-mono font-bold"
                  >
                    @{formatTime(item.seconds)} ↗
                  </button>
                  <span
                    className="px-2 py-0.5 rounded text-[10px] font-bold border border-[#111218]"
                    style={{
                      background:
                        item.kind === 'Definition'
                          ? '#E9DFFF'
                          : item.kind === 'Doubt'
                          ? '#FFE7B3'
                          : '#DCEEFF',
                      color: '#111218',
                    }}
                  >
                    {item.kind}
                  </span>
                </div>
                <p className="text-xs m-0">{item.text}</p>
              </div>
              <button
                type="button"
                onClick={() => removeEntry(item.id)}
                className="text-[11px] font-mono text-[var(--muted)] hover:underline shrink-0"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {localCards.length > 0 && (
        <div className="rounded-xl border border-[#111218] bg-[#E9DFFF] text-[#111218] p-3.5 space-y-2">
          <strong className="text-xs uppercase font-display">Generated Recall Check</strong>
          {localCards.map((c, i) => (
            <details key={i} className="rounded-lg bg-white/80 p-2 text-xs">
              <summary className="font-bold cursor-pointer">{c.q}</summary>
              <p className="mt-1 m-0">{c.a}</p>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────────────────
   4. PRISM VIVA & CONCEPT CHECK (inspired by sukrut07/prism Viva + Academy Check)
─────────────────────────────────────────────────────────────────────────── */
export function PrismVivaPractice({
  segment,
  videoTitle,
  onJumpToSegment,
}: {
  segment?: SegmentItem;
  videoTitle: string;
  onJumpToSegment?: (seconds: number) => void;
}) {
  const [answer, setAnswer] = useState('');
  const [evaluation, setEvaluation] = useState<{
    score: number;
    matched: string[];
    missed: string[];
    feedback: string;
  } | null>(null);

  const topicTitle = segment?.title || videoTitle;
  const referenceText = [
    segment?.title || '',
    segment?.summary || '',
    ...(segment?.quiz_questions || []).map((q) => `${q.question} ${q.correct_answer} ${q.explanation}`),
  ]
    .join(' ')
    .toLowerCase();

  const stop = new Set([
    'about', 'after', 'which', 'their', 'there', 'these', 'those', 'where', 'using',
    'based', 'model', 'lesson', 'chapter', 'because', 'between', 'would', 'should',
  ]);
  const keyTerms = Array.from(
    new Set(
      (referenceText.match(/[a-z][a-z0-9-]{3,}/g) || []).filter((w) => !stop.has(w)),
    ),
  ).slice(0, 8);

  function evaluateAnswer(e: React.FormEvent) {
    e.preventDefault();
    const clean = answer.toLowerCase();
    const matched = keyTerms.filter((t) => clean.includes(t));
    const missed = keyTerms.filter((t) => !clean.includes(t));
    const score = keyTerms.length
      ? Math.round((matched.length / keyTerms.length) * 100)
      : clean.trim().length > 20
      ? 100
      : 0;

    setEvaluation({
      score,
      matched,
      missed,
      feedback:
        score >= 60
          ? 'Solid recall — you captured the core mechanism of this trimmed segment.'
          : 'Revisit this trimmed segment and weave in the missing technical concepts below.',
    });
  }

  function speakPrompt() {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(
      new SpeechSynthesisUtterance(`Explain the main concept behind ${topicTitle} in your own words.`),
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="s-label">PRISM Viva &amp; Oral Check</span>
          <h3 className="text-base font-extrabold m-0 mt-0.5">
            Active Recall Assessment · {topicTitle}
          </h3>
        </div>
        <button type="button" onClick={speakPrompt} className="s-chip m-0 text-xs font-bold">
          <Volume2 size={13} className="inline mr-1" /> Read Prompt Aloud
        </button>
      </div>

      <div className="rounded-xl border border-[#111218] bg-[#E9DFFF] text-[#111218] p-4 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase font-display">
          <HelpCircle size={14} /> Viva Question
        </div>
        <p className="text-sm font-bold m-0">
          In your own words, explain how “{topicTitle}” works, what inputs or assumptions matter, and
          one practical takeaway from this clip.
        </p>
      </div>

      <form onSubmit={evaluateAnswer} className="space-y-3">
        <textarea
          rows={4}
          aria-label="Your Viva answer"
          placeholder="Explain the mechanism clearly from memory..."
          className="w-full text-xs"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {segment && onJumpToSegment ? (
            <button
              type="button"
              onClick={() => onJumpToSegment(segment.start_seconds)}
              className="s-chip m-0 text-xs font-bold"
            >
              <BookOpen size={12} className="inline mr-1" /> Rewatch ({formatTime(segment.start_seconds)})
            </button>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={!answer.trim()}
            className="s-btn lime text-xs py-2 px-4 m-0"
          >
            Evaluate Explanation
          </button>
        </div>
      </form>

      {evaluation && (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold">Concept Coverage: {evaluation.score}%</span>
            <span className="badge-lime px-2 py-0.5 text-[10px] font-bold">
              {evaluation.matched.length}/{keyTerms.length} key terms
            </span>
          </div>
          <p className="text-xs text-[var(--muted)] m-0">{evaluation.feedback}</p>
          <div className="flex flex-wrap gap-1.5">
            {evaluation.matched.map((t) => (
              <span
                key={t}
                className="px-2 py-0.5 rounded bg-[#B8FF3D] text-[#111218] border border-[#111218] text-[10px] font-mono font-bold"
              >
                ✓ {t}
              </span>
            ))}
            {evaluation.missed.map((t) => (
              <span
                key={t}
                className="px-2 py-0.5 rounded bg-[#FFE7B3] text-[#111218] border border-[#111218] text-[10px] font-mono font-bold"
              >
                + {t}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
