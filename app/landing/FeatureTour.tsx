import Link from "next/link";
import { useRef, useState } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import {
  BookOpen,
  Check,
  Film,
  Layers,
  NotebookPen,
  Orbit,
  Snowflake,
} from "lucide-react";

const steps = [
  {
    name: "Notebook Studio",
    title: "Give your lecture a home",
    text: "Paste a YouTube link into a notebook. Saras uses the captions to build chapters. If captions are missing, you can add a timestamped transcript.",
    action: "Create a notebook",
    href: "/notebook",
    icon: NotebookPen,
    tint: "#e9dfff",
  },
  {
    name: "Video lessons & quizzes",
    title: "Check what you understood",
    text: "Watch a short chapter, then answer a question to continue. Missed a detail? Jump back to the exact moment from your notes.",
    action: "Start a video lesson",
    href: "/notebook?kind=video",
    icon: Film,
    tint: "#dceeff",
  },
  {
    name: "Active recall",
    title: "Practise from memory",
    text: "Try answering a flashcard before you reveal it. Use the knowledge map to see how ideas like gravity and orbits connect.",
    action: "Review flashcards",
    href: "/flashcards",
    icon: Layers,
    tint: "#ddf6bd",
  },
];

function Preview({ index }: { index: number }) {
  const [answer, setAnswer] = useState("");
  const [flip, setFlip] = useState(false);
  if (index === 0)
    return (
      <>
        <strong>
          <BookOpen /> Saturn &amp; its rings
        </strong>
        {["Meet Saturn", "Gravity and orbits", "Ice in the rings"].map(
          (label, i) => (
            <div className="tour-note" key={label}>
              <code>0:0{i * 4}</code>
              {label}
            </div>
          ),
        )}
      </>
    );
  if (index === 1)
    return (
      <>
        <strong>What keeps the ice in orbit?</strong>
        {["Sunlight", "Gravity"].map((a) => (
          <button
            key={a}
            aria-pressed={answer === a}
            onClick={() => setAnswer(a)}
          >
            {a}
            {a === answer && a === "Gravity" && <Check size={16} />}
          </button>
        ))}
        <small role="status">
          {!answer
            ? "Pick an answer"
            : answer === "Gravity"
              ? "Correct! Saturn pulls the ice toward it."
              : "Try again. Think of the pull between objects."}
        </small>
      </>
    );
  return (
    <button
      className="tour-flip"
      onClick={() => setFlip(!flip)}
      aria-pressed={flip}
    >
      {flip ? <Snowflake size={36} /> : <Orbit size={36} />}
      <strong key={String(flip)}>
        {flip
          ? "Mostly particles of water ice."
          : "What are Saturn’s rings made of?"}
      </strong>
      <small>{flip ? "See question" : "Reveal answer"}</small>
    </button>
  );
}

function Step({ index }: { index: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [18, -18]);
  const radius = useTransform(
    scrollYProgress,
    [0, 0.5, 1],
    ["50% 28% 48% 35%", "30% 48% 28% 50%", "48% 32% 50% 28%"],
  );
  const { name, title, text, action, href, icon: Icon, tint } = steps[index];
  return (
    <motion.div
      className="tour-step"
      ref={ref}
      style={{ background: tint }}
      initial={false}
      whileInView={reduce ? {} : { y: [20, 0], opacity: [0.65, 1] }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55 }}
    >
      <div>
        <div className="tour-name">
          <Icon size={19} /> 0{index + 1} · {name}
        </div>
        <h3>{title}</h3>
        <p>{text}</p>
        <Link href={href} className="s-btn">
          {action}
        </Link>
      </div>
      <div className="tour-art">
        <motion.div
          className="tour-shape"
          style={{ borderRadius: reduce ? "40%" : radius }}
        />
        <motion.div className="tour-sheet" style={{ y: reduce ? 0 : y }}>
          <Preview index={index} />
        </motion.div>
      </div>
    </motion.div>
  );
}

export function FeatureTour() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start center", "end center"],
  });
  const trail = useSpring(scrollYProgress, { stiffness: 110, damping: 24 });
  const reduce = useReducedMotion();
  return (
    <section id="features" className="s-section">
      <h2>
        One lecture, <span>three ways to learn.</span>
      </h2>
      <div className="tour" ref={ref}>
        <div className="tour-line">
          <motion.div style={{ scaleY: reduce ? 1 : trail }} />
        </div>
        {steps.map((step, index) => (
          <Step key={step.name} index={index} />
        ))}
      </div>
    </section>
  );
}
