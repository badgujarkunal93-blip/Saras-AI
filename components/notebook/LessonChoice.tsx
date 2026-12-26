"use client";
import { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { isLecture, mediaDuration, mediaUrl } from "@/lib/lectureSource";
import { Link2, ArrowRight } from "lucide-react";

export function requestLesson(
  url: string,
  spaceId?: string,
  notebookTitle?: string,
) {
  window.dispatchEvent(
    new CustomEvent("saras-lesson", {
      detail: { url, spaceId, notebookTitle },
    }),
  );
}
export function LessonChoice({
  spaceId,
  notebookTitle,
}: { spaceId?: string; notebookTitle?: string } = {}) {
  const [url, change] = useState("");
  const [error, fail] = useState("");
  return (
    <>
      {" "}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (isLecture(url)) requestLesson(url, spaceId, notebookTitle);
          else fail("Enter a YouTube link or a direct HTTPS video URL.");
        }}
      >
        <Link2 size={20} />
        <input
          required
          name="url"
          value={url}
          onChange={(e) => change(e.target.value)}
          data-lesson-url
          data-space={spaceId}
          data-notebook-title={notebookTitle}
          aria-label="YouTube video URL"
          placeholder="Paste a YouTube or direct video link…"
        />
        <button className="s-btn">
          Start learning <ArrowRight size={18} />
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
export function LessonDialog() {
  const modal = useRef<HTMLDialogElement>(null);
  const [url, change] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const [manual, showManual] = useState(false);
  const router = useRouter();
  const [target, setTarget] = useState<string>();
  const [name, setName] = useState("");
  function choose(value: string, spaceId?: string, title = "") {
    setName(title.trim());
    setTarget(spaceId);
    fail("");
    if (!isLecture(value))
      return fail("Enter a YouTube link or a direct HTTPS video URL.");
    change(value);
    showManual(!!mediaUrl(value));
    modal.current?.showModal();
  }
  useEffect(() => {
    function paste(e: ClipboardEvent) {
      if (
        !(e.target instanceof HTMLElement) ||
        !e.target.matches("[data-lesson-url]")
      )
        return;
      const link = e.clipboardData?.getData("text/plain").trim();
      if (link && isLecture(link))
        choose(link, e.target.dataset.space, e.target.dataset.notebookTitle);
    }
    function open(e: Event) {
      const { url, spaceId, notebookTitle } = (e as CustomEvent).detail;
      choose(url, spaceId, notebookTitle);
    }
    document.addEventListener("paste", paste);
    window.addEventListener("saras-lesson", open);
    return () => {
      document.removeEventListener("paste", paste);
      window.removeEventListener("saras-lesson", open);
    };
  }, []);
  async function create(form: HTMLFormElement) {
    if (busy) return;
    setBusy(true);
    fail("");
    const data = new FormData(form);
    try {
      const direct = mediaUrl(url);
      const duration = direct ? await mediaDuration(direct) : undefined;
      const response = await fetch("/api/study-spaces/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          duration,
          spaceId: target,
          title: data.get("title"),
          captions: data.get("captions"),
        }),
      });
      const result = await response.json();
      const id = result.id;
      if (!response.ok || !id)
        throw Error(
          response.status === 400
            ? result.error
            : "Could not import this video. Please try again.",
        );
      if (result.localSpace) {
        const { browserApi, saveBrowserLesson } =
          await import("./browserLessons");
        if (target)
          await browserApi(
            "/" + target + "/attach",
            result.localSpace.sources[0],
            "POST",
          );
        else await saveBrowserLesson(result.localSpace);
      }
      modal.current?.close();
      setBusy(false);
      if (target) {
        window.dispatchEvent(
          new CustomEvent("saras-lecture-attached", { detail: id }),
        );
        router.replace(
          "/notebook?id=" + encodeURIComponent(id) + "&section=lesson",
        );
      } else router.push("/notebook?id=" + encodeURIComponent(id));
    } catch (e) {
      fail((e as Error).message);
      showManual(true);
      setBusy(false);
    }
  }
  return (
    <>
      <dialog
        ref={modal}
        aria-labelledby="lesson-choice"
        className="lesson-choice"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={(e) => {
          fail("");
          e.currentTarget.querySelector("form")?.reset();
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            create(e.currentTarget);
          }}
        >
          <span className="lesson-kicker">
            <Link2 size={16} /> Notebook Studio
          </span>
          <h2 id="lesson-choice">Create a lesson from this video?</h2>
          <p>
            Study the full video from the beginning. Every 2–3 minutes, playback
            pauses until you pass a quiz on what you just watched.
          </p>
          <p className="break-all text-sm">{url}</p>
          {!target && (
            <input
              name="title"
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-label="Notebook name"
              maxLength={150}
              placeholder="Notebook name (defaults to video title)"
            />
          )}
          {mediaUrl(url) ? (
            <p>Direct video files need a timestamped transcript for quizzes.</p>
          ) : (
            <button
              type="button"
              className="underline text-left"
              onClick={() => showManual(!manual)}
            >
              {manual
                ? "Use automatic captions"
                : "Paste a timestamped transcript"}
            </button>
          )}
          {manual && (
            <textarea
              rows={5}
              required={!!mediaUrl(url)}
              name="captions"
              aria-label="Timestamped transcript"
              placeholder={"0:00 First caption\n0:08 Next caption…"}
            />
          )}
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="s-btn lime">
            {busy ? "Preparing lesson…" : "Create lesson"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => modal.current?.close()}
          >
            Cancel
          </button>
        </form>
      </dialog>
    </>
  );
}
