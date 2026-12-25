'use client';

import {NotebookTools} from './NotebookTools';
import { useState, useEffect, useRef } from 'react';
import { Download, Files, NotebookPen, Sparkles, Scissors } from 'lucide-react';
import type { StudySpaceData, StudyNoteItem } from '@/components/study/NotebookLMWorkspace';
import { extractYouTubeId, parseTimeToken } from '@/lib/utils';

async function api(url: string, body?: unknown, method = body ? 'POST' : 'GET') {
  if(url.startsWith('/local-'))return (await import('./browserLessons')).browserApi(url,body,method);
  const res = await fetch('/api/study-spaces' + url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw Error(res.status === 400 ? data.error : 'Notebook unavailable. Please retry.');
  if(!url && method==='GET')data.spaces=[...(await (await import('./browserLessons')).browserLibrary().catch(()=>[])),...data.spaces];
  if(data.localSpace)await (await import('./browserLessons')).browserApi('/'+data.id+'/attach',data.localSpace.sources[0],'POST');
  return data;
}

async function readLocalFile(file: File) {
  if (file.size > 10000000) throw Error('Choose a file under 10 MB.');
  if (/\.(txt|csv|md)$/i.test(file.name)) return file.text();
  if (!/\.pdf$/i.test(file.name)) throw Error('Choose a PDF, TXT, Markdown or CSV file.');
  const pdf = await import('pdfjs-dist');
  pdf.GlobalWorkerOptions.workerSrc = '/pdf-worker';
  const doc = await pdf.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  try {
    if (doc.numPages > 200) throw Error('Choose a PDF with up to 200 pages.');
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const text = await page.getTextContent();
      pages.push(text.items.map((item) => ('str' in item ? item.str : '')).join(' '));
    }
    if (!pages.join('').trim()) throw Error('This PDF needs OCR. Paste the text instead.');
    return pages.join('\f');
  } finally {
    await doc.destroy();
  }
}

function Editor({ space, note, onSaved }: { space: string; note: StudyNoteItem; onSaved:(value:string)=>void }) {
  const [text, set] = useState(note.content);
  const [saved, save] = useState(note.content);
  const [status, report] = useState('Saved');
  const pending = useRef(false);
  const latest = useRef({ text, saved });
  latest.current = { text, saved };
  const request = useRef<Promise<unknown>>();

  useEffect(
    () => () => {
      const { text, saved } = latest.current;
      if (text !== saved) {
        const flush = () => api(space + '/notes', { note_id: note.id, content: text }, 'PUT');
        void Promise.resolve(request.current)
          .then(flush, flush)
          .catch(() => {});
      }
    },
    [space, note.id],
  );

  useEffect(() => {
    if (text === saved || pending.current || status === 'Retry save') return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    const t = setTimeout(async () => {
      pending.current = true;
      report('Saving…');
      try {
        request.current = api(space + '/notes', { note_id: note.id, content: text }, 'PUT');
        await request.current;
        save(text);
        onSaved(text);
        report('Saved');
      } catch {
        report('Retry save');
      } finally {
        pending.current = false;
      }
    }, 500);
    return () => {
      clearTimeout(t);
      window.removeEventListener('beforeunload', warn);
    };
  }, [text, saved, note.id, space, status, onSaved]);

  return (
    <>
      <textarea
        aria-label="Personal notes"
        rows={12}
        placeholder="Write your notes here…"
        value={text}
        onChange={(e) => set(e.target.value)}
      />
      <div className="flex items-center justify-between gap-2">
        <button type="button" disabled={status !== 'Retry save'} onClick={() => report('Saving…')}>
          {status === 'Retry save' ? status : text === saved ? 'Saved' : 'Saving…'}
        </button>
        <a
          download={note.title + '.md'}
          href={'data:text/markdown;charset=utf-8,' + encodeURIComponent(text)}
        >
          <Download className="inline" size={15} /> Export
        </a>
      </div>
    </>
  );
}

