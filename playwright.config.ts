import { defineConfig } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const baseURL = 'http://localhost:3219';
// Workers and the isolated server must share a disposable admin credential.
process.env.SARAS_TEST_ADMIN ??= randomUUID();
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
      // next start consumes the production build. Only dev tests compile their own routes.
      SARAS_PLAYWRIGHT_DEV: process.env.TEST_PRODUCTION ? '0' : '1',
      DATABASE_URL: 'file:' + join(tmpdir(), 'saras-' + randomUUID() + '.sqlite'),
      PROCTOR_SECRET: randomUUID(),
      SARAS_OLLAMA_MODEL: '',
      SARAS_OLLAMA_CHAT_MODEL: '',
      GEMINI_API_KEY: '',
      GROQ_API_KEY: '',
      ADMIN_PASSWORD: process.env.SARAS_TEST_ADMIN,
      GROK_CHAT_URL: '', GROK_API_KEY: '',
    },
  },
});
