'use client';

import type { MouseEvent, ReactNode } from 'react';

export type DashboardLessonTab = 'segments' | 'notes' | 'flashcards' | 'quiz_bank' | 'projects';

export function OpenDashboardVideoButton({
  videoId,
  lessonTab = 'segments',
  className = 's-btn',
  children,
}: {
  videoId: string;
  lessonTab?: DashboardLessonTab;
  className?: string;
  children: ReactNode;
}) {
  function handleClick(e: MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('tab', 'modules');
    url.searchParams.set('video', videoId);
    if (lessonTab !== 'segments') url.searchParams.set('lessonTab', lessonTab);
    else url.searchParams.delete('lessonTab');
    window.history.replaceState({}, '', url.pathname + url.search);
    window.dispatchEvent(
      new CustomEvent('saras-open-dashboard-video', { detail: { videoId, tab: lessonTab } }),
    );
    document
      .getElementById('dashboard-studio-hub')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <a
      href={`?tab=modules&video=${encodeURIComponent(videoId)}${
        lessonTab !== 'segments' ? `&lessonTab=${lessonTab}` : ''
      }#dashboard-studio-hub`}
      onClick={handleClick}
      className={className}
    >
      {children}
    </a>
  );
}
