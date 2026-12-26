# Maintaining public pages

P2 — Public pages lacked a shared source for canonical and social URLs. lib/site.ts defines the production origin, reviewed paths and metadata helper. Add reviewed static copy to pages to generate an information route, navigation and sitemap entry together. Keep account and database content out of this map. Review interim policy copy before publishing.

app/page.tsx describes the website and web application in JSON-LD. No review, price or course claims are included. Inspect /share, /apple-icon, /manifest.webmanifest and /robots.txt on deployment. VERCEL_ENV=preview suppresses indexing and sitemap entries. Verify custom staging environments separately.

Run npm test -- tests/public.spec.ts locally. Existing GitHub Actions discovers this suite in development and production runs. Compare canonical URLs after URL normalization because Next can omit the root slash.
