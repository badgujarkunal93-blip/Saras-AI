'use client';

import { animate, useInView } from 'framer-motion';
import { useEffect, useRef } from 'react';

// React Bits CountUp, adapted for integer metrics using the installed Motion API.
export default function CountUp({ to }: { to: number }) {
  const digits = useRef<HTMLSpanElement>(null);
  const visible = useInView(digits, { once: true });

  useEffect(() => {
    const node = digits.current;
    if (!node || !visible || to <= 0) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches) return;

    const controls = animate(0, to, {
      duration: 0.55,
      ease: [0.33, 1, 0.68, 1],
      onUpdate(value) {
        const text = String(Math.round(value));
        if (node.textContent !== text) node.textContent = text;
      },
    });
    function finish() {
      controls.stop();
      if (node) node.textContent = String(to);
    }
    reduced.addEventListener('change', finish);
    return () => {
      controls.stop();
      reduced.removeEventListener('change', finish);
    };
  }, [visible, to]);

  // Render the final value on the server and expose only that value to AT.
  return (
    <span className="count-up" style={{ minWidth: String(to).length + 'ch' }}>
      <span className="sr-only">{to}</span>
      <span ref={digits} aria-hidden="true">{to}</span>
    </span>
  );
}
