import Link from "next/link";
import { useState } from "react";
import {
  BookOpen,
  Files,
  Layers,
  MessagesSquare,
  Network,
  NotebookPen,
  PlayCircle,
  ScrollText,
  Sparkles,
  ListChecks,
  ChevronDown,
  CheckCircle2,
  LockKeyhole,
} from "lucide-react";
import type { StudySpaceData } from "@/components/study/NotebookLMWorkspace";
import type { NotebookLesson } from "@/lib/notebookLesson";
import { formatTime } from "@/lib/utils";

export const exercises = [
  {
    key: "summary",
    label: "Summary",
    prompt:
      "Summarise the key ideas across the notebook sources. Give a concise overview, key concepts and a takeaway. Cite the evidence.",
    action: "Summarise key ideas",
  },
  {
    key: "practice",
    label: "Practice questions",
    prompt:
      "Create practice questions from the notebook sources, followed by a separate answer key with evidence.",
    action: "Create practice questions",
  },
  {
    key: "cards",
    label: "Flashcards",
    prompt:
      "Make flashcards from the notebook sources. For each give a short question, answer and supporting source.",
    action: "Make flashcards",
  },
];
const icons: Record<string, typeof BookOpen> = {
  lesson: PlayCircle,
  chapters: BookOpen,
  sources: Files,
  notes: NotebookPen,
  map: Network,
  chat: MessagesSquare,
  summary: ScrollText,
  practice: ListChecks,
  cards: Layers,
};

export function NotebookSidebar({
  sections,
  href,
  section,
  lesson,
  completed,
  current,
  choose,
  space,
  selectNote,
}: {
  sections: string[][];
  href: (key: string) => string;
  section: string;
  lesson: NotebookLesson | null;
  completed: number;
  current: number;
  choose: (i: number) => void;
  space: StudySpaceData;
  selectNote: (id: string) => void;
}) {
  const [expanded, toggle] = useState(false);
  return (
    <aside className="lecture-sidebar">
      <button
        type="button"
        className="lecture-menu"
        aria-expanded={expanded}
        onClick={() => toggle(!expanded)}
      >
        Notebook menu · {sections.find((s) => s[0] === section)?.[1]}{" "}
        <ChevronDown size={16} />
      </button>
      <nav className={expanded ? "is-open" : ""} aria-label="Notebook sections">
        {[
          { title: "Study", keys: ["lesson", "chapters", "sources", "notes"] },
          {
            title: "Ask & create",
            keys: ["chat", "summary", "map", "practice", "cards"],
          },
        ].map((group) => (
          <details key={group.title} open>
            <summary>{group.title}</summary>
            {sections
              .filter(([key]) => group.keys.includes(key))
              .map(([key, label]) => {
                const Icon = icons[key];
                return (
                  <Link
                    key={key}
                    href={href(key)}
                    scroll={false}
                    onClick={() => toggle(false)}
                    aria-current={section === key ? "page" : undefined}
                  >
                    <Icon size={17} />
                    {label}
                  </Link>
                );
              })}
          </details>
        ))}
        {lesson && (
          <details open>
            <summary>Lecture chapters · {lesson.segments.length}</summary>
            {lesson.segments.map((part, i) => (
              <button
                key={part.id}
                type="button"
                disabled={i > completed}
                aria-current={
                  section === "lesson" && i === current ? "step" : undefined
                }
                onClick={() => {
                  choose(i);
                  toggle(false);
                }}
              >
                {i < completed ? (
                  <CheckCircle2 size={15} />
                ) : i > completed ? (
                  <LockKeyhole size={15} />
                ) : (
                  <PlayCircle size={15} />
                )}
                <span>
                  {i + 1}. {part.title}
                  <small>
                    {formatTime(part.start_seconds)} –{" "}
                    {formatTime(part.end_seconds)}
                  </small>
                </span>
              </button>
            ))}
          </details>
        )}
        {space.notes.length > 0 && (
          <details open>
            <summary>Saved notes · {space.notes.length}</summary>
            {space.notes.map((note) => (
              <Link
                href={href("notes")}
                scroll={false}
                key={note.id}
                onClick={() => {
                  selectNote(note.id);
                  toggle(false);
                }}
              >
                <NotebookPen size={15} />
                {note.title}
              </Link>
            ))}
          </details>
        )}
      </nav>
    </aside>
  );
}

export function StudyResult({
  space,
  section,
  lesson,
  generate,
  busy,
  href,
}: {
  space: StudySpaceData;
  section: string;
  lesson: NotebookLesson | null;
  generate: (prompt: string) => void;
  busy: boolean;
  href: (key: string) => string;
}) {
  const task = exercises.find((t) => t.key === section);
  if (!task) return null;
  const history = space.conversations[0]?.messages ?? [];
  const result = history
    .filter(
      (m, i) =>
        m.role === "assistant" && history[i - 1]?.content === task.prompt,
    )
    .at(-1);
  const highlights = lesson
    ? lesson.segments.map((p) => ({
        label: formatTime(p.start_seconds) + " · " + p.title,
        text: p.summary || "",
        q: p.quiz_questions[0],
      }))
    : space.sources.flatMap((s) =>
        (s.raw_text || "")
          .split(/\n+|(?<=[.!?])\s+/)
          .filter((t) => t.trim())
          .slice(0, 5)
          .map((t) => ({
            label: s.title,
            text: t.slice(0, 500),
            q: undefined,
          })),
      );
  return (
    <section className="book-card study-result">
      <h2>{task.label}</h2>
      {!highlights.length ? (
        <Link href={href("sources")}>Add source material to get started →</Link>
      ) : (
        <>
          <div>
            <button
              className="s-btn lime"
              disabled={busy}
              onClick={() => generate(task.prompt)}
            >
              <Sparkles size={16} />
              {busy ? "Working…" : task.action}
            </button>
          </div>
          <div aria-live="polite">
            {result && (
              <article className="study-answer">
                <h3>Saras</h3>
                <p className="whitespace-pre-wrap">{result.content}</p>
                {result.citations.map((c, i) => (
                  <details key={i}>
                    <summary>
                      {c.source_title} · {c.page_or_time}
                    </summary>
                    {c.excerpt}
                  </details>
                ))}
              </article>
            )}
          </div>
          <h3>
            {section === "summary"
              ? "Source highlights"
              : "Review from your sources"}
          </h3>
          {highlights.map(({ label, text, q }, i) => {
            if (section === "summary")
              return (
                <article key={i}>
                  <strong>{label}</strong>
                  <p>{text}</p>
                </article>
              );
            const term = text
              .match(/[\p{L}\p{M}]{4,}/gu)
              ?.sort((a, b) => b.length - a.length)[0];
            const question =
              q?.question ??
              (term
                ? text.replaceAll(term, "_____")
                : "What do you remember from " + label + "?");
            return (
              <details key={i} className="study-flip">
                <summary>
                  <small>
                    {section === "cards" ? "Card" : "Question"} {i + 1} ·{" "}
                    {label}
                  </small>
                  {question}
                </summary>
                <strong>{q?.correct_answer ?? term}</strong>
                <p>{q?.explanation ?? text}</p>
              </details>
            );
          })}
        </>
      )}
    </section>
  );
}
