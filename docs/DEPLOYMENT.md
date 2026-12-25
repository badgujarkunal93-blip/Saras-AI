# Saras AI deployment

Use Node 22 or 24 and npm. Copy .env.example to .env for a fresh installation. Leave existing local credentials intact. Generate separate random values for PROCTOR_SECRET and ADMIN_PASSWORD with `openssl rand -hex 32`. Keep them server-side. Changing the signing secret invalidates all active sessions. Replace any credentials from older sample files before deployment.

## Local SQLite

Run `npm ci` and configure DATABASE_URL as `file:./dev.db`. For a new database, create the empty file if needed and run `npx prisma db push`. For an existing database from the preceding release, back it up and apply the additive tables with `npx prisma db execute --schema prisma/schema.prisma --file prisma/upgrade.sql`. This SQL targets SQLite. Start with `npm run dev`. Use a separate disposable database for campus seed scripts.

## PostgreSQL

1. Provide a PostgreSQL DATABASE_URL through your host's secret store. Keep localhost SQLite files and test credentials out of deployment artifacts.
2. Run `npm ci` then `npm run schema:postgres`. This derives prisma/postgres.prisma from the main schema with the PostgreSQL provider.
3. Validate with `npx prisma validate --schema prisma/postgres.prisma`. For an empty staging database, run `npx prisma db push --schema prisma/postgres.prisma`. For an existing deployment, review a schema diff and apply a versioned migration with a backup and rollback plan. Changing the provider does not transfer local data or configure row-level security.
4. Run `npm run build:postgres` then `npm start` behind HTTPS. Keep the generated client with the build. Use connection pooling and enforce upload limits and distributed request limits at the gateway. The application limiter is per instance.
5. Verify authentication, notebook access, quiz scoring, review persistence, and campus roles on staging before allowing student traffic. This path has been schema-validated only. The separate Supabase SQL scripts are not a complete Prisma migration.

## Providers and privacy

Configure the NEXT_PUBLIC_FIREBASE_* settings from the intended Firebase web app. The login endpoint verifies ID tokens using Google's public keys, the configured project ID and secure token issuer. Firebase web settings are public. Keep provider secrets, database credentials and signing keys out of NEXT_PUBLIC_* variables. Guest workspaces use a seven-day signed browser cookie. Losing the cookie, signing out or switching demo accounts can make guest work inaccessible. Signing in opens a separate workspace. Existing default_user data has no reliable owner and is not reassigned.

GEMINI_API_KEY enables notebook synthesis. GROQ_API_KEY and GROQ_MODEL configure the existing video pipeline. Notebook chat can send the question and selected source passages to Gemini. PDFs are parsed in the browser and extracted text is stored in the database. Files that require OCR must be transcribed first. Historical public uploads are unaffected. Review any prior uploads separately.

## Verification

Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` sequentially. Stop any local Next development server for this checkout first. Tests use a temporary SQLite database, a dedicated Next server on port 3219 and local Chrome. In CI, install Chromium with `npx playwright install --with-deps chromium` and set CI=true. Rebuild with the PostgreSQL script for a PostgreSQL release.

After the build, run `TEST_PRODUCTION=1 npm test` to exercise the optimized server against a fresh test database. The npm lifecycle scripts bundle the isolated QuickJS worker separately with esbuild. Include public/saras-lab.js in the deployed public directory. When changing runner.ts during development, rerun `npm run bundle:lab`.
