"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  Play,
  Pause,
  RotateCcw,
  BookOpen,
  NotebookPen,
  SquareCheckBig,
  Network,
  Magnet,
  CircleDot,
  Moon,
  Snowflake,
  Gauge,
  Cloud,
  Orbit as Planet,
} from "lucide-react";
import { Orbit } from "@/components/workspace/Orbit";

const DEFAULT_TABS = ["Lesson", "Notes", "Quiz", "Map"];
const DEFAULT_CAPTIONS = [
  "Saturn is the sixth planet from the Sun.",
  "Saturn’s gravity pulls the ring particles toward it.",
  "Its rings are made mostly of ice particles.",
  "Particles closer to Saturn orbit faster.",
];
const DEFAULT_FACTS = [
  "Saturn is the sixth planet from the Sun.",
  "Gravity holds particles in orbit.",
  "The rings contain mostly water ice.",
  "Inner particles orbit faster.",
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
  const reduce = useReducedMotion();
  const [tab, setTab] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [answer, setAnswer] = useState("");
  const [node, setNode] = useState(0);

  const captions = customLesson?.captions?.length
    ? customLesson.captions
    : DEFAULT_CAPTIONS;
  const maxDuration = 16;
  const chapter = Math.min(
    captions.length - 1,
    Math.floor((time * captions.length) / maxDuration),
  );

  useEffect(() => {
    if (request) {
      setTab(0);
      setTime(0);
      setPlaying(true);
      setAnswer("");
    }
  }, [request]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const elapsed = (now - last) / 1000;
      last = now;
      setTime((t) => Math.min(maxDuration, t + elapsed));
    }, 40);
    return () => clearInterval(timer);
  }, [playing]);

  useEffect(() => {
    if (time === maxDuration) {
      setPlaying(false);
      setTab(2);
    }
  }, [time]);

  function toggle() {
    if (time === maxDuration) {
      setTime(0);
      setAnswer("");
    }
    setPlaying((p) => !p);
  }

  const noteItems = customLesson?.notes?.length
    ? customLesson.notes
    : DEFAULT_FACTS.map((f, i) => ({
        time: `0:${String(i * 4).padStart(2, "0")}`,
        text: f,
        seconds: i * 4,
      }));

  const quizQuestion =
    customLesson?.question || "What makes up most of Saturn’s rings?";
  const quizOptions = customLesson?.options?.length
    ? customLesson.options
    : ["Rock", "Water ice", "Hydrogen"];
  const quizCorrect = customLesson?.correctAnswer || "Water ice";
  const quizSuccess =
    customLesson?.explanation || "Correct! Gravity keeps the ice in orbit.";

  const customMap = customLesson?.mapNodes;
  const mapNodes = customMap?.length
    ? customMap
    : [
        {
          label: "Saturn",
          detail:
            "Saturn is a gas giant. Select a branch to explore its rings, gravity and moons.",
        },
        {
          label: "Gravity",
          detail:
            "Gravity bends each particle’s path toward Saturn, keeping it in orbit.",
        },
        {
          label: "Rings",
          detail:
            "The rings look solid from afar, but each piece orbits Saturn separately.",
        },
        {
          label: "Moons",
          detail:
            "Some small moons shape the rings by pulling on nearby particles.",
        },
        {
          label: "Speed",
          detail:
            "Particles closer to Saturn move faster and complete each orbit sooner.",
        },
        {
          label: "Water ice",
          detail:
            "Most ring particles are water ice. They range from tiny grains to large chunks.",
        },
        {
          label: "Titan",
          detail:
            "Titan is Saturn’s largest moon. Its thick atmosphere hides lakes of liquid methane.",
        },
      ];
  const selected = mapNodes[node] ? node : 0;
  const branches = mapNodes.slice(1, 4);
  function topic(i: number) {
    const Icon = customMap?.length
      ? Network
      : [Planet, Magnet, CircleDot, Moon, Gauge, Snowflake, Cloud][i];
    return (
      <button
        type="button"
        aria-pressed={selected === i}
        onClick={() => setNode(i)}
        title={mapNodes[i].label}
        data-linked={(i > 0 && selected === i + 3) || undefined}
      >
        <Icon size={15} aria-hidden />
        <span>{mapNodes[i].label}</span>
      </button>
    );
  }

  return (
    <div
      className="s-demo"
      id="demo"
      role="region"
      aria-label="Interactive sample lesson"
    >
      <div className="s-bar">
        <span className="s-lights">
          <i />
          <i />
          <i />
        </span>
        <span className="truncate">
          {customLesson?.title || "Saturn & its rings"}
        </span>
        <span className="s-sample">DEMO</span>
      </div>
      <div className="s-screen">
        {tab === 0 ? (
          <>
            <Orbit frame={reduce ? 0 : time * 6} />
            {!customLesson && (
              <span className="saturn-scene">
                {chapter + 1} / 4 ·{" "}
                {
                  ["Meet Saturn", "Gravity", "Ring particles", "Orbits"][
                    chapter
                  ]
                }
              </span>
            )}
            <button
              type="button"
              className={"s-play " + (playing ? "active" : "")}
              aria-label={playing ? "Pause sample" : "Play sample"}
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
            {(playing || time > 0) && (
              <p className="s-caption">{captions[chapter]}</p>
            )}
            <div className="s-seek">
              <button
                type="button"
                aria-label={playing ? "Pause" : "Play"}
                onClick={toggle}
              >
                {playing ? (
                  <Pause size={14} />
                ) : (
                  <Play size={14} fill="white" />
                )}
              </button>
              <input
                aria-label="Seek sample"
                type="range"
                min={0}
                max={maxDuration}
                step={0.04}
                value={time}
                onChange={(e) => setTime(+e.target.value)}
              />
              0:{String(Math.floor(time)).padStart(2, "0")} / 0:{maxDuration}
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
                    className="s-demo-note"
                    key={item.text}
                    onClick={() => {
                      setTime(Math.min(maxDuration, item.seconds));
                      setPlaying(true);
                      setTab(0);
                    }}
                  >
                    <b>{item.time}</b>
                    <span>{item.text}</span>
                  </button>
                ))}
              </>
            ) : tab === 2 ? (
              <>
                <h3>{quizQuestion}</h3>
                {quizOptions.map((a) => (
                  <button
                    type="button"
                    key={a}
                    onClick={() => setAnswer(a)}
                    aria-pressed={answer === a}
                  >
                    {a}
                  </button>
                ))}
                <p role="status">
                  {answer &&
                    (answer === quizCorrect
                      ? quizSuccess
                      : "Try again. Review the notes for a hint.")}
                </p>
              </>
            ) : (
              <>
                <div className="lesson-map">
                  {topic(0)}
                  {branches.length > 0 && (
                    <div className="map-branches">
                      {branches.map((_, index) => {
                        const i = index + 1;
                        const active = selected === i || selected === i + 3;
                        return (
                          <div
                            key={i}
                            className="map-branch"
                            data-active={active || undefined}
                          >
                            <svg
                              aria-hidden
                              viewBox="0 0 100 24"
                              preserveAspectRatio="none"
                            >
                              <path
                                pathLength="1"
                                d={`M${branches.length * 50 - index * 100} 0 V4 Q${branches.length * 50 - index * 100} 12 ${(branches.length * 50 - index * 100 + 50) / 2} 12 T50 20 V24`}
                              />
                            </svg>
                            {topic(i)}
                            {mapNodes[i + 3] && (
                              <>
                                <svg
                                  aria-hidden
                                  viewBox="0 0 100 24"
                                  preserveAspectRatio="none"
                                >
                                  <path pathLength="1" d="M50 0V24" />
                                </svg>
                                {topic(i + 3)}
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <div role="status">
                    <p key={selected}>{mapNodes[selected].detail}</p>
                  </div>
                </div>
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
