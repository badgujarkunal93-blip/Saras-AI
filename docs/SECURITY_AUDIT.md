# Security audit

P1 — app/api/study-spaces/[id]/route.ts previously included all sources, notes and messages for anyone opening a shared space. The owner query now requires the session identity. Other readers receive only a summary with empty collections. The list endpoint also omits other owners’ identifiers and counts. The former guest_student fallback was defensive dead code in the normal learner flow. Missing identities now fail closed.

Two independent Playwright contexts verified the owner sees a conversation, another visitor sees no conversation for a shared notebook and a private ID returns 404. Check real uploads and room collaboration before release. Shared summaries are still global.

P2 — Middleware previously set private caching only on selected responses. It now marks matched private routes and API responses private and non-indexable. next.config.mjs sets framing, MIME, referrer, permissions and HTTPS policies. CSP limits embedding, base URLs and objects only. Verify actual CDN headers, login, camera, video and PDF workflows before expanding restrictions. Full endpoint authorization, upload handling, CSRF and prompt injection reviews remain open.
