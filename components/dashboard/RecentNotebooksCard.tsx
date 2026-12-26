"use client";
import { NotebookPen } from "lucide-react";
import Link from "next/link";
import { useLibrary } from "@/components/notebook/NotebookLibrary";
export function RecentNotebooksCard() {
  const { books, error, current } = useLibrary();
  return (
    <section>
      <h2><NotebookPen aria-hidden /> My notebooks {books && <span className="book-total">{books.length}</span>}</h2>
      {books?.length === 0 && !error && <p>Create a notebook to keep lessons and notes together.</p>}
      {error && <p role="alert">{error}</p>}
      {current && (
        <Link
          className="s-row"
          href={"/notebook?id=" + encodeURIComponent(current.id)}
        >
          Resume lesson · {current.title}
        </Link>
      )}
      {books
        ?.filter((b) => b.id !== current?.id)
        .slice(0, current ? 3 : 4)
        .map((b) => (
          <Link
            key={b.id}
            className="s-row"
            href={"/notebook?id=" + encodeURIComponent(b.id)}
          >
            {b.title}
          </Link>
        ))}
      <Link className="s-row primary-action" href="/notebook">
        All notebooks
      </Link>
    </section>
  );
}
