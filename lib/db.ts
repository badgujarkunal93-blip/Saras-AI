import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function resolveDatabaseUrl(): string | undefined {
  const configured = process.env.DATABASE_URL;
  if (configured && !configured.startsWith('file:')) {
    return configured;
  }

  // On Vercel serverless lambdas, /var/task is read-only. Copy the bundled
  // SQLite file into /tmp once per warm instance so queries and writes work.
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    const tmpDb = '/tmp/saras-dev.db';
    if (!fs.existsSync(tmpDb)) {
      const candidates = [
        path.join(process.cwd(), 'prisma/dev.db'),
        path.join(process.cwd(), 'dev.db'),
        '/var/task/prisma/dev.db',
      ];
      for (const src of candidates) {
        try {
          if (fs.existsSync(src)) {
            fs.copyFileSync(src, tmpDb);
            break;
          }
        } catch {
          // Try next path candidate
        }
      }
    }
    if (fs.existsSync(tmpDb)) {
      return `file:${tmpDb}`;
    }
  }

  return configured;
}

const resolvedUrl = resolveDatabaseUrl();

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(resolvedUrl ? { datasources: { db: { url: resolvedUrl } } } : {}),
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db;
