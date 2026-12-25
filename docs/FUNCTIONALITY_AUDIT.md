# SarasAI — Comprehensive Functionality & Pipeline Audit

Generated on branch `fix/functionality-notebook-engine` from direct codebase inspection and baseline Playwright crawl (`22/22` routes checked).

---

## Baseline Crawl Summary
- **All 22 sampled routes returned HTTP `200` locally** with zero console errors, zero `href="#"` placeholders, and zero horizontal overflow at `1440x900`.
- Baseline screenshots saved to workspace scratch directory (`home.png`, `dashboard.png`, `notebook.png`, `roadmap.png`, `lab.png`) before functional edits to verify zero unintended UI regression.

---

## Priority Matrix of Identified Root Causes

### P0 — Critical Navigation, Auth, Security & Broken Redirects

| ID | Issue | Severity | Affected Files | Root Cause | Planned Fix | Status |
|---|---|---|---|---|---|---|
| AUD-01 | Missing centralised typed route registry & open-redirect guard | P0 | `app/admin/login/page.tsx`, `app/login/page.tsx`, `app/signup/page.tsx`, `middleware.ts` | `login`/`signup` drop query params via client `useEffect`; `admin/login` ignores `?redirect=`; no `safeCallbackUrl` sanitizer | Add `lib/routes.ts` with `safeCallbackUrl`; convert `/login` & `/signup` to server redirects preserving query; redirect admin login to safe `?redirect=` | IN PROGRESS |
| AUD-02 | Dead `/#explore-section` link & ignored query params (`?tab=`, `?flag=`, `?t=`, `?thread=`) | P0 | `app/exam/page.tsx:656`, `app/admin/page.tsx:36`, `components/knowledge/ConceptDetailDrawer.tsx:189`, `app/learn/[moduleId]/page.tsx`, `DoubtDeskView.tsx` | Links target non-existent `#explore-section` or pass `?t=` / `?tab=` / `?flag=` / `?thread=` without state hydration | Replace `/#explore-section` with `/notebook`; hydrate `?tab=`/`?flag=` in `/admin`, `?t=` in player views, `?thread=` in doubts | IN PROGRESS |
| AUD-03 | Broken sign-out & split client/server auth identity | P0 | `app/profile/page.tsx:151`, `components/profile/ProfileDropdown.tsx:86`, `lib/auth/AuthContext.tsx`, `lib/auth/firebase.ts`, `app/api/session/route.ts` | `profile/page.tsx` Sign Out only runs `router.push('/')`; `ProfileDropdown` doesn't `await logout()`; `firebase.ts` hardcodes fallback project while `/api/session` returns 503 if unset | Wire real `await logout()` + `DELETE /api/session`; align Firebase config check & server session sync cleanly | IN PROGRESS |
| AUD-04 | Path traversal, XSS (`.svg`), & unvalidated uploads | P0 | `app/api/upload/route.ts`, `app/api/admin/upload/route.ts` | Unsanitized `folder` in `path.join`; broken `mime && ext` check allows `.svg`/`.html`; no auth on `GET`/`POST`; writes to ephemeral `public/uploads` on serverless | Enforce auth, canonical path containment + folder enum, strict MIME+extension allowlist (remove `.svg`), serverless `/tmp` safe fallback | IN PROGRESS |
| AUD-05 | Unauthenticated admin/AI/notes/search/room APIs & IDOR | P0 | `app/api/ai/process-video/route.ts`, `app/api/notes/route.ts`, `app/api/revision/end-session/route.ts`, `app/api/rooms/**`, `app/api/doubts/**`, `app/api/community/route.ts`, `app/api/resources/route.ts`, `app/api/search/route.ts`, `app/api/channels/[id]/messages/route.ts` | Missing `getAdminSession` / `learner` / `canAccessRoom` checks; `POST`/`PATCH` trust spoofed `userId`/`userName`; raw external URLs risk `javascript:` XSS; `leaderboard/fy` exposes student emails | Enforce RBAC/ownership/room checks across endpoints, validate URLs (`http:`/`https:`), mask public emails, fix HTTP statuses (`404` vs `400`) | IN PROGRESS |
| AUD-06 | `middleware.ts` mentor block & Edge rate-limiter cap | P0 | `middleware.ts`, `lib/auth/rbac.ts` | Edge middleware blocks `'mentor'` cookies on `/admin`; in-memory `windows` Map locks everyone out at 5000 keys | Clean stale entries & evict LRU without global denial; align admin/mentor access rules | IN PROGRESS |
| AUD-07 | Shared notebook write 404s (`is_shared: true`) & HTTP 200 masking errors | P0 | `app/api/study-spaces/[id]/{sources,chat,notes}/route.ts`, `components/notebook/EmbeddedNotebookStudio.tsx`, `app/api/exams/[id]/route.ts` | `GET` permits `is_shared: true` while `POST`/`PUT`/`DELETE` require strict `user_id: owner`; reversed chat ordering in `EmbeddedNotebookStudio` | Scope shared notebooks properly (owner OR explicit `is_shared` collaborator permissions), fix chat turn ordering & `StudySpace` CRUD | OPEN |

### P1 — Notebook Engine, Ingestion, Sources, RAG, Flashcards, Quizzes, Roadmaps

