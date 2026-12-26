"use client";

import { Check } from "lucide-react";
import "./SpringCheck.css";

// React Bits Spring Check adapted to a controlled, native checkbox.
export default function SpringCheck({
  label,
  checked,
  busy,
  onChange,
}: {
  label: string;
  checked: boolean;
  busy: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="spring-check">
      <input
        type="checkbox"
        checked={checked}
        aria-disabled={busy}
        aria-busy={busy}
        onChange={(event) => {
          if (!busy) onChange(event.currentTarget.checked);
        }}
      />
      <span className="spring-check__box" aria-hidden="true">
        <Check size={16} strokeWidth={3} />
      </span>
      <span className="min-w-0">
        <span className="spring-check__label">{label}</span>
      </span>
    </label>
  );
}
