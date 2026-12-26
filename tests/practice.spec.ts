import { test, expect } from '@playwright/test';
import { labs } from '../lib/practiceLabs';

test('the notebook title carries through to the video dialog', async ({
  page,
}) => {
  await page.goto('/notebook');
  await page.getByLabel('Notebook title').fill('Week one');
  await page
    .getByLabel('YouTube video URL')
    .fill('https://youtu.be/aircAruvnKk');
  await page.getByRole('button', { name: 'Start learning' }).click();
  await expect(page.getByLabel('Notebook name')).toHaveValue('Week one');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: /Try a sample/ }).click();
  await expect(page.getByLabel('Notebook name')).toHaveValue('Week one');
});

test('practice roadmap, live lab examples and shared pins', async ({
  page,
}) => {
  test.setTimeout(100000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/roadmap');
  await expect(
    page
      .getByRole('figure', { name: 'Practice minutes' })
      .locator('svg')
      .first(),
  ).toBeVisible();
  await page
    .getByLabel('Idea to pin')
    .fill('Why does an empty array give zero?');
  await page.getByRole('button', { name: 'Pin idea' }).click();
  await page.getByRole('link', { name: /2. Count positive values/ }).click();
  await expect(page.getByLabel('Exercise')).toHaveValue('1', {
    timeout: 25000,
  });
  await expect(
    page.getByText('Why does an empty array give zero?', { exact: false }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Remove pin/ }).click();
  for (const i of [1, 2, 0]) {
    await page.getByLabel('Exercise').selectOption(String(i));
    await expect(
      page.getByRole('heading', { name: labs[i].title }),
    ).toBeVisible();
    await expect(page.locator('.monaco-editor').first()).toBeVisible({
      timeout: 25000,
    });
    await page.getByRole('button', { name: 'Run tests' }).click();
    await expect(page.getByText('3 of 3 tests passed')).toBeVisible({
      timeout: 15000,
    });
    await expect(
      page.getByRole('figure', { name: 'Test outputs' }).locator('svg').first(),
    ).toBeVisible();
    await expect(
      page.locator('p:has-text("3 of 3 tests passed") svg').first(),
    ).toBeVisible();
  }
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
  await page.getByRole('link', { name: /Practice roadmap/ }).click();
  await expect(page.getByText('0 pins', { exact: false })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
  expect(errors).toEqual([]);
});

test('local tutor failure keeps private evidence out of cloud requests', async () => {
  const { queryStudySourcesWithAI } = await import('../lib/ai/gemini');
  const original = global.fetch,
    env = process.env;
  try {
    process.env = {
      ...env,
      SARAS_OLLAMA_MODEL: 'gemma4:e2b',
      GROQ_API_KEY: 'test',
      GEMINI_API_KEY: 'test',
    };
    const requests: string[] = [];
    global.fetch = async (url) => {
      requests.push(String(url));
      return new Response('', { status: 503 });
    };
    const result = await queryStudySourcesWithAI({
      question: 'What is gravity?',
      sources: [
        { id: 'a', title: 'Mechanics', text: 'Gravity attracts masses.' },
      ],
    });
    expect(requests).toEqual(['http://127.0.0.1:11434/api/chat']);
    expect(result.answer).toContain('Source search only');
  } finally {
    global.fetch = original;
    process.env = env;
  }
});
