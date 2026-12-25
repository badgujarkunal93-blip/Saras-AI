import { defineConfig } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const baseURL = 'http://localhost:3219';
export default defineConfig({
  testDir: 'tests',
  workers: 1,
  timeout: 60000,
  use: { baseURL, channel: process.env.CI ? undefined : 'chrome' },
  webServer: {
    command:
      "node -e \"require('fs').closeSync(require('fs').openSync(process.env.DATABASE_URL.slice(5),'a'))\" && npx prisma db push --skip-generate && node tests/seed.mjs && npx next " + (process.env.TEST_PRODUCTION ? "start" : "dev") + " -p 3219",
    url: baseURL,
    timeout: 90000,
    env: {
      DATABASE_URL: 'file:' + join(tmpdir(), 'saras-' + randomUUID() + '.sqlite'),
      PROCTOR_SECRET: randomUUID(),
      GEMINI_API_KEY: '',
      GROQ_API_KEY: '',
      ADMIN_PASSWORD: randomUUID(),
    },
  },
});
