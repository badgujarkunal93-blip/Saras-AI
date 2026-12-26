"use client";

import { useState } from "react";
import SpringCheck from "../bits/SpringCheck";

export type StudyTask = { id: string; label: string; done: boolean };

export function StudyTaskCheck({
  task,
  onSaved,
}: {
  task: StudyTask;
  onSaved: (done: boolean) => void;
}) {
  const [pending, setPending] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);

  async function save(done: boolean) {
    setFailed(false);
    setPending(done);
    try {
      const response = await fetch("/api/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: task.id, done }),
      });
      if (!response.ok) throw Error();
      const result = await response.json();
      onSaved(result.task.done);
    } catch {
      setFailed(true);
    } finally {
      setPending(null);
    }
  }

  return (
    <>
      <SpringCheck
        label={task.label}
        checked={pending ?? task.done}
        busy={pending !== null}
        onChange={save}
      />
      {failed && (
        <div role="alert">
          Could not update “{task.label}”. Please try again.
        </div>
      )}
    </>
  );
}
