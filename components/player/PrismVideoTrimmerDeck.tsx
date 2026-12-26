'use client';

import React, { useEffect, useState } from 'react';
import {
  Scissors,
  Play,
  Sparkles,
  Clock,
  Cpu,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Link2,
} from 'lucide-react';
import {
  extractYouTubeId,
  extractYouTubeTrimParams,
  formatTime,
  parseTimeToken,
} from '@/lib/utils';
import type { PythonVideoParseResult } from '@/lib/services/pythonMl';

export interface TrimmedClipApplied {
  parsed: PythonVideoParseResult & { dbVideoId?: string | null };
  sourceUrl: string;
}

export function PrismVideoTrimmerDeck({
  activeVideoId,
  activeYoutubeId,
  activeTitle,
  durationSeconds = 600,
  currentPlayerSeconds = 0,
  onApplyTrim,
  onSeekSeconds,
}: {
  activeVideoId: string;
  activeYoutubeId: string;
  activeTitle: string;
  durationSeconds?: number;
  currentPlayerSeconds?: number;
  onApplyTrim: (result: TrimmedClipApplied) => void;
  onSeekSeconds?: (seconds: number) => void;
}) {
  const defaultDuration = Math.max(durationSeconds || 480, 180);
  const [expanded, setExpanded] = useState(true);
  const [urlInput, setUrlInput] = useState(
    activeYoutubeId === 'saturn-demo'
      ? 'demo'
      : activeYoutubeId
      ? `https://www.youtube.com/watch?v=${activeYoutubeId}`
      : '',
  );
  const [trimStartInput, setTrimStartInput] = useState('0:00');
  const [trimEndInput, setTrimEndInput] = useState(
    formatTime(Math.min(defaultDuration, 180)),
  );
  const [segmentCount, setSegmentCount] = useState(3);
  const [busy, setBusy] = useState(false);
  const [transcriptText, setTranscriptText] = useState('');
  const [error, setError] = useState('');
  const [lastResult, setLastResult] = useState<PythonVideoParseResult | null>(null);

  useEffect(() => {
    setTranscriptText('');
    if (activeYoutubeId === 'saturn-demo') {
      setUrlInput('demo');
      return;
    }
    if (activeYoutubeId) {
      setUrlInput(`https://www.youtube.com/watch?v=${activeYoutubeId}`);
    }
    const safeEnd = Math.min(Math.max(durationSeconds || 480, 90), 240);
    setTrimStartInput('0:00');
    setTrimEndInput(formatTime(safeEnd));
    setError('');
  }, [activeVideoId, activeYoutubeId, durationSeconds]);

  const parsedStart = Math.max(0, parseTimeToken(trimStartInput) ?? 0);
  const timelineMax = Math.max(
    defaultDuration,
    (parseTimeToken(trimEndInput) ?? 180) + 30,
    120,
  );
  const parsedEnd = Math.max(
    parsedStart + 15,
    Math.min(timelineMax, parseTimeToken(trimEndInput) ?? 180),
  );

  const leftPct = Math.max(0, Math.min(96, (parsedStart / timelineMax) * 100));
  const widthPct = Math.max(4, Math.min(100 - leftPct, ((parsedEnd - parsedStart) / timelineMax) * 100));
  const playheadPct = Math.max(
    0,
    Math.min(100, (Math.max(0, currentPlayerSeconds) / timelineMax) * 100),
  );

  function syncUrlAndTrim(nextUrl: string) {
    setTranscriptText('');
    setUrlInput(nextUrl);
    setError('');
    const extracted = extractYouTubeTrimParams(nextUrl);
    if (extracted.startSeconds != null) {
      setTrimStartInput(formatTime(extracted.startSeconds));
    }
    if (extracted.endSeconds != null && extracted.endSeconds > (extracted.startSeconds ?? 0)) {
      setTrimEndInput(formatTime(extracted.endSeconds));
    }
  }

  function applyPreset(startSec: number, endSec: number) {
    const safeStart = Math.max(0, Math.floor(startSec));
    const safeEnd = Math.max(safeStart + 15, Math.floor(endSec));
    setTrimStartInput(formatTime(safeStart));
    setTrimEndInput(formatTime(safeEnd));
    setError('');
  }

  async function runTrimParser(override?: {
    url?: string;
    startSec?: number;
    endSec?: number;
    title?: string;
  }) {
    const rawUrl = (override?.url ?? urlInput).trim();
    const isDemo = rawUrl.toLowerCase() === 'demo' || rawUrl.toLowerCase() === 'saturn-demo' || !rawUrl;
    if (!isDemo && !extractYouTubeId(rawUrl)) {
      setError('Paste a valid YouTube link or click Load Demo Clip.');
      return;
    }

    const reqStart = override?.startSec ?? parsedStart;
    const reqEnd = override?.endSec ?? parsedEnd;

    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/video-parser', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: isDemo ? 'demo' : rawUrl,
          trimStart: reqStart,
          trimEnd: reqEnd,
          targetSegments: segmentCount,
          title: override?.title || (isDemo ? 'Saturn & its rings — Trimmed Clip' : undefined),
          transcriptText: isDemo || override?.url ? undefined : transcriptText,
          saveToLibrary: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not trim video link.');
      setLastResult(data);
      onApplyTrim({ parsed: data, sourceUrl: rawUrl });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Trimming failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="prism-hero-trimmer"
      aria-label="PRISM Video Trimmer Studio"
      className="rounded-2xl border-2 border-[#111218] bg-[var(--surface)] shadow-[4px_4px_0_#111218] overflow-hidden"
    >
      {/* PRISM Trimmer Header Strip */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--line)] bg-[var(--paper)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#B8FF3D] text-[#111218] border border-[#111218] text-[11px] font-extrabold font-display uppercase tracking-wide">
            <Scissors size={13} /> Main Trimmer Studio
          </span>
          <span className="px-2 py-0.5 rounded-md bg-[#E9DFFF] text-[#111218] border border-[#111218] text-[10px] font-mono font-bold">
            0 Tokens · Python ML + TF-IDF
          </span>
          <span className="text-xs font-mono text-[var(--muted)] truncate max-w-[260px] sm:max-w-xs">
            Clip: {formatTime(parsedStart)} – {formatTime(parsedEnd)} ({formatTime(parsedEnd - parsedStart)})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="s-chip m-0 text-xs font-bold"
            onClick={() => {
              setUrlInput('demo');
              applyPreset(0, 60);
              void runTrimParser({
                url: 'demo',
                startSec: 0,
                endSec: 60,
                title: 'Saturn & its rings — Trimmed Clip',
              });
            }}
            disabled={busy}
          >
            <Play size={12} className="inline mr-1" /> Load Demo Clip
          </button>
          <button
            type="button"
            className="s-chip m-0 text-xs font-bold"
            onClick={() => setExpanded((e) => !e)}
            aria-expanded={expanded}
          >
            {expanded ? <ChevronUp size={13} className="inline mr-1" /> : <ChevronDown size={13} className="inline mr-1" />}
            {expanded ? 'Minimize' : 'Expand Trimmer'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-4 sm:p-5 space-y-4">
          <details className="text-sm">
            <summary className="cursor-pointer">Add a transcript if captions are unavailable</summary>
            <textarea className="mt-2 w-full" rows={4} aria-label="Clip transcript"
              placeholder="0:00 First line of the video…" value={transcriptText}
              onChange={event => setTranscriptText(event.target.value)} />
          </details>
          {/* Row 1: Link Input + Submit */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
            <label className="lg:col-span-6 block text-xs font-bold space-y-1">
              <span className="flex items-center gap-1.5 text-[11px] font-mono uppercase text-[var(--muted)]">
                <Link2 size={12} /> YouTube URL (supports ?t= and &amp;end= timestamps)
              </span>
              <div className="flex gap-2">
                <input
                  type="url"
                  aria-label="Trim YouTube video URL"
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full text-xs"
                  value={urlInput}
                  onChange={(e) => syncUrlAndTrim(e.target.value)}
                />
                {activeYoutubeId && (
                  <button
                    type="button"
                    title="Reset URL to active lesson"
                    onClick={() =>
                      syncUrlAndTrim(`https://www.youtube.com/watch?v=${activeYoutubeId}`)
                    }
                    className="s-chip m-0 text-xs shrink-0 px-2.5"
                  >
                    <RotateCcw size={13} />
                  </button>
                )}
              </div>
            </label>

            <label className="lg:col-span-2 block text-xs font-bold space-y-1">
              <span className="text-[11px] font-mono uppercase text-[var(--muted)] block">
                Start (MM:SS)
              </span>
              <input
                type="text"
                aria-label="Trim start time"
                className="w-full text-xs font-mono"
                value={trimStartInput}
                onChange={(e) => setTrimStartInput(e.target.value)}
              />
            </label>

            <label className="lg:col-span-2 block text-xs font-bold space-y-1">
              <span className="text-[11px] font-mono uppercase text-[var(--muted)] block">
                End (MM:SS)
              </span>
              <input
                type="text"
                aria-label="Trim end time"
                className="w-full text-xs font-mono"
                value={trimEndInput}
                onChange={(e) => setTrimEndInput(e.target.value)}
              />
            </label>

            <label className="lg:col-span-2 block text-xs font-bold space-y-1">
              <span className="flex items-center gap-1 text-[11px] font-mono uppercase text-[var(--muted)]">
                <SlidersHorizontal size={11} /> Quiz Cuts
              </span>
              <select
                aria-label="Trim chapter count"
                className="w-full text-xs"
                value={segmentCount}
                onChange={(e) => setSegmentCount(Number(e.target.value))}
              >
                {[2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} checkpoints
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Row 2: Visual PRISM Range Timeline Bar */}
          <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
              <span className="font-bold text-[var(--text)]">
                ACTIVE CLIP WINDOW · {formatTime(parsedStart)} → {formatTime(parsedEnd)}
              </span>
              <span className="text-[var(--muted)]">
                Playing: {formatTime(Math.floor(currentPlayerSeconds))} / {formatTime(timelineMax)}
              </span>
            </div>

            {/* Proportional Clip Bar + Split Ticks + Playhead */}
            <div className="relative h-7 rounded-lg border border-[#111218] bg-[var(--surface)] overflow-hidden">
              {/* Highlighted Active Clip */}
              <div
                className="absolute top-0 bottom-0 bg-[#B8FF3D] border-x-2 border-[#111218] transition-all"
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
              />
              {/* Segment Split Lines */}
              {Array.from({ length: segmentCount - 1 }, (_, i) => {
                const splitSec =
                  parsedStart + ((parsedEnd - parsedStart) * (i + 1)) / segmentCount;
                const splitPct = Math.max(0, Math.min(100, (splitSec / timelineMax) * 100));
                return (
                  <div
                    key={i}
                    className="absolute top-0 bottom-0 w-0.5 bg-[#73639c]/70 pointer-events-none"
                    style={{ left: `${splitPct}%` }}
                    title={`Split at ${formatTime(Math.round(splitSec))}`}
                  />
                );
              })}
              {/* Current Playhead */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-[#111218] pointer-events-none"
                style={{ left: `${playheadPct}%` }}
              />
            </div>

            {/* Dual Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center gap-2 text-[11px] font-mono text-[var(--muted)]">
                <span className="shrink-0 w-12">In: {formatTime(parsedStart)}</span>
                <input
                  type="range"
                  aria-label="Trim start slider"
                  min={0}
                  max={Math.max(15, parsedEnd - 15)}
                  step={5}
                  value={parsedStart}
                  onChange={(e) => {
                    const nextStart = Number(e.target.value);
                    setTrimStartInput(formatTime(nextStart));
                  }}
                  className="w-full accent-[#b8ff3d] cursor-pointer"
                />
              </label>
              <label className="flex items-center gap-2 text-[11px] font-mono text-[var(--muted)]">
                <span className="shrink-0 w-12">Out: {formatTime(parsedEnd)}</span>
                <input
                  type="range"
                  aria-label="Trim end slider"
                  min={parsedStart + 15}
                  max={timelineMax}
                  step={5}
                  value={parsedEnd}
                  onChange={(e) => {
                    const nextEnd = Number(e.target.value);
                    setTrimEndInput(formatTime(nextEnd));
                  }}
                  className="w-full accent-[#b8ff3d] cursor-pointer"
                />
              </label>
            </div>

            {/* Quick Presets + Player Sync + Primary Trim Button */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  className="s-chip m-0 text-[11px]"
                  onClick={() => applyPreset(0, 90)}
                >
                  90s Micro
                </button>
                <button
                  type="button"
                  className="s-chip m-0 text-[11px]"
                  onClick={() => applyPreset(0, 180)}
                >
                  3m Focus
                </button>
                <button
                  type="button"
                  className="s-chip m-0 text-[11px]"
                  onClick={() => applyPreset(0, Math.min(defaultDuration, 300))}
                >
                  5m Deep Dive
                </button>
                <button
                  type="button"
                  className="s-chip m-0 text-[11px]"
                  onClick={() => applyPreset(0, defaultDuration)}
                >
                  Full ({formatTime(defaultDuration)})
                </button>
                {currentPlayerSeconds > 0 && (
                  <>
                    <button
                      type="button"
                      className="s-chip m-0 text-[11px] font-bold"
                      onClick={() => applyPreset(currentPlayerSeconds, Math.max(currentPlayerSeconds + 60, parsedEnd))}
                    >
                      <Clock size={11} className="inline mr-1" /> Set In @ {formatTime(Math.floor(currentPlayerSeconds))}
                    </button>
                    <button
                      type="button"
                      className="s-chip m-0 text-[11px] font-bold"
                      onClick={() => applyPreset(parsedStart, Math.max(parsedStart + 15, currentPlayerSeconds))}
                    >
                      Set Out @ {formatTime(Math.floor(currentPlayerSeconds))}
                    </button>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onSeekSeconds && (
                  <button
                    type="button"
                    className="s-chip m-0 text-xs font-bold"
                    onClick={() => onSeekSeconds(parsedStart)}
                  >
                    <Play size={12} className="inline mr-1" /> Jump to {formatTime(parsedStart)}
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runTrimParser()}
                  className="s-btn lime text-xs py-2 px-4 m-0"
                >
                  <Sparkles size={14} />
                  {busy ? 'Trimming & Parsing…' : 'Trim & Generate Quizzes'}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-bold text-rose-500 m-0">
              {error}
            </p>
          )}

          {/* Last Trim Analytics Strip */}
          {lastResult && (
            <div className="rounded-xl border border-[var(--line)] bg-[#DCEEFF] text-[#111218] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 font-bold">
                  <Cpu size={13} /> Trimmed “{lastResult.title}”
                </span>
                <span className="font-mono text-[11px]">
                  ({formatTime(lastResult.trim_start)}–{formatTime(lastResult.trim_end)}) ·{' '}
                  {lastResult.segments.length} quiz chapters · {lastResult.ml_metrics.tokens_used} tokens
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {lastResult.keywords.slice(0, 5).map((kw) => (
                  <span
                    key={kw}
                    className="px-2 py-0.5 rounded bg-white/80 border border-[#111218]/40 text-[10px] font-mono font-bold"
                  >
                    #{kw}
                  </span>
                ))}
              </div>
            </div>
          )}

          {!lastResult && activeTitle && (
            <div className="text-[11px] font-mono text-[var(--muted)] flex flex-wrap items-center justify-between gap-2">
              <span>Ready to trim: {activeTitle}</span>
              <span>Adjust timeline handles or paste any link to slice chapters &amp; quizzes cleanly.</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
