import Link from "next/link";
import type { ReactNode } from "react";
export type DashboardLessonTab =
  "segments" | "notes" | "flashcards" | "quiz_bank" | "projects";
export function OpenDashboardVideoButton({
  videoId,
  lessonTab = "segments",
  className = "s-btn",
  children,
}: {
  videoId: string;
  lessonTab?: DashboardLessonTab;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={"/video/" + encodeURIComponent(videoId) + "?tab=" + lessonTab}
      className={className}
    >
      {children}
    </Link>
  );
}
