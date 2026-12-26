import { test, expect } from "@playwright/test";

const url = "https://example.org/lecture.mp4";
const transcriptText = [
  "0:00 Excluded introduction.",
  "0:30 Saturn is a gas giant with rings of water ice.",
  "0:50 Gravity keeps the particles in orbit.",
  "1:30 Volcanoes form where magma reaches the surface.",
  "2:25 Lava cools and creates volcanic rock.",
  "2:30 Excluded conclusion.",
].join("\n");

test("trimmed quizzes and flashcards stay within timestamped chapters", async ({
  request,
}) => {
  const res = await request.post("/api/video-parser", {
    data: {
      url,
      transcriptText,
      trimStart: 30,
      trimEnd: 150,
      targetSegments: 2,
      saveToLibrary: false,
    },
  });
  expect(res.status()).toBe(200);
  const lesson = await res.json();
  expect(
    lesson.transcript_items.map((item: { offset: number }) => item.offset),
  ).toEqual([30, 50, 90, 145]);
  expect(lesson.segments).toHaveLength(2);
  expect(lesson.flashcards).toHaveLength(2);
  for (const [i, part] of lesson.segments.entries()) {
    expect([part.start_seconds, part.end_seconds]).toEqual([
      30 + i * 60,
      90 + i * 60,
    ]);
    expect(part.summary).toContain(i ? "Volcanoes" : "Saturn");
    expect(JSON.stringify([part, lesson.flashcards[i]])).not.toMatch(
      i ? /Excluded|Saturn/i : /Excluded|Volcanoes/i,
    );
    expect(part.quiz_questions.length).toBeGreaterThan(0);
    for (const q of part.quiz_questions) {
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.options.length).toBeGreaterThan(1);
      expect(q.options).toContain(q.correct_answer);
      expect(q.explanation.toLowerCase()).toContain(
        q.correct_answer.toLowerCase(),
      );
    }
  }
});
test("invalid sources and empty clips do not create unrelated quizzes", async ({
  request,
}) => {
  for (const [data, status] of [
    [{ url: "not a video" }, 400],
    [{ url, trimStart: 50, trimEnd: 10 }, 400],
    [{ url }, 422],
    [{ url, transcriptText, trimStart: 200, trimEnd: 300 }, 422],
  ] as const) {
    const res = await request.post("/api/video-parser", { data });
    expect(res.status()).toBe(status);
    expect(await res.json()).toHaveProperty("error");
  }
});
