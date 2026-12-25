'use client';
import { useState } from 'react';
import { formatTime } from '@/lib/utils';
import type { TranscriptItem } from '@/lib/services/transcript';
export function Transcript({
  id,
  time,
  player,
}: {
  id: string;
  time: number;
  player: { setPlaybackRate: (n: number) => void } | null;
}) {
  const [items, set] = useState<TranscriptItem[]>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(false),
    [query, search] = useState('');
  async function load() {
    if (items || busy) return;
    wait(true);
    fail(false);
    try {
      const r = await fetch('/api/transcript?id=' + encodeURIComponent(id));
      if (!r.ok) throw Error();
      set((await r.json()).items);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="bg-[var(--surface)] text-[var(--text)] rounded-2xl border border-[var(--line)] p-4 text-sm">
      <label className="float-right">
        Speed{' '}
        <select
          className="bg-transparent"
          disabled={!player}
          defaultValue={1}
          onChange={(e) => player?.setPlaybackRate(Number(e.target.value))}
        >
          {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((rate) => (
            <option key={rate} value={rate}>
              {rate}×
            </option>
          ))}
        </select>
      </label>
      <details
        onToggle={(e) => {
          if (e.currentTarget.open) load();
        }}
      >
        <summary className="cursor-pointer font-bold">Transcript</summary>
        {busy ? (
          'Loading captions…'
        ) : error ? (
          <button onClick={load}>Could not load captions. Retry</button>
        ) : items?.length ? (
          <>
            <input
              className="my-3 w-full border border-[var(--line)] bg-[var(--paper)] text-[var(--text)] rounded-lg p-2"
              placeholder="Search captions"
              aria-label="Search captions"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <div className="max-h-64 overflow-y-auto">
              {items.map(
                (item, i) =>
                  item.text.toLowerCase().includes(query.toLowerCase()) && (
                    <button
                      key={i}
                      className={
                        'w-full text-left p-2 rounded ' +
                        (time >= item.offset &&
                        time < (items[i + 1]?.offset ?? item.offset + item.duration)
                          ? 'bg-[#b8ff3d] text-[#111218]'
                          : 'hover:bg-[var(--paper)]')
                      }
                      disabled={!player}
                      onClick={() =>
                        window.dispatchEvent(
                          new CustomEvent('seek-video-player', { detail: { seconds: item.offset } }),
                        )
                      }
                    >
                      <b className="mr-2">{formatTime(item.offset)}</b>
                      {item.text}
                    </button>
                  ),
              )}
            </div>
          </>
        ) : (
          'Captions are unavailable for this video.'
        )}
      </details>
    </div>
  );
}
