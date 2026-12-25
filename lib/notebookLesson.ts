import type { SegmentItem } from "@/components/player/SegmentedPlayer";
import type { TranscriptItem } from "@/lib/services/transcript";
import { formatTime } from "@/lib/utils";

export type NotebookLesson = {
  version: 1;
  mediaUrl?: string;
  youtubeId: string;
  channel: string;
  segments: SegmentItem[];
  completed: number;
};
export function readLesson(summary?: string | null): NotebookLesson | null {
  if (!summary?.startsWith('{"version":1,')) return null;
  try {
    const data = JSON.parse(summary);
    return data.youtubeId && data.segments?.length ? data : null;
  } catch {
    return null;
  }
}
export function parseCaptions(text: string) {
  return text
    .replace(/^(\[?(?:\d+:)?\d{1,2}:\d{2}\]?)\s*\r?\n(?=\S)/gm, "$1 ")
    .split(/\r?\n/)
    .flatMap((line) => {
      const m = line
        .trim()
        .match(/^\[?(?:(\d+):)?(\d{1,2}):([0-5]\d)\]?\s+(.+)$/);
      if (!m) return [];
      return [
        {
          offset: Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]),
          text: m[4],
          duration: 5,
        },
      ];
    })
    .sort((a, b) => a.offset - b.offset);
}
export function buildLesson(
  youtubeId: string,
  channel: string,
  items: TranscriptItem[],
  start: number,
  end: number,
) {
  if (
    !Number.isFinite(start + end) ||
    start < 0 ||
    end <= start ||
    end - start > 43200
  )
    throw Error("Check the start and end times (up to 12 hours).");
  const count = Math.max(
    1,
    Math.round((end - start) / 150),
    Math.ceil((end - start) / 180),
  );
  const boundary = (i: number) =>
    start + Math.round((i * (end - start)) / count);
  const chunks = Array.from({ length: count }, () => [] as string[]);
  let index = 0;
  for (const item of items) {
    if (item.offset < start || item.offset >= end) continue;
    while (index < count - 1 && item.offset >= boundary(index + 1)) index++;
    chunks[index].push(item.text.trim());
  }
  const texts = chunks.map((c) => c.join(" ").replace(/\s+/g, " ").trim());
  const terms = (s: string) =>
    Array.from(new Set(s.match(/[\p{L}\p{M}\d-]{4,}/gu) || [])).filter(
      (t) =>
        !/^(this|that|from|your|have|what|with|will|just|they|there|about|when|then|which|into|these|going|because|would|really|some|more|here|were|their|also|like|than|been|very|only|them|does|want)$/i.test(
          t,
        ),
    );

  const segments: SegmentItem[] = texts.map((text, i) => {
    const frequency = new Map<string, number>();
    for (const word of text.toLowerCase().match(/[\p{L}\p{M}\d-]{4,}/gu) || [])
      frequency.set(word, (frequency.get(word) || 0) + 1);
    const score = (word: string) =>
      Math.min(word.length, 16) * (frequency.get(word.toLowerCase()) || 1);
    const words = terms(text).sort((a, b) => score(b) - score(a));
    const answer = words.find((w) => w.length <= 24);
    if (!answer)
      throw Error(
        "A chapter has too little caption text. Add timestamped captions for every part of the video.",
      );
    const pos = text.indexOf(answer);
    const excerpt = text.slice(Math.max(0, pos - 64), pos + answer.length + 75);
    // Each question and all distractors come from this chapter alone.
    const options = words
      .filter((w) => w.length <= 24 && w.toLowerCase() !== answer.toLowerCase())
      .slice(0, 3);
    options.splice((pos + i) % (options.length + 1), 0, answer);
    const start_seconds = boundary(i),
      end_seconds = boundary(i + 1);
    const title = Array.from(
      new Map(words.map((w) => [w.toLowerCase(), w])).values(),
    )
      .slice(0, 2)
      .join(" · ")
      .slice(0, 72);
    const sentences = text.split(/(?<=[.!?।])\s+/);
    const highlights = sentences
      .map((line, i) => ({
        line,
        i,
        weight: words.slice(0, 6).filter((w) => line.includes(w)).length,
      }))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 3)
      .sort((a, b) => a.i - b.i)
      .map(({ line }) => line)
      .join(" ");
    const summary =
      highlights.slice(0, 420) + (highlights.length > 420 ? "…" : "");
    return {
      id: "part-" + i,
      order_index: i,
      title,
      summary,
      start_seconds,
      end_seconds,
      quiz_questions: [
        {
          id: "recall-" + i,
          question:
            options.length > 1
              ? "Complete the caption: “" +
                excerpt.replaceAll(answer, "_____") +
                "”"
              : "Which term appears in this chapter?",
          options: options.length > 1 ? options : [answer, "None of these"],
          correct_answer: answer,
          explanation: formatTime(start_seconds) + " · " + excerpt,
        },
      ],
    };
  });
  const lesson: NotebookLesson = {
    version: 1,
    youtubeId,
    channel,
    segments,
    completed: 0,
  };
  const raw_text = segments
    .map(
      (s, i) =>
        "[" +
        formatTime(s.start_seconds) +
        "–" +
        formatTime(s.end_seconds) +
        "] " +
        texts[i],
    )
    .join("\n");
  return { lesson, raw_text };
}
