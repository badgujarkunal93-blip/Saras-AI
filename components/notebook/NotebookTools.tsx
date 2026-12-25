"use client";
import { Clock3, Layers, CheckCircle2, NotebookPen } from "lucide-react";
import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { readLesson } from "@/lib/notebookLesson";
import { formatTime } from "@/lib/utils";
import type { StudySpaceData } from "@/components/study/NotebookLMWorkspace";
const Player = dynamic(
  () =>
    import("@/components/player/SegmentedPlayer").then(
      (m) => m.SegmentedPlayer,
    ),
  { ssr: false },
);

export function NotebookTools({
  space,
  ask,
  section,
}: {
  section: string;
  space: StudySpaceData;
  ask: (q: string) => void;
}) {
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [selected, select] = useState("");
  const map = section === "map";
  const videos = space.sources.filter(
    (s) =>
      s.source_type === "youtube" && s.summary?.startsWith('{"version":1,'),
  );
  const source = videos.find((s) => s.id === selected) ?? videos[0];
  const lesson = useMemo(() => readLesson(source?.summary), [source?.summary]);
  const parts = lesson?.segments || [];
  return (
    <div className="my-4 space-y-4 lesson-tools">
      {section === "lesson" && lesson && source && (
        <dl className="lesson-stats" aria-label="Lesson progress">
          {[
            {
              Icon: Clock3,
              label: "Study time",
              value: formatTime(
                parts[parts.length - 1].end_seconds - parts[0].start_seconds,
              ),
            },
            { Icon: Layers, label: "Chapters", value: parts.length },
            {
              Icon: CheckCircle2,
              label: "Quizzes passed",
              value:
                (progress[source.id] ?? lesson.completed) +
                " / " +
                parts.length,
            },
            { Icon: NotebookPen, label: "My notes", value: space.notes.length },
          ].map(({ Icon, label, value }) => (
            <div key={label}>
              <dt>
                <Icon size={18} aria-hidden />
                {label}
              </dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="flex flex-wrap gap-2">
        {videos.length > 1 &&
          videos.map((s) => (
            <button
              key={s.id}
              className="s-chip"
              aria-pressed={s.id === source?.id}
              onClick={() => select(s.id)}
            >
              {s.title}
            </button>
          ))}
      </div>
      {map && (
        <section
          aria-label="Mind map"
          className="rounded-2xl border p-4 overflow-auto"
        >
          <h3 className="map-root font-bold text-center">{space.title}</h3>
          <div className="map-branches">
            {space.sources.map((s) => {
              const branches =
                s.source_type === "youtube"
                  ? readLesson(s.summary)?.segments
                  : undefined;
              const topics =
                branches?.map((part) => [part.title, part.summary]) ??
                (s.raw_text || "")
                  .split(/\n+|(?<=\.)\s+/)
                  .filter(Boolean)
                  .slice(0, 6)
                  .map((t) => [t.slice(0, 50), t]);
              return (
                <div key={s.id} className="map-source min-w-0 break-words">
                  <strong>{s.title}</strong>
                  {topics.map(([title, text], i) => (
                    <details key={i} className="map-topic">
                      <summary className="cursor-pointer">{title}</summary>
                      <p>{text}</p>
                      <button
                        className="underline"
                        onClick={() =>
                          ask("Explain " + title + " from " + s.title)
                        }
                      >
                        Ask about this
                      </button>
                    </details>
                  ))}
                </div>
              );
            })}
            {space.notes.map((n) => (
              <details key={n.id} className="border-t-2 pt-2 break-words">
                <summary>{n.title}</summary>
                {n.content}
              </details>
            ))}
            {!space.sources.length && !space.notes.length && (
              <p>Add a source or a note to build your map.</p>
            )}
          </div>
        </section>
      )}
      {lesson && source && (
        <>
          {section === "lesson" && (
            <Player
              key={source.id}
              browserSpace={
                space.id.startsWith("local-") ? space.id : undefined
              }
              onCompletedCount={(count) =>
                setProgress((prev) => ({ ...prev, [source.id]: count }))
              }
              notebookSource
              videoId={source.id}
              youtubeVideoId={lesson.youtubeId}
              title={source.title}
              channel={lesson.channel}
              segments={parts}
              initialSegmentIndex={Math.min(
                progress[source.id] ?? lesson.completed,
                parts.length - 1,
              )}
              initialCompletedSegmentIds={parts
                .slice(0, progress[source.id] ?? lesson.completed)
                .map((p) => p.id)}
              trimRange={{
                start: parts[0].start_seconds,
                end: parts[parts.length - 1].end_seconds,
              }}
            />
          )}
          {section === "chapters" && (
            <section className="book-card">
              <h2>Chapter notes · {parts.length} parts</h2>
              {parts.map((p) => (
                <article key={p.id} className="py-3">
                  <strong>
                    {formatTime(p.start_seconds)} – {formatTime(p.end_seconds)}{" "}
                    · {p.title}
                  </strong>
                  <p>{p.summary}</p>
                </article>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}
