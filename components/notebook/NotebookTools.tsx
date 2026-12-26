"use client";
import { Clock3, Layers, CheckCircle2, NotebookPen } from "lucide-react";
import { NotebookSidebar, StudyResult } from "./StudyViews";
import { useRouter } from "next/navigation";
import { useMemo, useState, useRef } from "react";
import dynamic from "next/dynamic";
import { readLesson, type ChapterFocus } from "@/lib/notebookLesson";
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
  children,
  sections,
  href,
  selectNote,
  busy,
}: {
  children: React.ReactNode;
  sections: string[][];
  href: (key: string) => string;
  selectNote: (id: string) => void;
  busy: boolean;
  section: string;
  space: StudySpaceData;
  ask: (q: string, target?: string, focus?: ChapterFocus) => void;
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
  const router = useRouter();
  const [chapter, setChapter] = useState<number>();
  const [restart, setRestart] = useState(0);
  const position = useRef<number>();
  const completed = progress[source?.id] ?? lesson?.completed ?? 0;
  const current = Math.min(chapter ?? completed, Math.max(0, parts.length - 1));
  const history = space.conversations[0]?.messages ?? [];
  const mapAnswer = history
    .filter(
      (m, i) =>
        m.role === "assistant" &&
        history[i - 1]?.content.startsWith("Create a mind map of "),
    )
    .at(-1);
  const branches =
    mapAnswer?.content
      .split("\n")
      .map((line) =>
        line
          .replace(/^[*#• -]+/, "")
          .split("|")
          .map((x) => x.trim()),
      )
      .filter(([topic, detail]) => topic && detail)
      .slice(0, 16) ?? [];
  function createMap(topic: string, focus?: ChapterFocus) {
    ask(
      "Create a mind map of " +
        topic +
        ". Use only these notebook sources. Give one branch per line in plain text, in the exact format Concept | Explanation. Include timestamps where available.",
      "map",
      focus,
    );
  }
  function choose(i: number) {
    if (i > completed) return;
    position.current = undefined;
    setChapter(i);
    setRestart((n) => n + 1);
    if (section !== "lesson") router.push(href("lesson"), { scroll: false });
  }
  return (
    <div className="lecture-layout">
      <NotebookSidebar
        {...{
          space,
          sections,
          href,
          section,
          lesson,
          completed,
          current,
          choose,
          selectNote,
        }}
      />
      <div className="space-y-4 lesson-tools">
        <StudyResult
          {...{ space, section, lesson, busy, href }}
          generate={(prompt) => ask(prompt, section)}
        />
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
              {
                Icon: NotebookPen,
                label: "My notes",
                value: space.notes.length,
              },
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
            {!!space.sources.length && (
              <button
                disabled={busy}
                className="s-btn lime mb-4"
                onClick={() => createMap(space.title)}
              >
                {busy ? "Building map…" : "Generate AI mind map"}
              </button>
            )}
            {mapAnswer && (
              <div aria-live="polite" className="mb-4">
                {branches.length ? (
                  <>
                    <h3 className="map-root font-bold text-center">
                      AI mind map
                    </h3>
                    <div className="map-branches">
                      {branches.map(([topic, detail], i) => (
                        <details className="map-topic" key={i} open>
                          <summary>{topic}</summary>
                          <p>{detail}</p>
                        </details>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="whitespace-pre-wrap">{mapAnswer.content}</p>
                )}
              </div>
            )}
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
              <>
                <section
                  aria-label="Current checkpoint"
                  className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3"
                >
                  <div className="flex flex-wrap justify-between gap-2 text-sm font-semibold">
                    <span>
                      Part {current + 1} of {parts.length} ·{" "}
                      {formatTime(parts[current].start_seconds)} –{" "}
                      {formatTime(parts[current].end_seconds)}
                    </span>
                    <span>
                      {current < completed
                        ? "Passed · Review mode"
                        : "Quiz at " + formatTime(parts[current].end_seconds)}
                    </span>
                  </div>
                  <div
                    className="flex gap-1 my-2 overflow-hidden rounded-full"
                    aria-hidden
                  >
                    {parts.map((part, i) => (
                      <span
                        key={part.id}
                        className={
                          "h-1.5 flex-1 " +
                          (i < completed
                            ? "bg-emerald-500"
                            : i === current
                              ? "bg-indigo-500"
                              : "bg-slate-300")
                        }
                      />
                    ))}
                  </div>
                  {current >= completed && (
                    <p className="text-sm">
                      Answer every question correctly to{" "}
                      {current + 1 === parts.length
                        ? "finish the lesson"
                        : "unlock the next part"}
                      . You can replay this part and try again.
                    </p>
                  )}
                </section>
                <Player
                  key={source.id + ":" + restart}
                  onChapterChange={setChapter}
                  onTimeTick={(t) => {
                    if (
                      t >= parts[current].start_seconds &&
                      t < parts[current].end_seconds - 0.5
                    )
                      position.current = t;
                  }}
                  initialSeekSeconds={
                    position.current !== undefined &&
                    position.current >= parts[current].start_seconds &&
                    position.current < parts[current].end_seconds - 0.5
                      ? position.current
                      : undefined
                  }
                  browserSpace={
                    space.id.startsWith("local-") ? space.id : undefined
                  }
                  onCompletedCount={(count) =>
                    setProgress((prev) => ({ ...prev, [source.id]: count }))
                  }
                  notebookSource
                  videoId={source.id}
                  youtubeVideoId={lesson.youtubeId}
                  mediaSource={lesson.mediaUrl}
                  title={source.title}
                  channel={lesson.channel}
                  segments={parts}
                  initialSegmentIndex={current}
                  initialCompletedSegmentIds={parts
                    .slice(0, progress[source.id] ?? lesson.completed)
                    .map((p) => p.id)}
                />
              </>
            )}
            {section === "lesson" && (
              <form
                className="flex items-center flex-wrap gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const question = String(
                    new FormData(event.currentTarget).get("doubt"),
                  ).trim();
                  if (!question) return;
                  const topic =
                    source.title +
                    " · Part " +
                    (current + 1) +
                    " · " +
                    parts[current].title +
                    " at " +
                    formatTime(
                      position.current ?? parts[current].start_seconds,
                    );
                  if (/mind\s*map/i.test(question))
                    createMap(topic + " · " + question, {
                      sourceId: source.id,
                      index: current,
                    });
                  else
                    ask(topic + " — " + question, "chat", {
                      sourceId: source.id,
                      index: current,
                    });
                }}
              >
                <input
                  className="min-w-0 flex-1 basis-60 rounded-xl border p-3 bg-[var(--surface)]"
                  aria-label="Question about this part"
                  name="doubt"
                  placeholder={"Ask about part " + (current + 1) + "…"}
                  required
                  maxLength={1200}
                />
                <button className="s-btn lime" disabled={busy}>
                  Ask about this part
                </button>
                <button
                  type="button"
                  className="s-btn"
                  disabled={busy}
                  onClick={() =>
                    createMap(
                      source.title +
                        " · Part " +
                        (current + 1) +
                        " · " +
                        parts[current].title,
                      { sourceId: source.id, index: current },
                    )
                  }
                >
                  Map this part
                </button>
              </form>
            )}
            {section === "chapters" && (
              <section className="book-card">
                <h2>Chapter notes · {parts.length} parts</h2>
                {parts.map((p, i) => (
                  <article key={p.id} className="py-3">
                    <strong>
                      {formatTime(p.start_seconds)} –{" "}
                      {formatTime(p.end_seconds)} · {p.title}
                    </strong>
                    <p>{p.summary}</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="s-chip"
                        disabled={i > completed}
                        onClick={() => choose(i)}
                      >
                        {i > completed
                          ? "Complete previous quiz"
                          : "Play chapter"}
                      </button>
                      <button
                        className="s-chip"
                        disabled={busy}
                        onClick={() =>
                          ask(
                            "Explain chapter " +
                              (i + 1) +
                              " at " +
                              formatTime(p.start_seconds) +
                              " about " +
                              p.title +
                              " using the transcript.",
                            "chat",
                            { sourceId: source.id, index: i },
                          )
                        }
                      >
                        Ask Saras about this chapter
                      </button>
                    </div>
                  </article>
                ))}
              </section>
            )}
          </>
        )}
        {children}
      </div>
    </div>
  );
}
