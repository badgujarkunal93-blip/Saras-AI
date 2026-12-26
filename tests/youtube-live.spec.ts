import { test, expect } from '@playwright/test';
import type { NotebookLesson } from '../lib/notebookLesson';

test('real YouTube import, playback and first checkpoint', async ({ page }) => {
  test.skip(!process.env.LIVE_YOUTUBE, 'Opt in to external YouTube traffic');
  test.setTimeout(320_000);
  page.on('console', (message) => {
    if (message.text().includes('YouTube player error'))
      console.log(message.text());
  });
  page.on('requestfailed', (r) => {
    if (r.url().includes('googlevideo.com'))
      console.log('Media request failed', r.failure()?.errorText);
  });
  page.on('response', (r) => {
    if (r.status() >= 400 && r.url().includes('googlevideo.com'))
      console.log('YouTube media HTTP', r.status());
  });
  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Open Notebook Studio' }).click();
  await page.getByLabel('Notebook title').fill('Playback check');
  await page.getByRole('button', { name: /New notebook/ }).click();
  await page.waitForURL('**/notebook?id=*');
  await page.getByLabel('YouTube video URL').fill(process.env.LIVE_YOUTUBE!);
  await page.getByRole('button', { name: 'Start learning' }).click();
  const short = process.env.LIVE_YOUTUBE === 'https://youtu.be/jNQXAC9IVRw';
  if (short) {
    await page.getByText('Paste a timestamped transcript').click();
    await page
      .getByLabel('Timestamped transcript')
      .fill(
        '0:00 The speaker is standing at a zoo near the elephants.\n0:06 The elephants have very long trunks.\n0:14 The speaker finishes describing the elephants.',
      );
  }
  const created = page.waitForResponse(
    (r) =>
      r.url().endsWith('/study-spaces/video') &&
      r.request().method() === 'POST',
    { timeout: 65000 },
  );
  await page.getByRole('button', { name: 'Create lesson' }).click();
  const response = await created;
  const data = await response.json();
  expect(response.status(), data.error).toBe(201);
  const space =
    data.localSpace ??
    (await (await page.request.get('/api/study-spaces/' + data.id)).json())
      .space;
  const lesson: NotebookLesson = JSON.parse(space.sources[0].summary);
  const parts = lesson.segments;
  console.log(
    lesson.youtubeId,
    parts.map((s) => [s.start_seconds, s.end_seconds]),
  );
  if (short) expect(parts.length).toBe(1);
  else expect(parts.length).toBeGreaterThan(1);
  for (const [i, part] of parts.entries()) {
    expect(part.start_seconds).toBe(parts[i - 1]?.end_seconds ?? 0);
    expect(part.end_seconds - part.start_seconds).toBeLessThanOrEqual(180);
    expect(part.quiz_questions.length).toBeGreaterThan(0);
    for (const q of part.quiz_questions) {
      expect(q.options.length).toBeGreaterThan(1);
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.options).toContain(q.correct_answer);
      expect(q.explanation?.toLowerCase()).toContain(q.correct_answer.toLowerCase());
    }
  }
  const second = page
    .locator('.lecture-sidebar button')
    .filter({ hasText: /2\./ });
  if (!short) await expect(second).toBeDisabled({ timeout: 20000 });
  await page
    .getByText('Play lecture', { exact: true })
    .waitFor({ timeout: 35000 });
  await page.getByRole('button', { name: 'Play lecture', exact: true }).click();
  const frame = page.locator('iframe[src*="/embed/"]').first();
  await expect(frame).toHaveAttribute('src', new RegExp(lesson.youtubeId), {
    timeout: 20000,
  });
  const video = frame.contentFrame().locator('video').first();
  await expect
    .poll(() => video.evaluate((v) => (v as HTMLVideoElement).currentTime), {
      timeout: 30000,
    })
    .toBeGreaterThan(2);
  const seek = page.getByRole('slider', {
    name: 'Seek within current chapter',
  });
  await expect(seek).toHaveAttribute('max', String(parts[0].end_seconds - 1));
  if (!short && !process.env.WATCH_FULL_CHAPTER) {
    await seek.press('End');
    console.log('Seeking inside chapter', await seek.inputValue());
  }
  const quiz = page.getByRole('dialog', { name: 'Chapter quiz' });

  const retry = page.getByRole('button', { name: 'Retry player' });
  await expect(quiz.or(retry)).toBeVisible({
    timeout: process.env.WATCH_FULL_CHAPTER ? 215000 : 30000,
  });
  const fallback = process.env.CHECK_YOUTUBE_FALLBACK === '1';
  if (fallback) {
    await expect(retry).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Open chapter on YouTube/ }),
    ).toHaveAttribute('href', new RegExp(lesson.youtubeId));
    await page.getByRole('button', { name: 'Take chapter quiz' }).click();
  } else if (await retry.isVisible()) {
    console.log(
      await video
        .evaluate((v) => ({
          time: (v as HTMLVideoElement).currentTime,
          error: (v as HTMLVideoElement).error?.message,
        }))
        .catch(() => null),
    );
    await retry.click();
    await page
      .getByText('Play lecture', { exact: true })
      .waitFor({ timeout: 20000 });
    await page
      .getByRole('button', { name: 'Play lecture', exact: true })
      .click();
  }
  await expect(quiz).toBeVisible({ timeout: 30000 });
  await expect
    .poll(() => video.evaluate((v) => (v as HTMLVideoElement).paused))
    .toBe(true);
  if (!short) await expect(second).toBeDisabled();
  for (const q of parts[0].quiz_questions) {
    await quiz
      .getByRole('button', { name: q.correct_answer, exact: true })
      .click();
    await quiz.getByText('Verify Answer').click();
    await quiz.getByText(/Next Question|View Results/).click();
  }
  if (short) {
    await quiz.getByText('Finish lesson').click();
    await expect(page.getByText('Chapter Completed!')).toBeVisible();
    return;
  }
  await quiz.getByText('Unlock & Continue Next Part').click();
  await expect(second).toBeEnabled();
  if (fallback) return;
  await expect
    .poll(() => video.evaluate((v) => (v as HTMLVideoElement).currentTime), {
      timeout: 20000,
    })
    .toBeGreaterThan(parts[1].start_seconds + 1);
});
