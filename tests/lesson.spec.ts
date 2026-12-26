import { test, expect } from "@playwright/test";
import {
  buildLesson,
  parseCaptions,
  studyEvidence,
} from "../lib/notebookLesson";
const excerptCaptions =
  "0:00 Excluded intro\n0:30 Photosynthesis produces sugar from sunlight.\n2:59 Green leaves absorb light.\n3:00 Respiration releases energy from glucose.\n5:29 Cells need oxygen.\n5:30 Excluded outro";
const captions =
  "0:00 Photosynthesis produces sugar from sunlight.\n2:25 Green leaves absorb light.\n2:30 Respiration releases energy from glucose.\n4:55 Cells need oxygen.";
test("equal trim windows keep captions separate", () => {
  const { lesson, raw_text } = buildLesson(
    "abcdefghijk",
    "Test",
    parseCaptions(excerptCaptions),
    30,
    330,
  );
  expect(lesson.segments.map((s) => [s.start_seconds, s.end_seconds])).toEqual([
    [30, 180],
    [180, 330],
  ]);
  expect(raw_text).not.toContain("Excluded");
  expect(lesson.segments[0].summary).not.toContain("Respiration");
  expect(lesson.segments[1].summary).toContain("Respiration");
});
test("paste, create, answer and resume a private video notebook", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.YT = {
      Player: class {
        time = 0;
        constructor(id: string, options: any) {
          (window as any).lessonPlayer = this;
          options.events.onReady({ target: this });
        }
        getCurrentTime() {
          return this.time;
        }
        seekTo(t: number) {
          this.time = t;
        }
        pauseVideo() {}
        playVideo() {}
        destroy() {
          if ((window as any).lessonPlayer === this) delete (window as any).lessonPlayer;
        }
      },
    };
  });
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto("/");
  const url = page.getByLabel("YouTube video URL");
  await url.focus();
  await url.evaluate((el) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData(
      "text/plain",
      "https://youtu.be/abcdefghijk?t=30&end=330",
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Notebook name").fill("Plant biology");
  await page.getByText("Paste a timestamped transcript").click();
  await page.getByLabel("Timestamped transcript").fill(captions);
  await page.getByRole("button", { name: "Create lesson" }).click();
  await page.waitForURL("**/notebook?id=*", { timeout: 15000 });
  if (process.env.AWS_LAMBDA_FUNCTION_NAME === "saras_test")
    await expect(page).toHaveURL(/id=local-/);
  await page.getByRole("link", { name: "Mind map" }).click({ timeout: 15000 });
  await expect(page.getByRole("region", { name: "Mind map" })).toContainText(
    "Respiration",
  );
  await page.getByRole("link", { name: "Lesson", exact: true }).click();
  await expect(page.getByRole("slider", { name: "Seek within current chapter" })).toBeEnabled({ timeout: 15000 });
  await page.waitForFunction(() => !!(window as any).lessonPlayer);
  await page.evaluate(() => {
    (window as any).lessonPlayer.time = 150;
  });
  await page
    .getByRole("button", { name: "produces", exact: true })
    .click({ timeout: 5000 });
  await page.getByText("Verify Answer").click();
  await page.getByText("View Results").click();
  await expect(page.getByText("Need a Little Review")).toBeVisible();
  await expect(
    page
      .locator(".lecture-sidebar button")
      .filter({ hasText: /2\. Respiration/ }),
  ).toBeDisabled();
  await page.getByText("Retry Quiz").click();
  await page
    .getByRole("button", { name: "Photosynthesis", exact: true })
    .last()
    .click({ timeout: 5000 });
  await page.getByText("Verify Answer").click({ timeout: 5000 });
  await page.getByText("View Results").click();
  await page.getByText("Unlock & Continue Next Part").click({ timeout: 5000 });
  await page.getByRole("link", { name: "My notes", exact: true }).click();
  await page.getByLabel("New note title").fill("Recall");
  await page.getByText("+ Create note").click();
  await page.getByLabel("Personal notes").fill("Plants need sunlight");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "AI chat", exact: true }).click();
  await page.getByLabel("Ask a question").fill("What is photosynthesis?");
  await page
    .locator("#content")
    .getByRole("button", { name: "Ask Saras" })
    .click();
  await expect(page.locator(".s-chat")).toContainText("sunlight");
  await page.reload();
  await expect(page.locator(".s-chat")).toBeVisible();
  await page.getByRole("link", { name: "My notes", exact: true }).click();
  await expect(page.getByLabel("Personal notes")).toHaveValue(
    "Plants need sunlight",
  );
  await page.getByRole("link", { name: "Lesson", exact: true }).click();
  await page.waitForFunction(
    () => (window as any).lessonPlayer?.time === 150,
    undefined,
    { timeout: 6000 },
  );
});

