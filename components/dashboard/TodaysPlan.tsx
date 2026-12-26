"use client";

import { useEffect, useState } from "react";
import { StudyTaskCheck, type StudyTask } from "../tasks/StudyTaskCheck";

export function TodaysPlan({ initial }: { initial: StudyTask[] }) {
  // Keep rows in place while toggling so focus and immediate undo are preserved.
  const [tasks, setTasks] = useState(initial);
  // Closing the task panel refreshes the server-provided rows.
  useEffect(() => setTasks(initial), [initial]);
  return tasks.length ? (
    <ul className="mb-2">
      {tasks.map((task) => (
        <li key={task.id}>
          <StudyTaskCheck
            task={task}
            onSaved={(done) =>
              setTasks((rows) =>
                rows.map((row) =>
                  row.id === task.id ? { ...row, done } : row,
                ),
              )
            }
          />
        </li>
      ))}
    </ul>
  ) : (
    <p>Add a task to plan your study time.</p>
  );
}
