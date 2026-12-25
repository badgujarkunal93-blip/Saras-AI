import { processVideoWithAI } from '../lib/ai/gemini';
import { captionCuts, validTrims } from '../lib/segments';
import { test, expect } from '@playwright/test';

test('workspace interactions and manual task shredding', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/dashboard');
  await expect(page.getByText('Activity trend')).toBeVisible();
  await page.request.post('/api/progress', { data: { videoId: 'aircAruvnKk' } });
  await page.reload();
  await expect(page.getByLabel('Saved chapter position')).toHaveAttribute('aria-disabled', 'true');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('button', { name: 'Deep focus' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await expect(page.getByRole('radio', { name: 'Lab' })).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByText('Set duration', { exact: false }).first().click();
  await page.getByRole('spinbutton').last().press('ArrowDown');
  await expect(page.getByText('26:00')).toBeVisible();
  await page.getByText('Start session').click();
  await expect(page.getByText('25:59')).toBeVisible();
  await page.getByLabel('Reset timer').click();
  await expect(page.getByText('26:00')).toBeVisible();
  const add = async (label: string) =>
    (await (await page.request.post('/api/tasks', { data: { label } })).json()).task;
  const task = await add('Finished reading');
  const open = await add('Pending reading');
  expect((await page.request.delete('/api/tasks?id=' + open.id + '&completed=true')).ok()).toBeFalsy();
  await page.request.patch('/api/tasks', { data: { id: task.id, done: true } });
  await page.getByText('Manage study tasks', { exact: false }).click();
  await page.getByText('Shred completed tasks').click();
  const deleted = page.waitForResponse((r) => r.request().method() === 'DELETE');
  await page.locator('.shredder__item').press('Delete');
  expect((await deleted).ok()).toBeTruthy();
  await expect(page.getByText('All completed tasks cleared.')).toBeVisible();
  await page.reload();
  await page.getByRole('radio', { name: 'Notebook' }).click();
  await expect(page).toHaveURL(/notebook/);
  expect(errors).toEqual([]);
});

test('trims respect caption boundaries and actual duration', async ({ request }) => {
  expect(
    captionCuts(300, 2, [
      { offset: 0, text: 'Introduction.' },
      { offset: 147, text: 'Next topic' },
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
  const unauthorized=await request.post('/api/ai/process-video',{data:{title:'Test',durationSeconds:47}});
  expect(unauthorized.status()).toBe(401);
  for (const durationSeconds of [1, 47, 601]) {
    const response = await request.post('/api/ai/process-video', {
      headers:{Authorization:'Bearer '+process.env.SARAS_TEST_ADMIN},
      data: { title: 'Test', durationSeconds },
    });
    const { segments } = await response.json();
    expect(validTrims(segments, durationSeconds)).toBeTruthy();
    expect(segments[0].start_sec).toBe(0);
    expect(segments.at(-1).end_sec).toBe(durationSeconds);
  }
});

test('overlapping AI chapters fall back to a contiguous timeline', async () => {
  const originalFetch = globalThis.fetch;
  const savedEnv = process.env;
  try {
    process.env = { ...savedEnv, GEMINI_API_KEY: '', GROQ_API_KEY: 'mock' };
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
    const result = await processVideoWithAI({ title: 'Intervals', durationSeconds: 360 });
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

test('Notebook hosts lesson browsing and preserves old links', async ({ page }) => {
  await page.goto('/discover');
  await expect(page).toHaveURL(/\/notebook$/);
  const icon = page.locator('link[rel="icon"][href*="icon.svg"]').first();
  await expect(icon).toHaveCount(1);
  expect((await page.request.get((await icon.getAttribute('href'))!)).ok()).toBeTruthy();
  const nav = page.getByRole('navigation');
  await expect(nav.getByRole('radio')).toHaveCount(4);
  const notebook = nav.getByRole('radio', { name: 'Notebook' });
  await notebook.hover();
  await expect(notebook).toHaveCSS('text-decoration-line', 'none');
  await expect(notebook).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: /Theme:/ }).click();
  await page.getByRole('button', { name: /Theme:/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.setViewportSize({ width: 375, height: 812 });

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await page.getByLabel('Topic category').selectOption('Web Development');
  await expect(page.getByRole('heading', { name: /React Server/ })).toBeVisible();
  await page.getByRole('radio', { name: 'Vertex GDNA' }).click();
  await expect(page.getByRole('heading', { name: 'Vertex GDNA Course' })).toBeVisible();
  await page.getByRole('radio', { name: 'History' }).click();
  await expect(page.getByRole('heading', { name: 'Lesson history' })).toBeVisible();
  await page.getByRole('radio', { name: 'Practice' }).click();
  await expect(page.getByRole('link', { name: 'Open flashcards' })).toBeVisible();
  await page.goto('/mistakes');
  await expect(page).toHaveURL(/notebook\?view=review/);
  await expect(page.getByRole('heading', { name: 'Checkpoint review' })).toBeVisible();
  await page.getByRole('link', { name: /All lessons/ }).click();
  await page.getByLabel('Topic or YouTube link').fill('https://youtu.be/aircAruvnKk');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Create a lesson');
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.goto('/notebook?video=aircAruvnKk');
  await expect(page.getByText('File Explorer')).toBeVisible();
  await expect(page.getByText(/vertex-gdna\//)).toBeVisible();
  await expect(page.getByText('Main Trimmer Studio')).toBeVisible();
  await expect(page.getByText('Topic Checkpoints')).toBeVisible();
  await page.getByRole('button', { name: /02 · Gradient descent/ }).click();
  await expect(page).toHaveURL(/\/notebook\?video=/);
  await expect(page.getByRole('heading', { name: /Gradient descent, how neural/i })).toBeVisible({ timeout: 15000 });

  // Verify PRISM Companion Tabs & Main Video Trimmer in the redesigned lesson window
  await page.getByRole('button', { name: 'Concept Tree', exact: true }).click();
  await expect(page.getByText(/Segment Prerequisite Flow/)).toBeVisible();
  await page.getByRole('button', { name: /Lecture Companion/ }).click();
  await page.getByLabel('Lecture companion note').fill('Gradient descent follows negative gradient');
  await page.getByRole('button', { name: '+ Note' }).click();
  await expect(page.getByText('Gradient descent follows negative gradient')).toBeVisible();
  await page.getByRole('button', { name: 'Viva & Practice', exact: true }).click();
  await expect(page.getByText(/Viva Question/)).toBeVisible();

  await page.getByRole('button', { name: 'Load Demo Clip' }).click();
  await expect(page.getByText(/Trimmed “Saturn & its rings — Trimmed Clip”/)).toBeVisible({ timeout: 15000 });
  await expect(page.getByText(/trimmed-clips\//)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});

test('Dashboard keeps notebook, live demo, workflows and ML video trimmer inline without yellow redirect', async ({
  page,
  request,
}) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/dashboard/);

  // Create a notebook right inside /dashboard and confirm we stay on /dashboard
  await page.getByLabel('Notebook title').fill('Embedded Physics');
  await page.getByRole('button', { name: /New notebook/ }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByLabel('Source title')).toBeVisible();

  // Switch to Live Demo tab inside Dashboard
  await page.getByRole('tab', { name: /Live Demo/ }).click();
  await expect(page.getByText('Saturn & its rings')).toBeVisible();

  // Switch to Video Trimmer & Quizzes tab and run Demo ML parser
  await page.getByRole('tab', { name: /Video Link Trimmer/ }).click();
  await page.getByRole('button', { name: 'Load Demo Video' }).click();
  await expect(page.getByText(/Segment Checkpoint Quizzes/)).toBeVisible({ timeout: 15000 });

  // Switch to Workflows tab inside Dashboard
  await page.getByRole('tab', { name: /Workflows/ }).click();
  await expect(page.getByText('Python ML Topic Trimmer')).toBeVisible();

  // Switch to Modules & Lessons tab and open a Vertex GDNA chapter inline inside /dashboard
  await page.getByRole('tab', { name: /Modules & Lessons/ }).click();
  await page.getByRole('button', { name: /Ch 01 ·/ }).click();
  await expect(page).toHaveURL(/\/dashboard\?.*tab=modules.*video=/);
  await expect(page.getByText('File Explorer')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('Topic Checkpoints')).toBeVisible();

  // Direct /video/[id] renders redesigned Shell + File Explorer (no legacy white Module 1 sidebar)
  await page.goto('/video/aircAruvnKk');
  await expect(page.getByRole('navigation').getByRole('radio')).toHaveCount(4);
  await expect(page.getByText('File Explorer')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('MODULE 1 (10)')).toHaveCount(0);

  // Verify Python ML video parser API with YouTube trim bounds & 0 LLM tokens
  const res = await request.post('/api/video-parser', {
    data: {
      url: 'https://youtu.be/aircAruvnKk?t=30&end=210',
      saveToLibrary: false,
    },
  });
  expect(res.ok()).toBeTruthy();
  const parsed = await res.json();
  expect(parsed.trim_start).toBe(30);
  expect(parsed.ml_metrics.engine).toContain('Python 3');
  expect(parsed.ml_metrics.tokens_used).toBe(0);
  expect(parsed.segments.length).toBeGreaterThan(0);
  expect(parsed.segments[0].quiz_questions.length).toBeGreaterThan(0);

  // Verify Hero page renders content catalog, workflow diagram, and feature bases on desktop & mobile
  await page.goto('/');
  await expect(page.getByText('Interactive System Workflow')).toBeVisible();
  await expect(page.getByText('Content provided', { exact: true })).toBeVisible();
  await expect(page.getByText('Feature bases', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});
