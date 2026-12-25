"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { NotebookPanel } from "@/components/notebook/EmbeddedNotebookStudio";
import { NotebookLibrary } from "@/components/notebook/NotebookLibrary";
import {
  LessonChoice,
  requestLesson,
} from "@/components/notebook/LessonChoice";
import Review from "./Review";

function PreviousLesson({ video }: { video: string }) {
  const query = useSearchParams();
  const [record, setRecord] = useState<{
    title: string;
    youtube_video_id: string;
  } | null>();
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/videos/" + encodeURIComponent(video), {
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setRecord(data?.video ?? null))
      .catch(() => {
        if (!controller.signal.aborted) setRecord(null);
      });
    return () => controller.abort();
  }, [video]);
  return (
    <section className="book-card space-y-4">
      {record === undefined ? (
        <p role="status">Checking saved lesson…</p>
      ) : record ? (
        <>
          <h1>{record.title}</h1>
          <p>
            Create a separate notebook using this video’s captions or continue
            in the original player.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              className="s-btn lime"
              onClick={() =>
                requestLesson(
                  "https://www.youtube.com/watch?v=" + record.youtube_video_id,
                )
              }
            >
              Create video notebook
            </button>
            <Link
              className="s-chip"
              href={
                "/video/" + encodeURIComponent(video) + "?" + query.toString()
              }
            >
              Original player
            </Link>
          </div>
        </>
      ) : (
        <>
          <h1>Reopen your lesson</h1>
          <p>
            This link is unavailable. Paste the original YouTube link to start a
            new notebook.
          </p>
          <div className="lesson-recover">
            <LessonChoice />
          </div>
        </>
      )}
    </section>
  );
}
function Library() {
  const params = useSearchParams();
  const id = params.get("id"),
    video = params.get("video"),
    review = params.get("view") === "review";
  if (!id && !video && !review) return <NotebookLibrary />;
  return (
    <div className="s-hub space-y-5">
      <nav className="flex flex-wrap gap-4 text-sm">
        <Link href="/dashboard">Dashboard</Link>
        <Link className="underline" href="/notebook">
          All notebooks
        </Link>
      </nav>
      {id ? (
        <NotebookPanel key={id} id={id} />
      ) : video ? (
        <PreviousLesson key={video} video={video} />
      ) : (
        <Review />
      )}
    </div>
  );
}
export default function Notebook() {
  return (
    <Suspense fallback={<p>Loading notebooks…</p>}>
      <Library />
    </Suspense>
  );
}