export function NotebookPanel({
  id,
  refreshToken = 0,
}: {
  id: string;
  refreshToken?: number;
}) {
  const path = '/' + encodeURIComponent(id);
  const [space, open] = useState<StudySpaceData>();
  const [noteId, select] = useState('');
  const [busy, set] = useState(false);
  const [error, fail] = useState('');
  const [filter, search] = useState('');
  const [left, width] = useState(26);
  const [right, size] = useState(29);
  const [trimStartStr, setTrimStartStr] = useState('');
  const [trimEndStr, setTrimEndStr] = useState('');

  async function run(task: () => Promise<void>) {
    set(true);
    fail('');
    try {
      await task();
      open((await api(path)).space);
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Please retry');
    } finally {
      set(false);
    }
  }

  useEffect(() => {
    let active = true;
    api(path)
      .then((d) => {
        if (active) open(d.space);
      })
      .catch(() => fail('Notebook unavailable. Choose another notebook.'));
    return () => {
      active = false;
    };
  }, [path, refreshToken]);

  const note = space?.notes.find((n) => n.id === noteId) || space?.notes[0];
  const messages = space?.conversations[0]?.messages;

  function ask(question: string) {
    return run(async () => {
      await api(path + '/chat', { question });
    });
  }

  return (
    <>
      {error && <p role="alert">{error}</p>}
      {!space ? (
        !error && <p className="text-sm">Loading notebook…</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="m-0">{space.title}</h2>
            <span className="text-xs font-mono text-[var(--muted)]">
              {space.sources.length} source{space.sources.length === 1 ? '' : 's'} ·{' '}
              {space.notes.length} note{space.notes.length === 1 ? '' : 's'}
            </span>
          </div>
           {id.startsWith('local-')&&<p role="status">Saved in this browser for your current session. Export notes before clearing site data or signing out.</p>}
          <NotebookTools space={space} ask={ask}/>
          <div className="s-studio" style={{ gridTemplateColumns: left + '% 1fr ' + right + '%' }}>
            <section>
              <h2>
                <Files /> Sources
              </h2>
              <input
                className="s-resize"
                type="range"
                aria-label="Source panel width"
                min="20"
                max="32"
                value={left}
                onChange={(e) => width(+e.target.value)}
              />
              <input
                placeholder="Search source text"
                aria-label="Search sources"
                value={filter}
                onChange={(e) => search(e.target.value)}
              />
              {space.sources
                .filter((s) => (s.title + (s.raw_text || '')).toLowerCase().includes(filter.toLowerCase()))
                .map((s) => (
                  <details key={s.id}>
                    <summary>{s.title}</summary>
                    <p className="whitespace-pre-wrap max-h-64 overflow-auto">{s.raw_text}</p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (confirm('Remove this source?'))
                          run(async () => {
                            await api(path + '/sources?source_id=' + s.id, undefined, 'DELETE');
                          });
                      }}
                    >
                      Remove source
                    </button>
                  </details>
                ))}
              <p>PDF, TXT, Markdown or CSV</p>
              <input
                type="file"
                aria-label="Upload source"
                accept=".txt,.md,.csv,.pdf"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file)
                    run(async () => {
                      await api(path + '/sources', { title: file.name, text: await readLocalFile(file) });
                    });
                  e.target.value = '';
                }}
              />
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const data = new FormData(form);
                  const text = String(data.get('text')).trim();
                  const trimStart = parseTimeToken(trimStartStr);
                  const trimEnd = parseTimeToken(trimEndStr);
                  const isYouTube = text.includes('/') && Boolean(extractYouTubeId(text));
                  run(async () => {
                    await api(isYouTube ? '/video' : path + '/sources', {
                      spaceId:id, url:text, title: data.get('title'),
                      text,
                      youtube: isYouTube,
                      ...(trimStart !== null ? { trimStart } : {}),
                      ...(trimEnd !== null ? { trimEnd } : {}),
                    });
                    form.reset();
                    setTrimStartStr('');
                    setTrimEndStr('');
                  });
                }}
              >
                <input
                  required
                  name="title"
                  placeholder="Source title"
                  aria-label="Source title"
                  maxLength={150}
                />
                <textarea
                  rows={4}
                  required
                  name="text"
                  placeholder="Paste text or a YouTube link"
                  data-lesson-url aria-label="Source content"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Trim start (0:30)"
                    aria-label="Trim start time"
                    value={trimStartStr}
                    onChange={(e) => setTrimStartStr(e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Trim end (3:00)"
                    aria-label="Trim end time"
                    value={trimEndStr}
                    onChange={(e) => setTrimEndStr(e.target.value)}
                  />
                </div>
                <button disabled={busy} className="s-btn w-full mt-1">
                  <Scissors size={14} /> Add source
                </button>
              </form>
            </section>
            <section>
              <h2>
                <Sparkles /> Ask your sources
              </h2>
              <p>Ask a question about your sources. Without an AI connection, Saras shows matching passages.</p>
              <div className="s-chat">
                {messages
                  ?.slice()
                  .reverse()
                  .map((m) => (
                    <article key={m.id}>
                      <b>{m.role === 'user' ? 'You' : 'Saras'}</b>
                      <p className="whitespace-pre-wrap">{m.content}</p>
                      {m.citations.map((c, i) => (
                        <details key={i}>
                          <summary>
                            {c.source_title} · {c.page_or_time}
                          </summary>
                          {c.excerpt}
                        </details>
                      ))}
                    </article>
                  ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = e.currentTarget;
                  ask(String(new FormData(f).get('question')));
                  f.reset();
                }}
              >
                <textarea
                  aria-label="Ask a question"
                  required
                  name="question"
                  maxLength={3000}
                  placeholder="Ask a question…"
                />
                <button disabled={busy || !space.sources.length} className="s-btn lime">
                  Ask Saras
                </button>
              </form>
              <div className="flex gap-2 flex-wrap">
                {['Summarise key ideas', 'Create practice questions', 'Make flashcards'].map((label) => (
                  <button
                    type="button"
                    disabled={busy || !space.sources.length}
                    className="s-chip"
                    key={label}
                    onClick={() => ask(label)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p role="status">
                {busy ? 'Working…' : !space.sources.length ? 'Add a source to start.' : ''}
              </p>
            </section>
            <section>
              <h2>
                <NotebookPen /> My notes
              </h2>
              <input
                className="s-resize"
                type="range"
                aria-label="Notes panel width"
                min="20"
                max="34"
                value={right}
                onChange={(e) => size(+e.target.value)}
              />
              {note && (
                <>
                  <select
                    aria-label="Choose note"
                    value={note.id}
                    onChange={(e) => select(e.target.value)}
                  >
                    {space.notes.map((n) => (
                      <option value={n.id} key={n.id}>
                        {n.title}
                      </option>
                    ))}
                  </select>
                  {space.notes.map((n) => (
                    <div hidden={note.id !== n.id} key={n.id}>
                      <Editor space={path} note={n} onSaved={content=>open(current=>current && ({
                        ...current, notes:current.notes.map(item=>item.id===n.id?{...item,content}:item)
                      }))} />
                    </div>
                  ))}
                </>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = e.currentTarget;
                  run(async () => {
                    const { note } = await api(path + '/notes', { title: new FormData(f).get('title') });
                    select(note.id);
                    f.reset();
                  });
                }}
              >
                <input required name="title" aria-label="New note title" placeholder="New note title" />
                <button disabled={busy} className="s-btn">
                  + Create note
                </button>
              </form>
            </section>
          </div>
        </>
      )}
    </>
  );
}

export function EmbeddedNotebookStudio({
  activeId,
  onSelectId,
  spaces: externalSpaces,
  onSpacesChange,
  refreshToken = 0,
  emptyHint,
}: {
  activeId: string;
  onSelectId: (id: string) => void;
  spaces?: StudySpaceData[];
  onSpacesChange?: (spaces: StudySpaceData[]) => void;
  refreshToken?: number;
  emptyHint?: React.ReactNode;
}) {
  const [internalSpaces, setInternalSpaces] = useState<StudySpaceData[]>(externalSpaces || []);
  const [error, setError] = useState(false);
  const onSpacesChangeRef = useRef(onSpacesChange);
  onSpacesChangeRef.current = onSpacesChange;

  const spaces = externalSpaces ?? internalSpaces;

  useEffect(() => {
    let active = true;
    api('')
      .then((data) => {
        if (!active) return;
        setInternalSpaces(data.spaces || []);
        onSpacesChangeRef.current?.(data.spaces || []);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [activeId, refreshToken]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {spaces.map((s) => (
            <button
              type="button"
              className="s-chip"
              aria-pressed={activeId === s.id}
              key={s.id}
              onClick={() => onSelectId(s.id)}
            >
              {s.title}
            </button>
          ))}
        </div>
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            try {
              const { space } = await api('', { title: new FormData(f).get('title') });
              f.reset();
              const next = [space, ...spaces.filter((x) => x.id !== space.id)];
              setInternalSpaces(next);
              onSpacesChange?.(next);
              onSelectId(space.id);
            } catch {
              setError(true);
            }
          }}
        >
          <input name="title" required placeholder="Notebook title" aria-label="Notebook title" />
          <button className="s-btn lime">+ New notebook</button>
        </form>
      </div>
      {error && (
        <button type="button" className="s-btn" onClick={() => location.reload()}>
          Unable to access library. Retry
        </button>
      )}
      {activeId ? (
        <NotebookPanel key={activeId} id={activeId} refreshToken={refreshToken} />
      ) : (
        emptyHint || (
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6">
            <h3>Select or create a notebook above</h3>
            <p>
              Open any notebook right inside your dashboard to manage PDF/text/video sources, ask
              citation-backed questions, and autosave study notes without redirecting away.
            </p>
          </div>
        )
      )}
    </div>
  );
}
