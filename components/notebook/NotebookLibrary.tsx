"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, BookOpen, Film, Files } from "lucide-react";
import { LessonChoice, requestLesson } from "./LessonChoice";
import { api } from "./EmbeddedNotebookStudio";

type Entry = {
  id: string;
  title: string;
  kind?: string;
  sources?: { source_type: string }[];
};
export function useLibrary() {
  const [currentId, setCurrentId] = useState("");
  const [books, setBooks] = useState<Entry[]>();
  const [error, fail] = useState("");
  useEffect(() => {
    let active = true;
    try {
      setCurrentId(localStorage.getItem("saras.currentVideoNotebook") || "");
    } catch {}
    api("")
      .then((data) => {
        if (active) setBooks(data.spaces);
      })
      .catch(() => {
        if (active) fail("Could not load your notebooks. Reload to try again.");
      });
    return () => {
      active = false;
    };
  }, []);
  return {
    books,
    error,
    fail,
    current: books?.find((b) => b.id === currentId),
  };
}
export function NotebookLibrary() {
  const { books, error, fail, current } = useLibrary();
  const params = useSearchParams(),
    router = useRouter();
  const kind = params.get("kind");
  const [title, setTitle] = useState("");
  const intro = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = intro.current;
    if (!root) return;
    let active = true;
    let revert: (() => void) | undefined;
    import("gsap")
      .then(({ gsap }) => {
        if (!active) return;
        const media = gsap.matchMedia();
        media.add("(prefers-reduced-motion: no-preference)", () => {
          gsap.from(root.children, {
            y: 8,
            duration: 0.35,
            stagger: 0.06,
            ease: "power2.out",
            clearProps: "transform",
          });
        });
        revert = () => media.revert();
      })
      .catch(() => {
        /* Creation is independent of animation loading. */
      });
    return () => {
      active = false;
      revert?.();
    };
  }, []);
  const [query, search] = useState("");
  const [busy, setBusy] = useState(false);
  const type = (book: Entry) =>
    book.kind ??
    (book.sources?.some((s) => s.source_type === "youtube")
      ? "video"
      : "document");
  const filtered = books?.filter(
    (b) =>
      (!["video", "document"].includes(kind || "") || type(b) === kind) &&
      b.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="s-hub space-y-6">
      <div className="s-heading">
        <div>
          <Link href="/dashboard" className="s-label">
            ← Dashboard
          </Link>
          <h1>Notebook Studio</h1>
        </div>
        <Link href="/notebook?view=review" className="s-chip">
          Checkpoint review
        </Link>
      </div>
      {current && !query && kind !== "document" && (
        <Link
          className="book-card current-book"
          href={"/notebook?id=" + encodeURIComponent(current.id)}
        >
          <span className="s-label">Current lesson</span>
          <h2>{current.title}</h2>
          <span className="s-btn lime">
            Resume lesson <ArrowUpRight size={16} />
          </span>
        </Link>
      )}
      <div ref={intro} className="book-grid book-create">
        <section className="book-card">
          <Files />
          <h2>Name your notebook</h2>
          <p>
            Create a blank notebook for files and notes, or use this title with
            a video.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const title = String(
                new FormData(e.currentTarget).get("title"),
              ).trim();
              if (!title || busy) return;
              setBusy(true);
              try {
                const storage = await fetch("/api/study-spaces/video", {
                  cache: "no-store",
                });
                if (!storage.ok) throw Error("Session unavailable");
                if ((await storage.json()).ephemeral) {
                  const id = "local-" + crypto.randomUUID();
                  await (
                    await import("./browserLessons")
                  ).saveBrowserLesson({
                    id,
                    title,
                    sources: [],
                    notes: [],
                    is_shared: false,
                    conversations: [
                      {
                        id: crypto.randomUUID(),
                        title: "Notebook chat",
                        messages: [],
                      },
                    ],
                  });
                  router.push("/notebook?id=" + id);
                  return;
                }
                const { space } = await api("", { title });
                router.push("/notebook?id=" + encodeURIComponent(space.id));
              } catch {
                fail("Could not create notebook. Try again.");
                setBusy(false);
              }
            }}
          >
            <input
              required
              name="title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Notebook title"
              aria-label="Notebook title"
              maxLength={150}
            />
            <button disabled={busy} className="s-btn lime">
              + New notebook
            </button>
          </form>
        </section>
        <section className="book-card">
          <Film />
          <h2>Start with a video</h2>
          <p>Watch the full lecture with a quiz every 2–3 minutes.</p>
          {busy ? <p role="status">Opening notebook…</p> : <LessonChoice notebookTitle={title} />}
          <button
            disabled={busy}
            className="text-left underline underline-offset-4"
            type="button"
            onClick={() =>
              requestLesson(
                "https://youtu.be/aircAruvnKk",
                undefined,
                title.trim() || "Neural networks",
              )
            }
          >
            Try a sample · Neural networks by 3Blue1Brown
          </button>
        </section>
      </div>
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2>My notebooks</h2>
        <input
          type="search"
          aria-label="Find a notebook"
          placeholder="Find a notebook"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <nav aria-label="Notebook types" className="flex flex-wrap gap-2">
        {[
          ["", "All"],
          ["video", "Videos"],
          ["document", "Documents"],
        ].map(([key, label]) => (
          <Link
            key={key}
            className="s-chip"
            aria-current={(kind || "") === key ? "page" : undefined}
            href={key ? "/notebook?kind=" + key : "/notebook"}
          >
            {label}{" "}
            {books && books.filter((b) => !key || type(b) === key).length}
          </Link>
        ))}
      </nav>
      {error && <p role="alert">{error}</p>}
      {!books && !error && <p role="status">Loading notebooks…</p>}
      {filtered?.length === 0 && (
        <p>
          {books?.length
            ? "No notebooks match this selection."
            : "Create your first notebook above."}
        </p>
      )}
      <div className="book-grid">
        {filtered?.map((book) => (
          <Link
            className="book-card"
            key={book.id}
            href={"/notebook?id=" + encodeURIComponent(book.id)}
          >
            <div className="flex justify-between">
              {type(book) === "video" ? <Film /> : <BookOpen />}
              <ArrowUpRight />
            </div>
            <span className="s-label">{type(book)} notebook</span>
            <h3>{book.title}</h3>
          </Link>
        ))}
      </div>
    </div>
  );
}
