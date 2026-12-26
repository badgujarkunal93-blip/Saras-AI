'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Scissors,
  Play,
  Sparkles,
  CheckCircle2,
  XCircle,
  Cpu,
  Database,
  ExternalLink,
  Video,
  Layers,
} from 'lucide-react';
import type { PythonVideoParseResult } from '@/lib/services/pythonMl';
import { extractYouTubeTrimParams, formatTime, parseTimeToken } from '@/lib/utils';
import { InteractiveLessonDemo } from '@/components/demo/InteractiveLessonDemo';
import type { StudySpaceData } from '@/components/study/NotebookLMWorkspace';

export function VideoTrimmerQuizStudio({
  spaces = [],
  activeNotebookId = '',
  onNotebookUpdated,
  onOpenVideo,
}: {
  spaces?: StudySpaceData[];
  activeNotebookId?: string;
  onNotebookUpdated?: (notebookId: string) => void;
  onOpenVideo?: (videoId: string) => void;
}) {
  const [url, setUrl] = useState('https://www.youtube.com/watch?v=aircAruvnKk');
  const [trimStartInput, setTrimStartInput] = useState('0:00');
  const [trimEndInput, setTrimEndInput] = useState('3:00');
  const [targetSegments, setTargetSegments] = useState('3');
  const [attachNotebookId, setAttachNotebookId] = useState(activeNotebookId);
  const [busy, setBusy] = useState(false);
  const [transcriptText, setTranscriptText] = useState('');
  const [error, setError] = useState('');
  const [parsed, setParsed] = useState<(PythonVideoParseResult & { dbVideoId?: string | null; attachedSource?: { id: string } | null }) | null>(null);
  const [activeSegIdx, setActiveSegIdx] = useState(0);
  const [useDemoPlayer, setUseDemoPlayer] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [datasetInfo, setDatasetInfo] = useState<{ total_samples: number; vocab_size: number; cliCommand?: string } | null>(null);

  useEffect(() => {
    if (activeNotebookId && !attachNotebookId) setAttachNotebookId(activeNotebookId);
  }, [activeNotebookId, attachNotebookId]);

  useEffect(() => {
    fetch('/api/video-parser')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.dataset) {
          setDatasetInfo({
            total_samples: d.dataset.total_samples,
            vocab_size: d.dataset.vocab_size,
            cliCommand: d.cliCommand,
          });
        }
      })
      .catch(() => {});
  }, []);

  function syncUrlParams(nextUrl: string) {
    setTranscriptText('');
    setUrl(nextUrl);
    const info = extractYouTubeTrimParams(nextUrl);
    if (info.startSeconds !== null) {
      setTrimStartInput(formatTime(info.startSeconds));
    }
    if (info.endSeconds !== null) {
      setTrimEndInput(formatTime(info.endSeconds));
    }
  }

  async function handleParse(overrideUrl?: string) {
    const targetUrl = (overrideUrl ?? url).trim();
    if (!targetUrl) return;
    setBusy(true);
    setError('');
    setAnswers({});
    setChecked({});
    setActiveSegIdx(0);
    try {
      const startSec = overrideUrl ? extractYouTubeTrimParams(targetUrl).startSeconds : parseTimeToken(trimStartInput);
      const endSec = overrideUrl ? (targetUrl === 'demo' ? 60 : extractYouTubeTrimParams(targetUrl).endSeconds) : parseTimeToken(trimEndInput);
      const res = await fetch('/api/video-parser', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: targetUrl,
          trimStart: startSec,
          trimEnd: endSec,
          targetSegments: Number(targetSegments) || 3,
          notebookId: attachNotebookId || undefined,
          transcriptText: overrideUrl || targetUrl === 'demo' ? undefined : transcriptText,
          saveToLibrary: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not parse video link.');
      setParsed(data);
      setUseDemoPlayer(data.source_type === 'demo');
      if (data.ml_metrics?.dataset) {
        setDatasetInfo((prev) => ({
          ...prev,
          total_samples: data.ml_metrics.dataset.total_samples,
          vocab_size: data.ml_metrics.dataset.vocab_size,
        }));
      }
      if (data.attachedSource && attachNotebookId) {
        onNotebookUpdated?.(attachNotebookId);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not parse video link.');
    } finally {
      setBusy(false);
    }
  }

  const activeSegment = parsed?.segments[activeSegIdx] || parsed?.segments[0];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#111218] bg-[var(--surface)] p-5 shadow-[4px_4px_0_#111218] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="s-label flex items-center gap-1.5">
              <Cpu size={13} /> Zero-Token Python ML Video Trimmer &amp; Quiz Parser
            </span>
            <h3 className="text-xl font-bold mt-1">
              Paste any video link, trim chapters &amp; auto-generate quizzes
            </h3>
          </div>
          {datasetInfo && (
            <div className="text-xs font-mono px-3 py-1.5 rounded-lg border border-[#111218] bg-[#b8ff3d] text-[#111218] font-bold flex items-center gap-2">
              <Database size={13} />
              <span>
                Dataset: {datasetInfo.total_samples} videos · {datasetInfo.vocab_size} concepts · 0 LLM tokens
              </span>
            </div>
          )}
        </div>

        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            handleParse();
          }}
        >
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              required
              aria-label="Video link to trim and parse"
              placeholder="Paste YouTube URL (?t=30), direct .mp4 link, or 'demo'"
              className="flex-1 min-w-[220px]"
              value={url}
              onChange={(e) => syncUrlParams(e.target.value)}
            />
            <button
              type="button"
              className="s-chip m-0"
              onClick={() => {
                setUrl('demo');
                setTrimStartInput('0:00');
                setTrimEndInput('1:00');
                handleParse('demo');
              }}
            >
              Load Demo Video
            </button>
            <button
              type="button"
              className="s-chip m-0"
              onClick={() => {
                const sample = 'https://www.youtube.com/watch?v=aircAruvnKk&t=30&end=240';
                syncUrlParams(sample);
                handleParse(sample);
              }}
            >
              Sample: Neural Nets (0:30–4:00)
            </button>
          </div>

          <details className="text-sm">
            <summary className="cursor-pointer">Add a transcript if captions are unavailable</summary>
            <textarea className="mt-2 w-full" rows={4} aria-label="Clip transcript"
              placeholder="0:00 First line of the video…" value={transcriptText}
              onChange={event => setTranscriptText(event.target.value)} />
          </details>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <label className="text-xs font-semibold block">
              Trim start (mm:ss or sec)
              <input
                type="text"
                aria-label="Video trim start"
                className="w-full mt-1"
                value={trimStartInput}
                onChange={(e) => setTrimStartInput(e.target.value)}
                placeholder="0:00"
              />
            </label>
            <label className="text-xs font-semibold block">
              Trim end (mm:ss or sec)
              <input
                type="text"
                aria-label="Video trim end"
                className="w-full mt-1"
                value={trimEndInput}
                onChange={(e) => setTrimEndInput(e.target.value)}
                placeholder="3:00"
              />
            </label>
            <label className="text-xs font-semibold block">
              Trimmed chapters
              <select
                aria-label="Target trimmed chapters"
                className="w-full mt-1"
                value={targetSegments}
                onChange={(e) => setTargetSegments(e.target.value)}
              >
                <option value="2">2 Trimmed Chapters</option>
                <option value="3">3 Trimmed Chapters</option>
                <option value="4">4 Trimmed Chapters</option>
              </select>
            </label>
            <label className="text-xs font-semibold block">
              Add to Notebook (optional)
              <select
                aria-label="Attach to notebook"
                className="w-full mt-1"
                value={attachNotebookId}
                onChange={(e) => setAttachNotebookId(e.target.value)}
              >
                <option value="">Dashboard studio only</option>
                {spaces.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button type="submit" disabled={busy} className="s-btn lime">
              <Scissors size={16} />
              <span>{busy ? 'Running Python ML Parser…' : 'Trim, Parse & Generate Quizzes'}</span>
            </button>
            <code className="text-[11px] text-[var(--muted)] overflow-x-auto">
              CLI: {datasetInfo?.cliCommand || 'npm run ml:parse -- --url "https://youtu.be/aircAruvnKk?t=30" --end 240'}
            </code>
          </div>
        </form>

        {error && (
          <p role="alert" className="text-sm font-semibold text-red-600">
            {error}
          </p>
        )}
      </div>

      {parsed && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Playable Video & Trimmed Chapters */}
          <div className="lg:col-span-7 rounded-2xl border border-[#111218] bg-[var(--surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="s-label">
                  {parsed.domain} · {formatTime(parsed.trim_start)}–{formatTime(parsed.trim_end)} ·{' '}
                  {parsed.ml_metrics.tokens_used} tokens used (~{parsed.ml_metrics.estimated_tokens_saved} saved)
                </span>
                <h3 className="text-lg font-bold mt-1">{parsed.title}</h3>
              </div>
              <div className="flex items-center gap-2">
                {parsed.source_type === 'youtube' && (
                  <button
                    type="button"
                    className="s-chip m-0 text-xs"
                    onClick={() => setUseDemoPlayer((v) => !v)}
                  >
                    <Video size={14} className="inline mr-1" />
                    {useDemoPlayer ? 'Use YouTube Player' : 'Use Demo Canvas'}
                  </button>
                )}
                {parsed.dbVideoId &&
                  (onOpenVideo ? (
                    <button
                      type="button"
                      onClick={() => onOpenVideo(parsed.dbVideoId!)}
                      className="s-btn text-xs"
                    >
                      Open Studio <ExternalLink size={13} />
                    </button>
                  ) : (
                    <Link href={'/notebook?video=' + parsed.dbVideoId} className="s-btn text-xs">
                      Open Studio <ExternalLink size={13} />
                    </Link>
                  ))}
              </div>
            </div>

            {useDemoPlayer || parsed.source_type === 'demo' ? (
              <InteractiveLessonDemo
                customLesson={{
                  title: parsed.title,
                  captions: parsed.transcript_items.slice(0, 4).map((t) => t.text),
                  notes: parsed.segments.map((s) => ({
                    time: formatTime(s.start_seconds),
                    text: s.title,
                    seconds: Math.min(12, s.order_index * 4),
                  })),
                  question:
                    activeSegment?.quiz_questions[0]?.question ||
                    'What is the core idea of this lesson?',
                  options: activeSegment?.quiz_questions[0]?.options || ['Concept A', 'Concept B'],
                  correctAnswer: activeSegment?.quiz_questions[0]?.correct_answer || 'Concept A',
                  explanation:
                    activeSegment?.quiz_questions[0]?.explanation || 'Verified by ML parser.',
                  mapNodes: parsed.segments.slice(0, 3).map((s) => ({
                    label: s.title.replace(/^\d+\.\s*/, '').slice(0, 18),
                    detail: s.summary,
                  })),
                }}
              />
            ) : parsed.source_type === 'direct' ? (
              <video
                key={`${parsed.canonical_url}-${activeSegment?.start_seconds ?? parsed.trim_start}`}
                controls
                className="w-full aspect-video rounded-xl border border-[#111218] bg-black"
                src={`${parsed.canonical_url}#t=${activeSegment?.start_seconds ?? parsed.trim_start},${activeSegment?.end_seconds ?? parsed.trim_end}`}
              />
            ) : (
              <div className="aspect-video w-full rounded-xl overflow-hidden border border-[#111218] bg-black">
                <iframe
                  key={`${parsed.video_id}-${activeSegment?.start_seconds ?? parsed.trim_start}-${activeSegment?.end_seconds ?? parsed.trim_end}`}
                  className="w-full h-full"
                  title={parsed.title}
                  src={`https://www.youtube.com/embed/${parsed.video_id}?start=${activeSegment?.start_seconds ?? parsed.trim_start}&end=${activeSegment?.end_seconds ?? parsed.trim_end}&rel=0`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            )}

            {/* Trimmed Chapters Selector */}
            <div className="space-y-2">
              <div className="s-label">Trimmed ML Chapters ({parsed.segments.length})</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {parsed.segments.map((seg, i) => (
                  <button
                    type="button"
                    key={seg.order_index}
                    onClick={() => setActiveSegIdx(i)}
                    aria-pressed={activeSegIdx === i}
                    className="text-left p-3 rounded-xl border transition-all"
                    style={{
                      background: activeSegIdx === i ? '#b8ff3d' : 'var(--paper)',
                      color: '#111218',
                      borderColor: '#111218',
                    }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono font-bold">
                      <span>
                        <Play size={11} className="inline mr-1" />
                        {formatTime(seg.start_seconds)} – {formatTime(seg.end_seconds)}
                      </span>
                      <span>{seg.quiz_questions.length} Qs</span>
                    </div>
                    <div className="font-bold text-xs mt-1">{seg.title}</div>
                  </button>
                ))}
              </div>
            </div>

            {parsed.keywords.length > 0 && (
              <div className="flex flex-wrap gap-1.5 items-center pt-1">
                <span className="s-label mr-1">TF-IDF Keywords:</span>
                {parsed.keywords.map((kw) => (
                  <span
                    key={kw}
                    className="text-[11px] font-mono px-2 py-0.5 rounded border border-[var(--line)] bg-[var(--paper)]"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Interactive Quizzes & Flashcards for Active Trimmed Segment */}
          <div className="lg:col-span-5 rounded-2xl border border-[#111218] bg-[var(--surface)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="s-label">Segment Checkpoint Quizzes</span>
                <h3 className="text-lg font-bold mt-1">{activeSegment?.title}</h3>
              </div>
              <Sparkles size={18} />
            </div>

            <p className="text-xs text-[var(--muted)] m-0">{activeSegment?.summary}</p>

            {parsed.attachedSource && (
              <p role="status" className="text-xs font-semibold p-2.5 rounded-lg bg-[#ddf6bd] text-[#111218] border border-[#111218]">
                Added trimmed chapters &amp; quizzes directly into your active Notebook!
              </p>
            )}

            <div className="space-y-4">
              {activeSegment?.quiz_questions.map((q, qi) => {
                const qKey = `${activeSegIdx}-${qi}`;
                const chosen = answers[qKey];
                const isChecked = checked[qKey];
                const isCorrect = chosen === q.correct_answer;

                return (
                  <div
                    key={qKey}
                    className="p-3.5 rounded-xl border border-[var(--line)] bg-[var(--paper)] space-y-2"
                  >
                    <div className="font-bold text-xs">
                      Q{qi + 1}. {q.question}
                    </div>
                    <div className="space-y-1.5">
                      {q.options.map((opt) => (
                        <button
                          type="button"
                          key={opt}
                          onClick={() => {
                            setAnswers((prev) => ({ ...prev, [qKey]: opt }));
                            setChecked((prev) => ({ ...prev, [qKey]: true }));
                          }}
                          className="w-full text-left p-2 rounded-lg border text-xs transition-all"
                          style={{
                            background:
                              isChecked && opt === q.correct_answer
                                ? '#ddf6bd'
                                : isChecked && chosen === opt && opt !== q.correct_answer
                                  ? '#ffd1c7'
                                  : chosen === opt
                                    ? '#e9dfff'
                                    : 'var(--surface)',
                            color: '#111218',
                            borderColor: '#111218',
                          }}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    {isChecked && (
                      <div className="text-xs flex items-start gap-1.5 pt-1">
                        {isCorrect ? (
                          <CheckCircle2 size={15} className="text-emerald-700 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle size={15} className="text-red-700 shrink-0 mt-0.5" />
                        )}
                        <span>{q.explanation}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {parsed.flashcards.length > 0 && (
              <details className="pt-2 border-t border-[var(--line)]">
                <summary className="text-xs font-bold cursor-pointer flex items-center gap-1.5">
                  <Layers size={14} /> Generated Flashcards ({parsed.flashcards.length})
                </summary>
                <div className="space-y-2 mt-2">
                  {parsed.flashcards.map((fc, fi) => (
                    <div
                      key={fi}
                      className="p-2.5 rounded-lg border border-[var(--line)] bg-[var(--paper)] text-xs"
                    >
                      <div className="font-bold">{fc.front}</div>
                      <div className="text-[var(--muted)] mt-1">{fc.back}</div>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
