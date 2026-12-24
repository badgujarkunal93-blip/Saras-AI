'use client';
import { useEffect, useRef, useState } from 'react';
import { Play, Code2 } from 'lucide-react';
import type { editor } from 'monaco-editor';
const labs = [
  {
    title: 'Sum an array',
    brief: 'Return the sum of all the numbers. An empty array should return zero.',
    hint: 'Start with zero and add each value once.',
    expected: [9, 0, -3],
  },
  {
    title: 'Count positive values',
    brief: 'Count the elements strictly greater than zero.',
    hint: 'Increase a counter only when the current value is positive.',
    expected: [3, 0, 1],
  },
  {
    title: 'Find the range',
    brief: 'Subtract the smallest number from the largest. Return zero for an empty array.',
    hint: 'Track the minimum and maximum in one pass.',
    expected: [3, 0, 7],
  },
];
const inputs = [[2, 5, 2], [], [-5, 2, 0]];
const starter = 'function solve(values) {\n  // Write your solution here\n  return 0;\n}';
function Editor({ code }: { code: React.MutableRefObject<string> }) {
  const host = useRef<HTMLDivElement>(null);
  const [fallback, set] = useState(false);
  useEffect(() => {
    let active = true,
      instance: editor.IStandaloneCodeEditor | undefined;
    import('monaco-editor/esm/vs/editor/editor.api')
      .then(async (monaco) => {
        await import('monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution.js');
        if (!active || !host.current) return;
        instance = monaco.editor.create(host.current, {
          value: code.current,
          language: 'javascript',
          theme: 'vs-dark',
          automaticLayout: true,
          minimap: { enabled: false },
          fontSize: 15,
          fontFamily: 'JetBrains Mono Variable, monospace',
          ariaLabel: 'Solution code',
          wordWrap: 'on',
          scrollBeyondLastLine: false,
        });
        instance.onDidChangeModelContent(() => {
          if (instance) code.current = instance.getValue();
        });
      })
      .catch(() => set(true));
    return () => {
      active = false;
      instance?.dispose();
    };
  }, [code]);
  return fallback ? (
    <textarea
      rows={14}
      className="w-full"
      aria-label="Solution code"
      defaultValue={code.current}
      onChange={(e) => (code.current = e.target.value)}
    />
  ) : (
    <div className="h-80 overflow-hidden rounded-xl" ref={host} />
  );
}
export default function Lab() {
  const [index, choose] = useState(0),
    [result, show] = useState<(number | null)[]>(),
    [status, report] = useState(''),
    [busy, set] = useState(false);
  const code = useRef(starter),
    worker = useRef<Worker>(),
    timer = useRef<number>();
  const lab = labs[index];
  useEffect(
    () => () => {
      worker.current?.terminate();
      window.clearTimeout(timer.current);
    },
    [],
  );
  function run() {
    set(true);
    show(undefined);
    report('Running tests…');
    function stop(message: string) {
      worker.current?.terminate();
      window.clearTimeout(timer.current);
      report(message);
      set(false);
    }
    try {
      const w = new Worker(new URL('./runner.ts', import.meta.url));
      worker.current = w;
      timer.current = window.setTimeout(
        () => stop('Time limit reached. Check for an infinite loop.'),
        7000,
      );
      w.onerror = () => stop('Could not start the sandbox. Retry.');
      w.onmessage = (e) => {
        show(e.data.result);
        stop(e.data.error || 'Tests finished');
      };
      w.postMessage({ code: code.current, inputs });
    } catch {
      stop('Worker unavailable. Try another browser.');
    }
  }
  return (
    <>
      <div className="s-heading">
        <div>
          <div className="s-label">JavaScript · Local sandbox</div>
          <h1>Coding lab</h1>
        </div>
        <select
          aria-label="Exercise"
          disabled={busy}
          value={index}
          onChange={(e) => {
            choose(+e.target.value);
            show(undefined);
            report('');
          }}
        >
          {labs.map((l, i) => (
            <option key={l.title} value={i}>
              {l.title}
            </option>
          ))}
        </select>
      </div>
      <div className="s-grid">
        <section className="wide">
          <h2>
            <Code2 />
            {lab.title}
          </h2>
          <p>{lab.brief}</p>
          <Editor code={code} />
          <button disabled={busy} className="s-btn" onClick={run}>
            <Play size={16} /> Run tests
          </button>
        </section>
        <section>
          <h2>Test cases</h2>
          <p role="status">{status}</p>
          {inputs.map((input, i) => (
            <div key={i} className="s-row">
              <code>
                {JSON.stringify(input)} → {lab.expected[i]}
              </code>
              <p>
                {result &&
                  (result[i] === lab.expected[i]
                    ? 'Passed'
                    : 'Returned ' + (result[i] ?? 'a non-number'))}
              </p>
            </div>
          ))}
          <details>
            <summary>Show hint</summary>
            {lab.hint}
          </details>
          <p>
            Code runs locally in QuickJS. Switching exercises keeps your draft. Leaving this page clears
            it.
          </p>
        </section>
      </div>
    </>
  );
}