test("notebook chat sends evidence and follow-up context to the configured provider", async () => {
  const { queryStudySourcesWithAI } = await import("../lib/ai/gemini");
  const previous = process.env,
    original = globalThis.fetch;
  try {
    process.env = {
      ...previous,
      GROK_CHAT_URL: "https://example.invalid/chat",
      GROK_API_KEY: "test",
      GROK_MODEL: "test-model",
    };
    let payload: any;
    globalThis.fetch = async (url, options) => {
      if (url !== process.env.GROK_CHAT_URL) throw Error();
      payload = JSON.parse(String(options?.body));
      return Response.json({
        choices: [{ message: { content: "Sunlight [1]" } }],
      });
    };
    const result = await queryStudySourcesWithAI({
      question: "What powers it?",
      sources: [
        { id: "a", title: "Plants", text: "Photosynthesis uses sunlight." },
      ],
      history: [{ role: "user", content: "Explain photosynthesis." }],
    });
    expect(payload.model).toBe("test-model");
    expect(payload.messages[1].content).toBe("Explain photosynthesis.");
    expect(payload.messages[2].content).toContain(
      "Photosynthesis uses sunlight.",
    );
    expect(result.answer).toBe("Sunlight [1]");
    expect(result.citations[0].source_id).toBe("a");
  } finally {
    globalThis.fetch = original;
    process.env = previous;
  }
});

