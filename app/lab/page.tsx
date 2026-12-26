'use client';
import { useEffect, useRef, useState } from 'react';
import { Play, Code2 } from 'lucide-react';
import type { editor } from 'monaco-editor';
import Link from 'next/link';
import { labs } from '@/lib/practiceLabs';
import MagicBento from '@/components/bits/MagicBento';
import { StudyChart, SuccessMark } from '@/components/workspace/StudyVisuals';
import { PinBoard } from '@/components/workspace/PinBoard';
const inputs = [[2, 5, 2], [], [-5, 2, 0]];
const starter =
  'function solve(values) {\n  // Write your solution here\n  return 0;\n}';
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
export default function Lab({
  searchParams,
}: {
  searchParams: { exercise?: string };
}) {
  const requested = Number(searchParams.exercise) - 1;
  const initial = labs[requested] ? requested : 0;
  const [index, choose] = useState(initial),
    [revision, resetEditor] = useState(0),
    [result, show] = useState<(number | null)[]>(),
    [status, report] = useState(''),
    [busy, set] = useState(false);
  const code = useRef(labs[requested]?.example ?? starter),
    worker = useRef<Worker>(),
    timer = useRef<number>();
  const lab = labs[index];
  const passed = result?.filter((n, i) => n === lab.expected[i]).length;
  // Preserve edits separately when opening an example or changing exercises.
  const drafts = useRef(new Map<number, string>());
  const [exampleMode, setExampleMode] = useState(Boolean(labs[requested]));
  function swapExample() {
    if (!exampleMode) drafts.current.set(index, code.current);
    code.current = exampleMode ? drafts.current.get(index) ?? starter : lab.example;
    setExampleMode(!exampleMode);
    resetEditor((n) => n + 1);
    show(undefined);
    report('');
  }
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
      const w = new Worker('/saras-lab.js');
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
            if (!exampleMode) drafts.current.set(index, code.current);
            const next = Number(e.target.value);
            code.current = exampleMode ? labs[next].example : drafts.current.get(next) ?? starter;
            resetEditor(n=>n+1);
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
      <MagicBento>
        <section className="wide">
          <h2>
            <Code2 />
            {lab.title}
          </h2>
          <p>{lab.brief}</p>
          {exampleMode && <p className="text-xs">Example mode · Changes here are temporary. Return to your draft to practice.</p>}
          <Editor key={revision} code={code} />
          <button disabled={busy} className="s-btn" onClick={run}>
            <Play size={16} /> Run tests
          </button>
          <button
            type="button"
            className="s-btn ml-2"
            disabled={busy}
            onClick={swapExample}
          >
            {exampleMode ? 'Return to draft' : 'Load example'}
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
            Code runs locally in QuickJS. Switching exercises keeps your draft.
            Leaving this page clears it.
          </p>
        </section>
        <section>
          <h2>Expected output</h2>
          <StudyChart
            label="Test outputs"
            data={lab.expected.map((value, i) => ({
              label: 'Case ' + (i + 1),
              value,
              actual: result?.[i],
            }))}
            compare={!!result}
          />
          {passed !== undefined && (
            <p className="flex items-center gap-2">
              {passed === inputs.length && <SuccessMark />}
              {passed} of {inputs.length} tests passed
            </p>
          )}
          <Link className="s-row" href="/roadmap#practice">
            Practice roadmap ↗
          </Link>
        </section>
        <PinBoard topic={lab.title} prompt={lab.hint} />
      </MagicBento>
    </>
  );
}
