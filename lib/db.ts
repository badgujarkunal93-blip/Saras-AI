import { writeFileSync, linkSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { snapshot, previewKey } from './preview.generated';
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function previewUrl() {
  const file = join(
    tmpdir(),
    'saras-' + createHash('sha256').update(previewKey).digest('hex').slice(0, 16) + '.db',
  );
  const tmp = file + '.' + crypto.randomUUID();
  writeFileSync(tmp, Buffer.from(snapshot, 'base64'), { mode: 0o600 });
  try {
    linkSync(tmp, file);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
  } finally {
    unlinkSync(tmp);
  }
  return 'file:' + file;
}
export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(snapshot ? { datasourceUrl: previewUrl() } : {}),
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db;