test("an unavailable legacy lesson can be replaced from the original URL", async ({
  page,
}) => {
  await page.goto("/notebook?video=missing-legacy-record");
  await expect(page.getByText("Reopen your lesson")).toBeVisible();
  const input = page.getByLabel("YouTube video URL", { exact: true });
  await input.evaluate((el) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData(
      "text/plain",
      "https://youtu.be/abcdefghijk?t=30&end=330",
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Create a lesson");
  await dialog.getByLabel("Notebook name").fill("Replacement lesson");
  await dialog.getByText("Paste a timestamped transcript").click();
  await dialog.getByLabel("Timestamped transcript").fill(captions);
  await dialog.getByRole("button", { name: "Create lesson" }).click();
  await expect(page).toHaveURL(/notebook\?id=/);
  await expect(page.getByLabel("Lesson progress")).toContainText("5:00");
  await expect(page.getByText("Reopen your lesson")).toHaveCount(0);
});

test("creator links create isolated notebooks and section URLs", async ({
  page,
}) => {
  await page.goto("/notebook");
  const ids: string[] = [];
  for (const [video, title, term] of [
    ["abcdefghijk", "Botany", "Chlorophyll"],
    ["zyxwvutsrqp", "Optics", "Refraction"],
  ]) {
    const r = await page.request.post("/api/study-spaces/video", {
      data: {
        url: "https://studio.youtube.com/video/" + video + "/edit",
        title,
        captions:
          "0:00 " +
          term +
          " appears in these notes.\n0:55 Review the central idea.",
      },
    });
    expect(r.status()).toBe(201);
    const data = await r.json();
    ids.push(data.id);
    if (data.localSpace) {
      const scope = (
        await (await page.request.get("/api/study-spaces/video")).json()
      ).scope;
      await page.evaluate(
        ({ scope, space }) =>
          localStorage.setItem(
            "saras.lesson." + scope + "." + space.id,
            JSON.stringify(space),
          ),
        { scope, space: data.localSpace },
      );
    }
  }
  expect(ids[0]).not.toBe(ids[1]);
  await page.reload();
  for (const [i, title, term, excluded] of [
    [0, "Botany", "Chlorophyll", "Refraction"],
    [1, "Optics", "Refraction", "Chlorophyll"],
  ] as const) {
    await page.locator(".book-grid a").filter({ hasText: title }).click();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await page.getByRole("link", { name: "Transcript" }).click();
    expect(new URL(page.url()).searchParams.get("id")).toBe(ids[i]);
    await expect(page.locator(".book-section")).toContainText(term);
    await expect(page.locator(".book-section")).not.toContainText(excluded);
    await expect(page.getByLabel("Personal notes")).not.toBeVisible();
    await page.getByRole("link", { name: "All notebooks" }).click();
  }
  await expect(page.locator(".current-book")).toContainText("Optics");
});

test("attach a lecture to an empty notebook and open its tools in place", async ({
  page,
}) => {
  await page.goto("/notebook");
  await page.getByLabel("Notebook title").fill("My biology lectures");
  await page.getByRole("button", { name: /New notebook/ }).click();
  await expect(
    page.getByRole("heading", { name: "My biology lectures" }),
  ).toBeVisible();
  const input = page.getByLabel("YouTube video URL");
  await input.fill("https://youtu.be/abcdefghijk?t=30&end=330");
  const id = new URL(page.url()).searchParams.get("id");
  await page.getByRole("button", { name: "Start learning" }).click();
  await page.getByText("Paste a timestamped transcript").click();
  await page.getByLabel("Timestamped transcript").fill(captions);
  await page.getByRole("button", { name: "Create lesson" }).click();
  await expect(page.getByLabel("Lesson progress")).toContainText("5:00");
  const sidebar = page.getByRole("navigation", { name: "Notebook sections" });
  await expect(sidebar).toHaveCSS("display", "block");
  await expect(sidebar.getByText(/Lecture chapters · 2/)).toBeVisible();
  await expect(
    sidebar.getByRole("button", { name: /2\. Respiration/ }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Map this part" }).click();
  await expect(page.getByRole("region", { name: "Mind map" })).toContainText(
    "Source search only",
  );
  await sidebar.getByRole("link", { name: "Lesson", exact: true }).click();
  await page.getByLabel("Question about this part").fill("How is sugar made?");
  await page.getByRole("button", { name: "Ask about this part" }).click();
  await expect(page.locator(".s-chat")).toContainText("How is sugar made?");
  await expect(page.locator(".s-chat")).toContainText("Part 1");
  await sidebar.getByRole("link", { name: "Summary" }).click();
  await expect(page.locator(".study-result")).toContainText("Photosynthesis");
  await page.getByRole("button", { name: "Summarise key ideas" }).click();
  await expect(page.locator(".study-answer")).toBeVisible();
  await sidebar.getByRole("link", { name: "Flashcards" }).click();
  await page.locator(".study-flip summary").first().click();
  await expect(page.locator(".study-flip strong").first()).toBeVisible();
  await sidebar.getByRole("link", { name: "Summary" }).click();
  await expect(page).toHaveURL(/section=summary/);
  await page.reload();
  await expect(page.locator(".study-answer")).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("button", { name: /Notebook menu/ }).click();
  await sidebar.getByRole("link", { name: "AI chat" }).click();
  await expect(page.getByLabel("Ask a question")).toBeVisible();
  expect(new URL(page.url()).searchParams.get("id")).toBe(id);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
});

test("chapter help and multi-question checks stay within the current part", () => {
  const first = [
    "Photosynthesis converts sunlight into energy.",
    "Chlorophyll absorbs light in leaves.",
    "Carbohydrates store chemical energy.",
  ]
    .map((line) => line + " Small green cells use light for growth. ".repeat(5))
    .join(" ");
  const built = buildLesson(
    "abcdefghijk",
    "Plants",
    parseCaptions("0:00 " + first + "\n2:30 Respiration releases energy."),
    0,
    300,
  );
  const source = {
    id: "video",
    title: "Plants",
    summary: JSON.stringify(built.lesson),
    raw_text: built.raw_text,
  };
  const evidence = studyEvidence([source, { ...source, id: "other" }], {
    sourceId: "video",
    index: 0,
  });
  expect(evidence).toHaveLength(1);
  expect(evidence[0].text).toContain("Chlorophyll");
  expect(evidence[0].text).not.toContain("Respiration");
  const questions = built.lesson.segments[0].quiz_questions;
  expect(questions).toHaveLength(3);
  expect(new Set(questions.map((q) => q.id)).size).toBe(3);
  expect(JSON.stringify(questions)).not.toContain("Respiration");
  for (const q of questions) expect(q.options).toContain(q.correct_answer);
});

test("an early play request survives iframe loading and pauses at the quiz", async ({
  page,
}) => {
  await page.route("https://www.youtube.com/iframe_api", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `
      window.YT = { Player: class {
        time = 0;
        plays = 0;
        pauses = 0;
        constructor(target, options) {
          this.options = options;
          window.pendingPlayer = this;
          target.replaceWith(document.createElement("iframe"));
        }
        getCurrentTime() { return this.time; }
        seekTo(t) { this.time = t; }
        playVideo() { this.plays++; this.options.events.onStateChange({data: 3}); }
        getPlayerState() { return 3; }
        pauseVideo() { this.pauses++; }
        destroy() {}
      }};
      window.onYouTubeIframeAPIReady();
    `,
    }),
  );
  await page.goto("/notebook");
  await page
    .getByLabel("YouTube video URL")
    .fill("https://youtu.be/abcdefghijk?t=30");
  await page.getByRole("button", { name: "Start learning" }).click();
  await page.getByLabel("Notebook name").fill("Slow player");
  await page.getByText("Paste a timestamped transcript").click();
  await page.getByLabel("Timestamped transcript").fill(captions);
  await page.getByRole("button", { name: "Create lesson" }).click();
  await page.waitForFunction(() => !!(window as any).pendingPlayer);
  await page.getByRole("button", { name: "Play lecture", exact: true }).click();
  await page.clock.install();
  const result = await page.evaluate(() => {
    const player = (window as any).pendingPlayer;
    player.options.events.onReady({ target: player });
    return [
      player.options.videoId,
      player.options.playerVars.start,
      player.plays,
    ];
  });
  expect(result).toEqual(["abcdefghijk", 0, 1]);
  await page.clock.fastForward(10000);
  expect(await page.evaluate(() => (window as any).pendingPlayer.pauses)).toBe(
    0,
  );
  await page.evaluate(() => {
    const player = (window as any).pendingPlayer;
    player.options.events.onStateChange({ data: 1 });
    player.time = 150;
  });
  await expect(
    page.getByRole("dialog", { name: "Chapter quiz" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => (window as any).pendingPlayer.pauses),
  ).toBeGreaterThan(0);
  await expect(
    page
      .locator(".lecture-sidebar button")
      .filter({ hasText: /2\. Respiration/ }),
  ).toBeDisabled();
});
