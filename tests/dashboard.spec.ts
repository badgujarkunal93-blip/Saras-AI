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

import { captionCuts, validTrims } from '../lib/segments';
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
  for (const durationSeconds of [1, 47, 601]) {
    const response = await request.post('/api/ai/process-video', {
      data: { title: 'Test', durationSeconds },
    });
    const { segments } = await response.json();
    expect(validTrims(segments, durationSeconds)).toBeTruthy();
    expect(segments[0].start_sec).toBe(0);
    expect(segments.at(-1).end_sec).toBe(durationSeconds);
  }
});
