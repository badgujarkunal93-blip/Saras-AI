'use client';

import { useEffect, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  BookOpen,
  NotebookPen,
  SquareCheckBig,
  Network,
} from 'lucide-react';
import { Orbit } from '@/components/workspace/Orbit';

const DEFAULT_TABS = ['Lesson', 'Notes', 'Quiz', 'Map'];
const DEFAULT_CAPTIONS = [
  'Saturn is a gas giant in our solar system.',
  'Gravity keeps nearby objects in orbit.',
  'Its rings are made mostly of ice particles.',
  'Each particle follows its own orbit around Saturn.',
];
const DEFAULT_FACTS = [
  'Saturn is the sixth planet from the Sun.',
  'Gravity holds particles in orbit.',
  'The rings contain mostly water ice.',
];

export interface DemoCustomLesson {
  title: string;
  captions: string[];
  notes: { time: string; text: string; seconds: number }[];
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  mapNodes: { label: string; detail: string }[];
}

export function InteractiveLessonDemo({
  request = 0,
  customLesson,
}: {
  request?: number;
  customLesson?: DemoCustomLesson | null;
}) {
  const [tab, setTab] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [answer, setAnswer] = useState('');
  const [node, setNode] = useState(0);

  const captions = customLesson?.captions?.length ? customLesson.captions : DEFAULT_CAPTIONS;
  const maxDuration = 16;

  useEffect(() => {
    if (request) {
      setTab(0);
      setTime(0);
      setPlaying(true);
      setAnswer('');
    }
  }, [request]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setTime((t) => Math.min(maxDuration, t + 1)), 1000);
    return () => clearInterval(timer);
  }, [playing]);

  useEffect(() => {
    if (time === maxDuration) {
      setPlaying(false);
      setTab(2);
    }
  }, [time]);

  function toggle() {
    if (time === maxDuration) setTime(0);
    setPlaying((p) => !p);
  }

  const noteItems =
    customLesson?.notes?.length
      ? customLesson.notes
      : DEFAULT_FACTS.map((f, i) => ({ time: `0:0${i * 4}`, text: f, seconds: i * 4 }));

  const quizQuestion = customLesson?.question || 'What makes up most of Saturn’s rings?';
  const quizOptions = customLesson?.options?.length ? customLesson.options : ['Rock', 'Water ice', 'Hydrogen'];
  const quizCorrect = customLesson?.correctAnswer || 'Water ice';
  const quizSuccess = customLesson?.explanation || 'Correct! Gravity keeps the ice in orbit.';

  const mapNodes =
    customLesson?.mapNodes?.length
      ? customLesson.mapNodes
      : [
          { label: 'Saturn', detail: DEFAULT_FACTS[0] },
          { label: 'Gravity', detail: DEFAULT_FACTS[1] },
          { label: 'Rings', detail: DEFAULT_FACTS[2] },
        ];

  return (
    <div className="s-demo" id="demo" role="region" aria-label="Interactive sample lesson">
      <div className="s-bar">
        <span className="s-lights">
          <i />
          <i />
          <i />
        </span>
        <span className="truncate">{customLesson?.title || 'Saturn & its rings'}</span>
        <span className="s-sample">DEMO</span>
      </div>
      <div className="s-screen">
        {tab === 0 ? (
          <>
            <Orbit frame={time * 3} />
            <button
              type="button"
              className={'s-play ' + (playing ? 'active' : '')}
              aria-label={playing ? 'Pause sample' : 'Play sample'}
              onClick={toggle}
            >
              {playing ? (
                <Pause size={24} />
              ) : time === maxDuration ? (
                <RotateCcw />
              ) : (
                <Play fill="currentColor" size={26} />
              )}
            </button>
            {time > 0 && (
              <p className="s-caption">{captions[Math.min(captions.length - 1, Math.floor(time / 4))]}</p>
            )}
            <div className="s-seek">
              <button type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}>
                {playing ? <Pause size={14} /> : <Play size={14} fill="white" />}
              </button>
              <input
                aria-label="Seek sample"
                type="range"
                min={0}
                max={maxDuration}
                value={time}
                onChange={(e) => setTime(+e.target.value)}
              />
              0:{String(time).padStart(2, '0')} / 0:{maxDuration}
            </div>
          </>
        ) : (
          <div className="s-pane">
            {tab === 1 ? (
              <>
                <NotebookPen />
                <h3>Lecture notes</h3>
                {noteItems.map((item) => (
                  <button
                    type="button"
                    key={item.text}
                    onClick={() => {
                      setTime(Math.min(maxDuration, item.seconds));
                      setTab(0);
                    }}
                  >
                    <b>{item.time}</b> {item.text}
                  </button>
                ))}
              </>
            ) : tab === 2 ? (
              <>
                <h3>{quizQuestion}</h3>
                {quizOptions.map((a) => (
                  <button type="button" key={a} onClick={() => setAnswer(a)} aria-pressed={answer === a}>
                    {a}
                  </button>
                ))}
                <p role="status">
                  {answer &&
                    (answer === quizCorrect
                      ? quizSuccess
                      : 'Try again. Review the notes for a hint.')}
                </p>
              </>
            ) : (
              <>
                <div className="s-tree">
                  {mapNodes.map((n, i) => (
                    <button
                      type="button"
                      key={n.label}
                      aria-pressed={node === i}
                      onClick={() => setNode(i)}
                    >
                      {n.label}
                    </button>
                  ))}
                </div>
                <p>{mapNodes[node]?.detail}</p>
              </>
            )}
          </div>
        )}
      </div>
      <div className="s-tabs">
        {DEFAULT_TABS.map((t, i) => {
          const Icon = [BookOpen, NotebookPen, SquareCheckBig, Network][i];
          return (
            <button
              type="button"
              key={t}
              aria-pressed={tab === i}
              onClick={() => {
                setPlaying(false);
                setTab(i);
              }}
            >
              <Icon size={16} />
              {t}
            </button>
          );
        })}
      </div>
    </div>
  );
}
