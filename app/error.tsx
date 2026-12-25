"use client";
export default function Failure({ reset }: { reset: () => void }) {
  return (
    <section className="p-8" role="alert">
      <h1>This page could not load</h1>
      <button onClick={reset}>Try again</button>
    </section>
  );
}
