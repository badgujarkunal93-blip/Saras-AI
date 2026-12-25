import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const url = process.env.DATABASE_URL;
const hosted = process.env.SARAS_HOSTED === '1' || process.env.VERCEL === '1';
// Never connect an unsigned guest workspace to a persistent database.
const demo = process.env.SARAS_DEMO === '1' ||
  (hosted && (!url || url.startsWith('file:') || !process.env.PROCTOR_SECRET));
if (demo) console.info('Building an isolated demo with temporary guest sessions');
const postgres = !demo && /^postgres(ql)?:/.test(url || '');
const run = (args, env = process.env) => execFileSync('prisma', args, { env, stdio: 'inherit' });
if (postgres) await import('./postgres.mjs');
run(['generate', ...(postgres ? ['--schema', 'prisma/postgres.prisma'] : [])]);
if (demo) {
  // Generate an isolated, disposable snapshot. Never read a developer database.
  const file = resolve('prisma/preview-' + randomBytes(8).toString('hex') + '.db');
  writeFileSync(file, '', { flag: 'wx' });

  const env = { ...process.env, DATABASE_URL: 'file:' + file };
  run(['db', 'push', '--skip-generate'], env);
  execFileSync('tsx', ['scripts/preview.ts'], { env, stdio: 'inherit' });
  writeFileSync(
    'lib/preview.generated.ts',
    `import 'server-only';\nexport const previewKey:string='${randomBytes(32).toString('hex')}';\nexport const snapshot:string='${readFileSync(file).toString('base64')}';\n`,
  );
  rmSync(file);
} else {
  await import('./init-preview.mjs');
}
