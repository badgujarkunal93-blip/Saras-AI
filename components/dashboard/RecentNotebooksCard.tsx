'use client';

import { useState } from 'react';
import { NotebookPen } from 'lucide-react';

export function RecentNotebooksCard({
  notes,
}: {
  notes: { id: string; title: string }[];
}) {
  const [selectedId, setSelectedId] = useState(notes[0]?.id || '');

  function openInDashboard(id: string, tab: 'notebook' | 'video' | 'demo' = 'notebook') {
    setSelectedId(id);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (id) url.searchParams.set('notebook', id);
      else url.searchParams.delete('notebook');
      url.searchParams.set('tab', tab);
      window.history.replaceState({}, '', url.pathname + url.search);
      window.dispatchEvent(
        new CustomEvent('saras-open-dashboard-notebook', { detail: { id, tab } }),
      );
      document
        .getElementById('dashboard-studio-hub')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <section>
      <h2>
        <NotebookPen /> Recent notebooks
      </h2>
      {notes.map((n) => (
        <button
          type="button"
          key={n.id}
          className="s-row"
          aria-pressed={selectedId === n.id}
          onClick={() => openInDashboard(n.id, 'notebook')}
        >
          {n.title}
        </button>
      ))}
      <button
        type="button"
        className="s-row"
        onClick={() => openInDashboard(notes[0]?.id || '', 'notebook')}
      >
        + Open Notebook Studio in Dashboard
      </button>
    </section>
  );
}
