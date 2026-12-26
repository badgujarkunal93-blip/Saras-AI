"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  Link2,
  Scissors,
  Cpu,
  SquareCheckBig,
  NotebookPen,
  Network,
  Code2,
  Database,
  Layers,
  BookOpen,
  PlayCircle,
  Plus,
  Snowflake,
} from "lucide-react";
import "./workflow.css";

const stages = [
  {
    label: "Add a source",
    Icon: Link2,
    title: "Start with a lecture",
    text: "Paste a video link and choose the part you want to study. Saras uses the captions to connect each idea to a moment in the video.",
    color: "#cdbaff",
  },
  {
    label: "Find chapters",
    Icon: Scissors,
    title: "See where the topic changes",
    text: "Saras compares nearby passages in the transcript. When the subject changes, a new chapter begins so you can jump straight to it.",
    color: "#a9d8ff",
  },
  {
    label: "Take a quiz",
    Icon: SquareCheckBig,
    title: "Pause for a question",
    text: "Answer a question about the chapter you just watched. If you miss it, replay the explanation and try again before moving on.",
    color: "#b8ff3d",
  },
  {
    label: "Check notes",
    Icon: NotebookPen,
    title: "Trace an answer to its source",
    text: "Ask a question in your notebook. Check the cited passage against the original lesson, then keep the explanation in your notes.",
    color: "#8ce6c8",
  },
  {
    label: "Review",
    Icon: Network,
    title: "Revisit the tricky parts",
    text: "Review missed questions and practise with flashcards. Your roadmap puts related topics in order so you know what to study next.",
    color: "#ffbc91",
  },
];
const sources = [
  {
    title: "Video lessons",
    tag: "YouTube · MP4",
    text: "Choose a clip and turn its captions into chapters and quizzes.",
    Icon: PlayCircle,
    color: "#b8ff3d",
  },
  {
    title: "Deep learning",
    tag: "Vertex GDNA · 10 chapters",
    text: "Follow a course from your first neuron to attention and transformers.",
    Icon: Cpu,
    color: "#d2bfff",
  },
  {
    title: "STEM library",
    tag: "6 subjects",
    text: "Explore Python, AI, React, Docker, quantum computing and linear algebra.",
    Icon: BookOpen,
    color: "#addaff",
  },
  {
    title: "Notebook files",
    tag: "PDF · Markdown · CSV",
    text: "Combine documents and transcripts to ask questions across sources.",
    Icon: NotebookPen,
    color: "#91e6cb",
  },
];
const tools = [
  {
    title: "Chapter detection",
    Icon: Cpu,
    detail:
      "Python and NumPy compare word patterns in nearby sections of a transcript to find changes in topic.",
  },
  {
    title: "Notebook search",
    Icon: NotebookPen,
    detail:
      "Saras ranks passages by the words they share with your question and includes excerpts you can check.",
  },
  {
    title: "Quiz checkpoints",
    Icon: Layers,
    detail:
      "Saras grades each chapter quiz, unlocks the next part when you pass and saves mistakes for review.",
  },
  {
    title: "Knowledge maps",
    Icon: Network,
    detail:
      "The map links related concepts. Your roadmap uses those connections, your skill level and your deadline to plan daily practice.",
  },
  {
    title: "Coding lab",
    Icon: Code2,
    detail:
      "Write JavaScript in the editor and run exercises in a separate browser worker using QuickJS.",
  },
  {
    title: "Saved progress",
    Icon: Database,
    detail:
      "Your learner session keeps notebooks, flashcards, tasks and lesson progress together. Return to the dashboard to pick up where you left off.",
  },
];

function Example({ step }: { step: number }) {
  const [choice, choose] = useState("");
  const [revealed, reveal] = useState(false);
  if (step === 0)
    return (
      <div className="wf-video">
        <div className="wf-planet" aria-hidden="true" />
        <strong>Saturn &amp; its rings</strong>
        <small>00:00 – 00:16 · Captions available</small>
      </div>
    );
  if (step === 1)
    return (
      <div className="wf-lines">
        {[
          "Meet Saturn",
          "Gravity and orbits",
          "Ice in the rings",
          "Orbital speed",
        ].map((title, i) => (
          <div key={title}>
            <code>0:{String(i * 4).padStart(2, "0")}</code>
            {title}
          </div>
        ))}
      </div>
    );
  if (step === 2)
    return (
      <>
        <strong>What are Saturn’s rings mostly made of?</strong>
        <div className="wf-options">
          {["Rock", "Water ice", "Gas"].map((a) => (
            <button
              key={a}
              aria-pressed={choice === a}
              onClick={() => choose(a)}
            >
              {a}
            </button>
          ))}
        </div>
        <small role="status">
          {!choice
            ? "Choose an answer"
            : choice === "Water ice"
              ? "Correct! Most particles are water ice."
              : "Try again. Think of frozen water."}
        </small>
      </>
    );
  if (step === 3)
    return (
      <>
        <strong>Why do the rings stay in orbit?</strong>
        <p>Gravity pulls the particles toward Saturn as they move around it.</p>
        <small>00:04 · Gravity and orbits</small>
      </>
    );
  return (
    <>
      <Snowflake aria-hidden />
      <strong>
        {revealed
          ? "Particles closer to Saturn orbit faster."
          : "Which particles orbit faster?"}
      </strong>
      <button onClick={() => reveal(!revealed)}>
        {revealed ? "Show question" : "Reveal answer"}
      </button>
    </>
  );
}

export function WorkflowDiagrams() {
  const [step, setStep] = useState(0);
  const current = stages[step];
  const reduce = useReducedMotion();
  return (
    <div className="wf">
      <div className="wf-board">
        <div className="wf-head">
          <span className="s-label">Interactive System Workflow</span>
          <span>Saturn lesson · {step + 1} of 5</span>
        </div>
        <div className="wf-steps" role="group" aria-label="Lesson stages">
          {stages.map(({ label, Icon, color }, i) => (
            <button
              key={label}
              aria-pressed={i === step}
              onClick={() => setStep(i)}
              style={i === step ? { background: color } : undefined}
            >
              <Icon size={21} />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <div className="wf-track">
          <div
            style={{ width: (step + 1) * 20 + "%", background: current.color }}
          />
        </div>
        <div className="wf-stage">
          <div aria-live="polite">
            <h3>{current.title}</h3>
            <p>{current.text}</p>
            <button className="wf-next" onClick={() => setStep((step + 1) % 5)}>
              {step === 4 ? "Start over" : "Next · " + stages[step + 1].label}
            </button>
          </div>
          <motion.div
            className="wf-example"
            key={step}
            style={{ borderColor: current.color }}
            initial={reduce ? false : { opacity: 0.4, y: 9 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
          >
            <Example step={step} />
          </motion.div>
        </div>
      </div>
      <span className="s-label">Content provided</span>
      <h3>Choose your starting point</h3>
      <div className="wf-sources">
        {sources.map(({ title, Icon, tag, text, color }, i) => (
          <motion.article
            key={title}
            style={{ background: color }}
            initial={false}
            whileInView={reduce ? {} : { y: [12, 0], opacity: [0.7, 1] }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.07 }}
          >
            <Icon size={30} />
            <small>{tag}</small>
            <h4>{title}</h4>
            <p>{text}</p>
          </motion.article>
        ))}
      </div>
      <span className="s-label">Feature bases</span>
      <h3>Behind the study tools</h3>
      <div className="wf-tools">
        {tools.map(({ title, Icon, detail }) => (
          <details key={title}>
            <summary>
              <Icon size={19} />
              {title}
              <Plus size={18} />
            </summary>
            <p>{detail}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