| ID | Issue | Severity | Affected Files | Root Cause | Planned Fix | Status |
|---|---|---|---|---|---|---|
| AUD-08 | Schema missing notebook categories, chunks/embeddings, versions, artifacts, jobs, analytics | P1 | `prisma/schema.prisma`, `prisma/postgres.prisma`, `scripts/postgres.mjs` | `StudySpace` only holds title/desc; chunking happens ephemerally in RAM; no note versions, artifacts, ingestion jobs, or persisted focus/activity logs | Add additive Prisma models (`StudyChunk`, `StudyNoteVersion`, `StudyArtifact`, `NotebookJob`, `CodingSubmission`, `FocusSession`) + metadata columns on `StudySpace`/`StudySource` | OPEN |
| AUD-09 | Incomplete Notebook creation, lifecycle & rich Markdown/LaTeX/versioning editor | P1 | `components/notebook/EmbeddedNotebookStudio.tsx`, `components/study/NotebookLMWorkspace.tsx`, `app/api/study-spaces/**` | Creation only collects title; missing rename/duplicate/archive/pin/category config; `NotebookLMWorkspace` upload fails on PDF/URL; no note versioning or KaTeX preview | Build unified Notebook Engine CRUD (`PATCH` rename/archive/pin/category/duplicate), full multi-source ingestion (PDF, DOCX, PPTX, TXT/MD/CSV, URL w/ SSRF block, YouTube, GitHub repo, pasted code), debounced autosave with version history | OPEN |
| AUD-10 | Deprecated AI model strings & ungrounded fallback templates | P1 | `lib/services/ai.ts`, `lib/ai/gemini.ts` | Hardcodes `gemini-1.5-flash` and `claude-3-5-sonnet-20240620`; `generateTranscriptGroundedFlashcards` ignores transcript; `queryStudySourcesWithAI` drops history & rejects valid partial citations | Create unified `lib/ai/provider.ts` with current Gemini 2.5 / Groq / OpenAI / Anthropic model config, chunk retrieval (`StudyChunk` TF-IDF/cosine + overlap), verified multi-chunk citations | OPEN |
| AUD-11 | `ConceptQuizQuestion` & `ConceptFlashcard` unpopulated; Vertex GDNA missing decks | P1 | `lib/services/ingestion.ts`, `app/api/progress/route.ts`, `app/api/revision/submit-item/route.ts`, `app/api/mistakes/route.ts`, `lib/services/deck.ts` | `ingestion.ts` skips junction inserts; `/api/progress` doesn't update `UserConceptMastery`; `/api/revision` doesn't write `Mistake` or filter `priorityScore === 0` | Wire concept-question/flashcard linking, mastery updates on checkpoint & revision answers, mistake logging, and clean deck regeneration | OPEN |
| AUD-12 | Exam planner Day-1 hardcode, replan collision & Knowledge Map self-trapping filter | P1 | `app/exam/page.tsx`, `lib/services/examPlanner.ts`, `app/api/exams/route.ts`, `app/knowledge/page.tsx`, `app/api/knowledge/route.ts` | `plan_days[0]` hardcoded as Today; replan collides `day_number` unique index; readiness skips custom topics; `/api/knowledge` returns filtered categories only | Fix date-matched active day & non-colliding replanning, custom-topic readiness, multi-exam switcher/delete UI, and full domain category list | OPEN |

### P2 — PRISM Coding Workspace, AI Tutor Modes, Diagrams, PPTX & Exports

| ID | Issue | Severity | Affected Files | Root Cause | Planned Fix | Status |
|---|---|---|---|---|---|---|
| AUD-13 | Coding Lab is static local stub (`3` shared exercises, zero persistence) | P2 | `app/lab/page.tsx`, `app/lab/runner.ts` | Hardcoded array shares one code buffer and saves nothing to DB | Add multi-language notebook coding workspace (code analysis, complexity, debugging, test generator, GitHub repo importer, isolated QuickJS runner w/ stdout + per-test isolation & DB `CodingSubmission`) | OPEN |
| AUD-14 | Missing AI Content Studio, PPTX/DOCX/PDF/JSON exports, Mermaid/Flow diagrams | P2 | Notebook workspace & export routes | No structured generator for study guides/cheat sheets/viva/slides/mind-maps inside notebooks | Add Notebook AI Studio (`StudyArtifact`) with PptxGenJS `.pptx` generation, `.pdf`/`.md`/`.txt`/`.json`/`.csv` exports, and validated Mermaid interactive diagrams | OPEN |
| AUD-15 | `ChatAssistant.tsx` SSR window access & stale/racing history state | P2 | `components/chat/ChatAssistant.tsx`, `app/api/chat/route.ts` | Reads `window.location` during render; fetches oldest 10 messages (`asc`); `notes` query misses non-overview segment notes | Fix Next navigation hooks, `desc` recent messages slice, adaptive tutor modes grounded in learner profile/mistakes | OPEN |

### P3 — Durable Jobs, Telemetry & Production Sync

| ID | Issue | Severity | Affected Files | Root Cause | Planned Fix | Status |
|---|---|---|---|---|---|---|
| AUD-16 | In-memory queues / dataset writes on serverless & real analytics aggregation | P3 | `app/api/video-parser/route.ts`, `app/focus/page.tsx`, `app/dashboard/page.tsx` | `saveToDataset` writes JSONL on serverless; Focus sessions stay in `localStorage` only; analytics miss cross-feature events | Guard read-only FS dataset writes, persist `FocusSession` + `AnalyticsEvent` in Prisma, wire live telemetry to `/dashboard` | OPEN |
