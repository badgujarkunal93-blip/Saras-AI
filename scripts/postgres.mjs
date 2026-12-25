import { readFileSync, writeFileSync } from 'node:fs';
const schema = readFileSync('prisma/schema.prisma', 'utf8');
writeFileSync(
  'prisma/postgres.prisma',
  schema.replace(/provider\s*=\s*"sqlite"/, 'provider = "postgresql"'),
);
