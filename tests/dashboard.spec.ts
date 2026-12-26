import { processVideoWithAI } from "../lib/ai/gemini";
import { captionCuts, validTrims } from "../lib/segments";
import { test, expect } from "@playwright/test";

test("workspace interactions and manual task shredding", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/dashboard");
  await expect(page.getByText("Activity trend")).toBeVisible();
  await page.request.post("/api/progress", {
    data: { videoId: "aircAruvnKk" },
  });
  await page.reload();
  await expect(page.getByLabel("Saved chapter position")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("button", { name: "Deep focus" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await expect(page.getByRole("radio", { name: "Lab" })).toBeInViewport({
    ratio: 1,
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByText("Set duration", { exact: false }).first().click();
  await page.getByRole("spinbutton").last().press("ArrowDown");
  await expect(page.getByText("26:00")).toBeVisible();
  await page.getByText("Start session").click();
  await expect(page.getByText("25:59")).toBeVisible();
  await page.getByLabel("Reset timer").click();
  await expect(page.getByText("26:00")).toBeVisible();
  const add = async (label: string) =>
    (await (await page.request.post("/api/tasks", { data: { label } })).json())
      .task;
  const task = await add("Finished reading");
  const open = await add("Pending reading");
  expect(
    (
      await page.request.delete("/api/tasks?id=" + open.id + "&completed=true")
    ).ok(),
  ).toBeFalsy();
  await page.request.patch("/api/tasks", { data: { id: task.id, done: true } });
  await page.getByText("Manage study tasks", { exact: false }).click();
  await page.getByText("Shred completed tasks").click();
  const deleted = page.waitForResponse(
    (r) => r.request().method() === "DELETE",
  );
  await page.locator(".shredder__item").press("Delete");
  expect((await deleted).ok()).toBeTruthy();
  await expect(page.getByText("All completed tasks cleared.")).toBeVisible();
  await page.reload();
  await page.getByRole("radio", { name: "Notebook" }).click();
  await expect(page).toHaveURL(/notebook/);
  expect(errors).toEqual([]);
});

test("trims respect caption boundaries and actual duration", async ({
  request,
}) => {
  expect(
    captionCuts(300, 2, [
      { offset: 0, text: "Introduction." },
      { offset: 147, text: "Next topic" },
    ]),
  ).toEqual([0, 147, 300]);
  expect(
    validTrims(
      [
        { start_sec: 1, end_sec: 8 },
        { start_sec: 7, end_sec: 12 },
      ],
      12,
    ),
  ).toBeFalsy();
  expect(validTrims([{ start_sec: 1, end_sec: 13 }], 12)).toBeFalsy();
  expect(validTrims([{ start_sec: 1, end_sec: 10 }], 12)).toBeTruthy();
  const unauthorized = await request.post("/api/ai/process-video", {
    data: { title: "Test", durationSeconds: 47 },
  });
  expect(unauthorized.status()).toBe(401);
  for (const durationSeconds of [1, 47, 601]) {
    const response = await request.post("/api/ai/process-video", {
      headers: { Authorization: "Bearer " + process.env.SARAS_TEST_ADMIN },
      data: { title: "Test", durationSeconds },
    });
    const { segments } = await response.json();
    expect(validTrims(segments, durationSeconds)).toBeTruthy();
    expect(segments[0].start_sec).toBe(0);
    expect(segments.at(-1).end_sec).toBe(durationSeconds);
  }
});

test("overlapping AI chapters fall back to a contiguous timeline", async () => {
  const originalFetch = globalThis.fetch;
  const savedEnv = process.env;
  try {
    process.env = { ...savedEnv, GEMINI_API_KEY: "", GROQ_API_KEY: "mock" };
    const content = JSON.stringify({
      segments: [
        { start_sec: 0, end_sec: 200 },
        { start_sec: 175, end_sec: 360 },
      ],
    });
    let called = false;
    globalThis.fetch = async () => {
      called = true;
      return Response.json({ choices: [{ message: { content } }] });
    };
    const result = await processVideoWithAI({
      title: "Intervals",
      durationSeconds: 360,
    });
    expect(called).toBeTruthy();
    expect(result.fallback).toBeTruthy();
    expect(result.segments.map((s) => [s.start_sec, s.end_sec])).toEqual([
      [0, 180],
      [180, 360],
    ]);
  } finally {
    globalThis.fetch = originalFetch;
    process.env = savedEnv;
  }
});

test("Notebook hosts lesson browsing and preserves old links", async ({
  page,
}) => {
  await page.goto("/discover");
  await expect(page).toHaveURL(/\/notebook$/);
  const icon = page.locator('link[rel="icon"][href*="icon.svg"]').first();
  await expect(icon).toHaveCount(1);
  expect(
    (await page.request.get((await icon.getAttribute("href"))!)).ok(),
  ).toBeTruthy();
  const nav = page.getByRole("navigation");
  await expect(nav.getByRole("radio")).toHaveCount(4);
  const notebook = nav.getByRole("radio", { name: "Notebook" });
  await notebook.hover();
  await expect(notebook).toHaveCSS("text-decoration-line", "none");
  await expect(notebook).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: /Theme:/ }).click();
  await page.getByRole("button", { name: /Theme:/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.setViewportSize({ width: 375, height: 812 });

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
  await expect(
    page.getByRole("navigation", { name: "Notebook types" }),
  ).toBeVisible();
  await expect(page.getByText("File Explorer")).toHaveCount(0);
  await page.goto("/mistakes");
  await expect(
    page.getByRole("heading", { name: "Checkpoint review" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "All notebooks" }).click();
  await page
    .getByLabel("YouTube video URL")
    .fill("https://youtu.be/aircAruvnKk");
  await page.getByRole("button", { name: "Start learning" }).click();
  await expect(page.getByRole("dialog")).toContainText("Create a lesson");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.goto("/notebook?video=aircAruvnKk");
  await page.getByRole("link", { name: "Original player" }).click();
  await expect(page.getByText("File Explorer")).toBeVisible();
  await expect(page.getByText(/vertex-gdna\//)).toBeVisible();
  await expect(page.getByText("Main Trimmer Studio")).toBeVisible();
  await expect(page.getByText("Topic Checkpoints")).toBeVisible();
  await page.getByRole("button", { name: /02 · Gradient descent/ }).click();
  await expect(page).toHaveURL(/\/video\//);
  await expect(
    page.getByRole("heading", { name: /Gradient descent, how neural/i }),
  ).toBeVisible({ timeout: 15000 });

  // Verify PRISM Companion Tabs & Main Video Trimmer in the redesigned lesson window
  await page.getByRole("button", { name: "Concept Tree", exact: true }).click();
  await expect(page.getByText(/Segment Prerequisite Flow/)).toBeVisible();
  await page.getByRole("button", { name: /Lecture Companion/ }).click();
  await page
    .getByLabel("Lecture companion note")
    .fill("Gradient descent follows negative gradient");
  await page.getByRole("button", { name: "+ Note" }).click();
  await expect(
    page.getByText("Gradient descent follows negative gradient"),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Viva & Practice", exact: true })
    .click();
  await expect(page.getByText(/Viva Question/)).toBeVisible();

  await page.getByRole("button", { name: "Load Demo Clip" }).click();
  await expect(
    page.getByText(/Trimmed “Saturn & its rings — Trimmed Clip”/),
  ).toBeVisible({ timeout: 15000 });
  await expect(page.getByText(/trimmed-clips\//)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
});

test("Dashboard links to a separate library and preserves the standalone course player", async ({
  page,
  request,
}) => {
  await page.goto("/dashboard");
  await expect(page.getByText("Load Demo Video")).toHaveCount(0);
  await page.getByRole("link", { name: "Open Notebook Studio" }).click();
  await expect(page).toHaveURL(/\/notebook$/);
  await page.getByLabel("Notebook title").fill("Physics");
  await page.getByRole("button", { name: /New notebook/ }).click();
  await expect(page.getByLabel("Source title")).toBeVisible();
  await page.getByRole("link", { name: "All notebooks" }).click();
  await page.getByRole("link", { name: /Documents/ }).click();
  await expect(page.getByRole("link", { name: /Physics/ })).toBeVisible();
  await page.getByRole("link", { name: /Videos/ }).click();
  await expect(page.getByRole("link", { name: /Physics/ })).toHaveCount(0);
  // Direct /video/[id] renders redesigned Shell + File Explorer (no legacy white Module 1 sidebar)
  await page.goto("/video/aircAruvnKk");
  await expect(page.getByRole("navigation").getByRole("radio")).toHaveCount(4);
  await expect(page.getByText("File Explorer")).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("MODULE 1 (10)")).toHaveCount(0);

  // Verify Python ML video parser API with YouTube trim bounds & 0 LLM tokens
  const res = await request.post("/api/video-parser", {
    data: {
      url: "https://youtu.be/aircAruvnKk?t=30&end=210",
      transcriptText: [
        "0:30 Neural networks connect layers of neurons.",
        "1:15 Each neuron receives several weighted inputs.",
        "2:00 Activation functions transform the weighted sum.",
        "3:25 The output layer predicts the most likely digit.",
      ].join("\n"),
      saveToLibrary: false,
    },
  });
  expect(res.ok()).toBeTruthy();
  const parsed = await res.json();
  expect(parsed.trim_start).toBe(30);
  expect(parsed.ml_metrics.engine).toContain("Python 3");
  expect(parsed.ml_metrics.tokens_used).toBe(0);
  expect(parsed.segments.length).toBeGreaterThan(0);
  expect(parsed.segments[0].quiz_questions.length).toBeGreaterThan(0);

  // Verify Hero page renders content catalog, workflow diagram, and feature bases on desktop & mobile
  await page.goto("/");
  await expect(page.getByText("Interactive System Workflow")).toBeVisible();
  await expect(
    page.getByText("Content provided", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Feature bases", { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
});

test("dashboard bento preserves controls, reflows and respects motion preferences", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/dashboard");
  const grid = page.locator(".magic-bento");
  const cards = grid.locator(":scope > section");
  await expect(cards).toHaveCount(11);
  const duration = grid.locator("summary").filter({ hasText: "Set duration" });
  await duration.hover();
  await expect(grid).toHaveAttribute("data-lit", "");
  await duration.click();
  await expect(grid).toHaveAttribute("data-wave", "");
  await expect(grid.getByRole("spinbutton").last()).toBeVisible();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(grid).not.toHaveAttribute("data-lit", "");
  await expect(grid).not.toHaveAttribute("data-wave", "");
  await duration.click();
  await expect(grid).not.toHaveAttribute("data-wave", "");
  expect(
    await cards
      .first()
      .evaluate((el) => getComputedStyle(el, "::after").content),
  ).toBe("none");

  for (const [width, columns] of [
    [1280, 3],
    [820, 2],
    [375, 1],
  ]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await grid.evaluate(
        (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
      ),
    ).toBe(columns);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
  await page.getByRole("link", { name: "Open Notebook Studio" }).focus();
  await page.keyboard.press("Tab");
  const create = grid.getByRole("link", { name: "New video notebook" });
  await expect(create).toBeFocused();
  await expect(create).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/notebook\?kind=video/);
});

test("dashboard counts use learner activity and keep stable accessible values", async ({
  page,
}) => {
  await page.goto("/dashboard");
  const streak = page.getByRole("heading", { name: "0 day streak" });
  await expect(streak).toBeVisible();
  const progress = await page.request.post("/api/progress", {
    data: { videoId: "aircAruvnKk" },
  });
  expect(progress.ok()).toBeTruthy();
  // Keep the streak below the fold until the observer is attached.
  await page.setViewportSize({ width: 390, height: 480 });
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/dashboard");
    await page.evaluate(() => window.scrollTo(0, 0));
    const active = page.getByRole("heading", { name: "1 day streak" });
    const digits = active.locator(".count-up [aria-hidden]");
    await expect(digits).not.toBeInViewport();
    await digits.evaluate((el) => {
      new MutationObserver(() =>
        el.setAttribute("data-changed", "true"),
      ).observe(el, { childList: true, characterData: true, subtree: true });
    });
    await active.scrollIntoViewIfNeeded();
    if (reducedMotion === "no-preference") {
      await expect(digits).toHaveAttribute("data-changed", "true");
    } else {
      // Allow intersection delivery and the first animation frames.
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve()),
              ),
            ),
          ),
      );
      await expect(digits).not.toHaveAttribute("data-changed", "true");
    }
    await expect(digits).toHaveText("1");
    const cards = page.getByRole("link", { name: /^\d+ pending lesson cards/ });
    await cards.scrollIntoViewIfNeeded();
    await expect(cards.locator(".count-up [aria-hidden]")).toHaveText(
      await cards.locator(".sr-only").innerText(),
    );
    await expect(cards).toHaveAttribute("href", "/flashcards");
  }
});

test("study task checks persist, sync with the panel and recover after failed saves", async ({
  page,
}) => {
  await page.goto("/dashboard");
  const label = "Review chapter notes";
  const manage = page.getByRole("button", { name: /Manage study tasks/ });
  await manage.click();
  const panel = page.getByRole("dialog", { name: "Study goals and tasks" });
  await panel.getByLabel("New study task").fill(label);
  await panel.getByRole("button", { name: "Add", exact: true }).click();
  const item = panel.getByRole("checkbox", { name: label });
  await expect(item).not.toBeChecked();
  await panel.getByRole("button", { name: "Close study tasks" }).click();
  const plan = page
    .locator(".magic-bento")
    .getByRole("checkbox", { name: label });
  await plan.focus();
  await plan.press("Space");
  await expect(plan).toHaveAttribute("aria-busy", "false");
  await expect(plan).toBeChecked();
  await expect(plan).toBeFocused();
  await page.reload();
  await expect(plan).toBeChecked();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await manage.click();
  await expect(item).toBeChecked();
  await expect(panel.locator(".spring-check__label")).toHaveCSS(
    "transition-duration",
    "0s",
  );
  await panel.getByText(label, { exact: true }).click();
  await expect(item).toHaveAttribute("aria-busy", "false");
  await expect(item).not.toBeChecked();
  await page.keyboard.press("Escape");
  await expect(plan).not.toBeChecked();
  await page.route("**/api/tasks", (route) => route.fulfill({ status: 500 }), {
    times: 1,
  });
  await plan.press("Space");
  await expect(
    page.getByRole("alert").filter({ hasText: "Could not update" }),
  ).toBeVisible();
  await expect(plan).not.toBeChecked();
  await manage.click();
  await panel.getByRole("button", { name: "Delete task: " + label }).click();
  await expect(item).toHaveCount(0);
  await panel.getByRole("button", { name: "Close study tasks" }).click();
  await expect(plan).toHaveCount(0);
});

test("linked task remains in sync if the panel closes before the save", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/dashboard");
  const label = "Review gravity";
  const added = await page.request.post("/api/tasks", {
    data: { label, linked_video_id: "test-video" },
  });
  expect(added.ok()).toBeTruthy();
  await page.reload();
  const manage = page.getByRole("button", { name: /Manage study tasks/ });
  await manage.click();
  const panel = page.getByRole("dialog", { name: "Study goals and tasks" });
  await expect(panel.getByRole("link", { name: /Mechanics/ })).toHaveAttribute(
    "href",
    "/video/test-video",
  );
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/tasks", async (route) => {
    if (route.request().method() === "PATCH") await gate;
    await route.continue();
  });
  const task = panel.getByRole("checkbox", { name: label });
  await task.press("Space");
  await expect(task).toHaveAttribute("aria-busy", "true");
  await panel.getByRole("button", { name: "Close study tasks" }).click();
  const plan = page
    .locator(".magic-bento")
    .getByRole("checkbox", { name: label });
  await expect(plan).not.toBeChecked();
  release();
  await expect(plan).toBeChecked();
  await expect(manage).toBeFocused();
});

test("dashboard activity, recall links and focus meter reflect learner state", async ({ page }) => {
  await page.goto("/dashboard");
  const grid = page.locator(".magic-bento");
  await expect(grid.locator(".study-week")).toHaveCount(4);
  await expect(grid.locator('[data-level="0"]')).toHaveCount(28);
  await expect(grid.getByText("No lesson cards yet")).toBeVisible();
  await expect(grid.getByRole("link", { name: "Review questions" })).toHaveAttribute("href", "/notebook?view=review");
  await expect(grid.getByRole("link", { name: "Plan exam prep" })).toHaveAttribute("href", "/exam");
  const meter = grid.getByRole("progressbar", { name: "Focus time elapsed" });
  await grid.getByRole("button", { name: "Start session" }).click();
  await expect(meter).not.toHaveAttribute("value", "0");
  await grid.getByRole("button", { name: "Reset timer" }).click();
  await expect(meter).toHaveAttribute("value", "0");
  const progress = await page.request.post("/api/progress", { data: { videoId: "aircAruvnKk" } });
  expect(progress.ok()).toBeTruthy();
  await page.reload();
  await expect(grid.getByText("1 / 28 days active")).toBeVisible();
  await expect(grid.locator(".study-week [data-level]").last()).toHaveAttribute("data-level", "1");
  await grid.getByRole("button", { name: "Notebook", exact: true }).click();
  await expect(page).toHaveURL(/\/notebook$/);
});
