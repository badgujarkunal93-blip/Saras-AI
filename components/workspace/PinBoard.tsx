'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Pin, X } from 'lucide-react';

type Note = { id: string; topic: string; text: string };

export function PinBoard({ topic, prompt }: { topic: string; prompt: string }) {
  const [key, setKey] = useState('');
  const [notes, setNotes] = useState<Note[]>([]);
  const [error, setError] = useState('');
  const reduced = useReducedMotion();
  useEffect(() => {
    const controller = new AbortController();
    async function open() {
      try {
        const response = await fetch('/api/study-spaces/video', {
          cache: 'no-store',
          signal: controller.signal,
        });
        const { scope } = await response.json();
        if (!response.ok || !scope) throw Error();
        const storageKey = 'saras.board.' + scope;
        const saved = JSON.parse(sessionStorage.getItem(storageKey) || '[]');
        if (
          !Array.isArray(saved) ||
          !saved.every(
            (n) =>
              typeof n?.text === 'string' &&
              typeof n.topic === 'string' &&
              typeof n.id === 'string',
          )
        )
          throw Error();
        setNotes(saved);
        setKey(storageKey);
      } catch {
        if (!controller.signal.aborted)
          setError(
            'Storage unavailable. New pins will last only on this page.',
          );
      }
    }
    open();
    return () => controller.abort();
  }, []);
  function update(next: Note[]) {
    setNotes(next);
    if (key)
      try {
        sessionStorage.setItem(key, JSON.stringify(next));
      } catch {
        setError('Could not save these changes in this tab.');
      }
  }
  return (
    <section className="wide study-board" aria-label="Study whiteboard">
      <h2>
        <Pin aria-hidden />
        Study whiteboard
      </h2>
      <p>{prompt}</p>
      <form
        className="flex flex-wrap gap-2 items-center"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const text = String(new FormData(form).get('idea')).trim();
          if (!text) return;
          update([{ id: crypto.randomUUID(), topic, text }, ...notes]);
          form.reset();
        }}
      >
        <input
          className="flex-1 basis-48"
          name="idea"
          aria-label="Idea to pin"
          placeholder="Pin a question or observation"
          maxLength={300}
          required
        />
        <button className="s-btn lime" disabled={!key && !error}>
          Pin idea
        </button>
      </form>
      <p className="text-xs" aria-live="polite">
        {error ||
          notes.length + ' pins · Shared by Roadmap and Lab in this tab'}
      </p>
      <ul className="study-pins">
        {notes.map((note) => (
          <motion.li
            key={note.id}
            initial={reduced ? false : { scale: 0.98, y: 3 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.16 }}
          >
            <div className="flex items-center justify-between gap-1">
              <strong className="text-xs">{note.topic}</strong>
              <button
                aria-label={'Remove pin: ' + note.text}
                onClick={() => update(notes.filter((n) => n.id !== note.id))}
                className="p-2"
              >
                <X size={16} />
              </button>
            </div>
            {note.text}
          </motion.li>
        ))}
      </ul>
    </section>
  );
}
