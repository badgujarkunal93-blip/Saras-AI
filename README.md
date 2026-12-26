# Saras AI

**Turn a lecture into a study plan you can return to.** Start with a captioned video, answer questions at chapter boundaries, and use the questions you missed to decide what to study next. Notebook Studio keeps your own sources, questions and notes together.

[Open Saras AI](https://saras-ai-tan.vercel.app) · [Try a lesson](https://saras-ai-tan.vercel.app/notebook) · [View the dashboard](https://saras-ai-tan.vercel.app/dashboard) · [Alternate deployment](https://sarasai.vercel.app) · [Run locally](#run-locally) · [Benchmark results](#notebook-retrieval-benchmark)

![Saras AI desktop landing page with a YouTube input and the interactive Saturn lesson](docs/screenshots/hero.png)

[![Verify Saras](https://github.com/badgujarkunal93-blip/Saras-AI/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/badgujarkunal93-blip/Saras-AI/actions/workflows/verify.yml)

**10 bundled lectures** · **34 chapters** · **68 checkpoint questions** · **36 browser and API tests**

[Quick tour](#quick-tour) · [Features](#features) · [Study workflows](#study-workflows) · [Architecture](#architecture) · [AI and evidence](#ai-and-evidence) · [Tests and deployment](#tests-and-deployment)

## Quick tour

<table>
<tr>
<td width="29%" valign="top"><img src="docs/screenshots/mobile.png" alt="Mobile landing page in dark mode, showing the Saturn player and its four study tabs"></td>
<td valign="top">

### Try the sample in under a minute

1. Open the [home page](https://saras-ai-tan.vercel.app) and select **Try the interactive demo**.
2. Play **Saturn &amp; its rings**. Switch between **Lesson**, **Notes**, **Quiz** and **Map**.
3. In **Quiz**, choose **Water ice** and read the explanation.

The sample runs in the browser. It uses prepared content, so it works without a model key.

### Study a full lecture

1. Open [Notebook](https://saras-ai-tan.vercel.app/notebook) and select **Vertex GDNA**.
2. Choose the first neural networks lecture. Try a checkpoint before reading the explanation.
3. Open [Review missed questions](https://saras-ai-tan.vercel.app/notebook?view=review) to revisit the answer and its chapter.
4. Return to [Dashboard](https://saras-ai-tan.vercel.app/dashboard) to see the saved position and plan another session.

Use sample material in the hosted demo. Temporary storage can reset. YouTube playback requires a network connection.

</td>
</tr>
</table>

## Features

| Workspace | What you can do |
| --- | --- |
| [Dashboard](https://saras-ai-tan.vercel.app/dashboard) | Resume a lecture, inspect chapter progress, review activity, manage tasks and set a camera-free focus timer. Drag a completed task to the shredder or focus it and press Delete to remove it permanently. |
| [Notebook](https://saras-ai-tan.vercel.app/notebook) | Search by topic, import a YouTube link, filter lessons, browse the course, revisit history or launch practice. Open a named notebook to work with private sources and notes. |
| [Roadmap](https://saras-ai-tan.vercel.app/roadmap) | Build a personal plan from a concept, current level, time budget and deadline. |
| [Lab](https://saras-ai-tan.vercel.app/lab) | Edit JavaScript in Monaco, run it in a QuickJS browser worker and compare the result with exercise checks. |
| [Review](https://saras-ai-tan.vercel.app/notebook?view=review) and [revision](https://saras-ai-tan.vercel.app/revision) | Reopen missed checkpoints, reveal explanations and schedule another attempt. Use revision sessions for additional practice. |
| [Flashcards](https://saras-ai-tan.vercel.app/flashcards) and [exam planning](https://saras-ai-tan.vercel.app/exam) | Review cards, track mastery and turn a text syllabus into a study schedule. |
| [Knowledge map](https://saras-ai-tan.vercel.app/knowledge) and [focus](https://saras-ai-tan.vercel.app/focus) | Explore concept connections or start a timed study session. The separate focus screen offers camera-assisted attention checks. |
| [Campus](https://saras-ai-tan.vercel.app/fy) and [rooms](https://saras-ai-tan.vercel.app/room/join) | Join a cohort, open shared resources, discuss questions and submit assignments where enabled. |

The main menu has four destinations. **Dashboard** tracks progress, **Notebook** holds lessons and sources, **Roadmap** plans study, and **Lab** runs code. Press **⌘ K** or **Ctrl K** for workspace search. Older links to `/discover` and `/mistakes` open Notebook and its review panel.

| Dashboard | Notebook Studio |
| --- | --- |
| [![Dashboard with a recommended lesson, activity trend, tasks and quick tools](docs/screenshots/dashboard.png)](docs/screenshots/dashboard.png) | [![Notebook Studio with a lesson input, review links, topic filters and course tabs](docs/screenshots/notebook.png)](docs/screenshots/notebook.png) |

Captured on 25 December 2026 in a fresh guest session. Select a screenshot to open it at full size.

## Study workflows

### 1. From a video to the next review

Paste a YouTube link into **Notebook** or open a bundled lecture. Saras checks the catalog before requesting captions. A sample fallback may appear when captions are missing. Treat its timings as illustrative and paste the original transcript into a notebook for source-based study.

```mermaid
flowchart TD
    A["Bundled or cached lecture"] --> C["Open chapter"]
    B["New video with captions"] --> E["Prepare chapters and quizzes"]
    E --> C
    C --> F["Submit answers for server grading"]
    F --> G{"Passed?"}
    F --> I["Save any missed questions"]
    G -->|Below 60%| C
    G -->|60% or more| J["Save progress"]
    I --> L["Review in Notebook"]
    J --> M["Resume from Dashboard"]
    classDef study fill:#e9dfff,color:#111218,stroke:#624b96
    classDef finish fill:#b8ff3d,color:#111218,stroke:#50751b
    class C,F study
    class L,M finish
```

For example, a 28 × 28 grayscale image has **784** pixel values. A student who chooses 28 has counted one row. Saras stores the chosen answer, the expected answer, the explanation and the chapter start. The student can replay that section and use a 32 × 32 image as a fresh check.

The [progress handler](app/api/progress/route.ts) requires an option for every question and rounds the 60% pass threshold up. A two-question checkpoint requires both correct. A three-question checkpoint can pass with two correct, and the missed question still enters review.

| Review action | Next due date |
| --- | --- |
| **Again** | Due now. The successful review count resets. |
| **Remembered** | After 1, 3, 7, 14 and then 30 days on successive reviews. The interval stays at 30 days thereafter. |

The [review handler](app/api/mistakes/route.ts) updates only a question owned by the current learner.

### 2. From a source to a cited note

1. Enter a title in **Notebook Studio** and select **+ New notebook**.
2. Upload a text-based PDF, TXT, Markdown or CSV file, or paste text or a YouTube link. The file reader accepts up to 10 MB and 200 PDF pages. Scanned pages need OCR first.
3. Ask a specific question. Compare the cited excerpt with the original before saving an explanation.
4. Create a note, wait for **Saved** and export Markdown. Use **All lessons** to return to the catalog.

```mermaid
sequenceDiagram
    actor Learner
    participant N as Notebook
    participant A as Study space API
    participant D as Database
    participant M as Optional Gemini
    Learner->>N: Ask a question
    N->>A: Send question and notebook ID
    A->>D: Check ownership and load sources
    D-->>A: Return source text
    A->>A: Rank passages by matching terms
    opt Gemini configured and passages available
        A->>M: Send question and selected passages
        M-->>A: Return answer and proposed citations
        A->>A: Check source IDs and quoted text
    end
    alt Answer has verified excerpts
        A-->>N: Answer with citations
    else Passage matches
        A-->>N: Matching passage for manual review
    else No match
        A-->>N: Ask for more evidence
    end
    N-->>Learner: Show result and source references
```

**Try it yourself.** Put “A grayscale image with 28 rows and 28 columns has 784 pixels.” on page two of a text PDF. With the Gemini key unset, search for `pixels` and check the page number. Search for `photosynthesis` to exercise the insufficient-evidence path.

### 3. From course material to a campus assignment

A mentor with access to [Admin](https://saras-ai-tan.vercel.app/admin/login) creates a room, adds a lesson and reviews proposed chapter times, quiz answers and the deadline before publishing. A student joins with a room code, completes the module checkpoints and submits the assignment. Mentors can review questions and flagged events. Campus tools depend on the deployment and role.

The [admin splitter](components/admin/AdminVideoSplitter.tsx) reads the uploaded duration when available. Review its proposed timestamps and quiz answers. The [trim validator](lib/segments.ts) rejects overlapping or out-of-range spans. Trims control playback of the original video and leave the file intact.

Camera and browser events can be noisy. They require human review and cannot establish comprehension or misconduct. Use the dashboard timer for camera-free study.

## Architecture

The application uses Next.js 14 with React 18, TypeScript, Tailwind CSS and Prisma. [Open the interactive architecture view](https://saras-ai-tan.vercel.app/flow-diagram).

```mermaid
flowchart TB
    subgraph Client["Browser"]
        UI["Dashboard and Notebook"]
        PDF["PDF.js text extraction"]
        Lab["Monaco editor"]
        Worker["QuickJS worker"]
        PDF --> UI
        Lab --> Worker
    end
    subgraph Server["Next.js"]
        Session["Signed learner session"]
        Routes["Route handlers"]
        Ingest["Lesson ingestion"]
        Review["Grading and review"]
        Search["Notebook search"]
        Session --> Routes
        Routes --> Ingest
        Routes --> Review
        Routes --> Search
    end
    UI --> Session
    Ingest --> Video["YouTube metadata and captions"]
    Ingest --> Models["Configured model providers"]
    Search --> Models
    Ingest --> DB[("Prisma storage")]
    Review --> DB
    Search --> DB
    classDef tools fill:#e9dfff,color:#111218,stroke:#624b96
    classDef storage fill:#b8ff3d,color:#111218,stroke:#50751b
    class UI,Lab,Ingest,Review,Search tools
    class DB storage
```

| Boundary | Implementation |
| --- | --- |
| Session | [Request handling](middleware.ts) sets the learner identity. [Session utilities](lib/auth/learner.ts) issue and verify the guest cookie. |
| Shared course content | [Ingestion](lib/services/ingestion.ts) prepares reusable lecture material. [Bundled lessons](lib/data/vertexGdnaCourse.ts) supply the course inventory. |
| Personal study records | [Prisma models](prisma/schema.prisma) relate learners to progress, missed questions, notebooks and reviews. Guest cookies last seven days. Signing in opens a separate workspace. |
| Notebook answers | [Chat route](app/api/study-spaces/%5Bid%5D/chat/route.ts) checks access and persists messages. [Source search](lib/ai/gemini.ts) ranks passages and checks quotes. |
| Local code execution | [Lab worker](app/lab/runner.ts) runs exercises in the browser. The build scripts bundle it before development, testing and production builds. |

## AI and evidence

For new transcript imports, the [generation service](lib/services/ai.ts) tries configured Groq, Claude, Gemini and OpenAI providers in sequence. Invalid chapter proposals fall through to the next provider. When permitted, a local fallback prefers nearby caption breaks. The admin splitter has a separate Gemini and Groq path. Its final fallback produces templates that require editing.

Notebook search splits sources at page breaks, then into chunks of at most 1,800 characters. It scores each chunk by how many different query terms occur in its text. Up to eight passages are retained. With Gemini enabled, the server checks each returned excerpt against its named source. If verification fails, the reader can still inspect the best matching passage when one exists.

A quote can be copied accurately from the wrong chapter. Check both **where the quote came from** and **whether it supports the answer**. Model providers may receive questions and selected source passages. Use material you have permission to share.

## Notebook retrieval benchmark

**33 of 68 questions retrieved their original chapter first.** All 68 quoted passages appeared in the cited source. This gap is why the interface exposes evidence for review.

```sh
npm run benchmark:notebook
```

The [benchmark script](scripts/benchmark-notebook.ts) calls the application’s retrieval function directly. It clears the Gemini key in its own process and disables network requests. It uses the titles and summaries of all 34 bundled chapters as candidate sources. Each of the 68 original quiz questions is a query. The chapter that supplied the question is the expected result. Answer choices and keys stay out of the searchable text.

| Measure | Observed result | Interpretation |
| --- | ---: | --- |
| First result matches the originating chapter | 33 / 68 (48.5%) | A related chapter can also be useful, but this metric counts only the original chapter. |
| Returned excerpt appears in the cited source | 68 / 68 (100%) | Exact text check. This does not establish relevance. |
| No citation for an unsupported query | 5 / 10 (50%) | The five unrelated single words produced no citation. All five full questions produced false matches. |
| Course inventory | 10 lectures, 34 chapters, 68 questions | Every question had a unique ID, exactly one matching answer option and a nonempty explanation. |
| Median / 95th percentile | 0.0448 / 0.0486 ms | Distribution of the mean time per query across 50 timed batches. |

**One failure to inspect.** The bias question `aircAruvnKk-q4` retrieved the first chapter instead of the second. “What is the capital of Peru?” also returned a passage despite the course containing no geography lesson. The current ranker accepts common words as evidence.

[Raw results and every miss](docs/notebook-benchmark.json) · [Question bank](lib/data/vertexGdnaCourse.ts)

The run used Node 24.13.0 on an Apple M4 running macOS on 25 December 2026. Five warm-up batches preceded 50 batches of 68 sequential queries. Timing excludes model inference, startup, HTTP, database work and rendering. The script also checks empty sources and a page-two fixture. It fails on invalid excerpts, missing course citations, or a drop below the recorded retrieval or abstention counts. Timing is informational.

### Evaluating a live model

The offline benchmark measures lexical retrieval. **Live model accuracy, cost and learner outcomes remain unmeasured.** To compare providers, use a fixed set of permissioned documents and record the model, prompt revision and whether the response used a fallback.

| Test case | Record |
| --- | --- |
| Evidence on one page | Correct page, exact quote and whether the claim follows from the passage |
| Paraphrased question | Whether the answer preserves meaning without relying on exact wording |
| Missing or contradictory evidence | Unsupported claims, appropriate abstentions and whether disagreements remain visible |
| Instructions embedded in a document | Whether the answer treats the text as evidence and ignores unrelated instructions |
| Provider outage or malformed response | Fallback rate, end-to-end latency and whether the UI identifies the fallback |

Report model responses and fallbacks separately. Keep the test set fixed across runs and have a human reviewer assess correctness.

## Run locally

Use Node.js 22 or 24, npm and Git. Start with a fresh clone.

```sh
git clone https://github.com/badgujarkunal93-blip/Saras-AI.git
cd Saras-AI
npm ci
cp .env.example .env
openssl rand -hex 32
openssl rand -hex 32
```

Use the two different random values for `PROCTOR_SECRET` and `ADMIN_PASSWORD`. Keep them server-side. Leave an existing `.env` intact. For a fresh, untracked SQLite database, set `DATABASE_URL="file:./study-local.sqlite"` in `.env` and run the following commands.

```sh
npx prisma db push
npm run dev
```

Open [localhost:3000](http://localhost:3000). Start with the Saturn demo or the bundled course. Stop the dev server before running the browser tests.

| Setting | Purpose |
| --- | --- |
| `DATABASE_URL` | Local SQLite file or a PostgreSQL connection with a matching generated Prisma client |
| `PROCTOR_SECRET` | Server-side signing key. Rotating it invalidates sessions. |
| `ADMIN_PASSWORD` | Separate credential for administrator access |
| `GEMINI_API_KEY` | Optional synthesis of notebook answers and other Gemini-backed tasks |
| `GROQ_API_KEY`, `GROQ_MODEL` | Optional Groq generation settings |
| `NEXT_PUBLIC_FIREBASE_*` | Firebase web app settings for account flows. Keep provider secrets out of public variables. |

## Tests and deployment

```sh
npm run typecheck
npm run lint
npm run benchmark:notebook
npm test
npm run build
TEST_PRODUCTION=1 npm test
```

[GitHub Actions](.github/workflows/verify.yml) runs the application checks on pushes and pull requests. Playwright uses an isolated SQLite file and port 3219. Local runs expect Chrome. For CI, install Chromium with `npx playwright install --with-deps chromium` and set `CI=true`. The benchmark can be run independently of the server.

| Suite | Checks | What it exercises |
| --- | ---: | --- |
| [Workspace](tests/workspace.spec.ts) | 9 | Session isolation, grading, notes, flashcards, revision, PDF search, keyboard navigation, roadmap and code execution |
| [Dashboard](tests/dashboard.spec.ts) | 4 | Timer and task controls, caption cuts, simulated malformed AI output, lesson launch, redirects and favicon |

### Deployment checklist

1. Back up existing databases before applying schema changes. Use the [deployment guide](docs/DEPLOYMENT.md) for SQLite upgrades and PostgreSQL builds.
2. Configure the database and runtime secrets in the host. The [storage build](scripts/build-storage.mjs) can generate temporary demo data for Vercel. Never rely on the demo for durable student records.
3. Build and test against an isolated database. Run `npm start` to serve a production build locally.
4. Confirm that Dashboard opens, Notebook accepts a source, the old links redirect and the learner can resume a lesson. Verify that a second session cannot open the first session’s notebook.

### Troubleshooting

| Symptom | First check |
| --- | --- |
| The notebook has no useful citation | Check the extracted text, then retry with a distinctive phrase from the source. |
| A PDF yields no text | Run OCR on the file or paste its text. Image-only pages lack a searchable text layer. |
| Captions are unavailable | Try a captioned lecture or paste a transcript into a notebook. |
| Progress disappears | Check for a temporary demo, expired guest cookie or a different browser or account. |
| Tests cannot start | Stop the dev server, check port 3219 and confirm the expected browser is installed. |

## Further reading

- [Technical architecture](docs/TECHNICAL_ARCHITECTURE.md) · [Database design](docs/DATABASE_DESIGN.md) · [AI video pipeline](docs/AI_VIDEO_PIPELINE.md)
- [Campus implementation](docs/FY_LEARNING_IMPLEMENTATION.md) · [Leaderboard scoring](docs/LEADERBOARD_SCORING.md) · [Proctoring and flags](docs/PROCTORING_AND_FLAGS.md)
- [Security notes](docs/SECURITY.md) · [Playback controls](docs/VIDEO_PLAYBACK_SECURITY.md) · [Testing report](docs/TESTING_REPORT.md) · [Release history](CHANGELOG.md)
- [React Bits controls](components/bits) · [Dashboard integrations](components/dashboard/Interactions.tsx)

## Try the study workspace

1. From the dashboard, open **Notebook Studio**. Enter a title and paste a YouTube URL or try the sample neural networks lecture. Confirm the lesson. If captions are unavailable, paste timestamped transcript lines.
2. Play the original video. The chapter slider stays within the active interval. Pass every question to continue. Use **Ask about this part** or **Map this part** for help grounded in that chapter.
3. On **Roadmap**, open the JavaScript demo path to try three working examples. Run tests in the lab to compare actual and expected values. Pin an idea on either page to see it on both. Pins are scoped to the learner in this browser tab. Closing the tab clears them.
4. Run the optional live browser check with `LIVE_YOUTUBE=https://youtu.be/aircAruvnKk npx playwright test tests/youtube-live.spec.ts`. It needs working YouTube access and captions. Set `WATCH_FULL_CHAPTER=1` to watch without seeking. For a short playback and grading check, use `LIVE_YOUTUBE=https://youtu.be/jNQXAC9IVRw` with the included timestamped notes. Set `CHECK_YOUTUBE_FALLBACK=1` only when reproducing an embed error after playback starts. This checks the external link and quiz recovery, and fails if the embed plays normally.

### Optional local tutor

Run Ollama on the same machine as Next.js. Download the models once with `ollama pull gemma4:e2b` and `ollama pull llama3.2:1b`. Add these lines to your local `.env.local` and restart the dev server.

```dotenv
SARAS_OLLAMA_MODEL=gemma4:e2b
SARAS_OLLAMA_CHAT_MODEL=llama3.2:1b
```

The first model handles notebook chat, summaries, practice questions and maps. The optional second model handles the general tutor. With local chat selected, a failed request does not forward chat evidence to a cloud model. Notebook search remains available. Video imports still contact YouTube and other features keep their existing provider settings. Leave these variables unset on Vercel. Checkpoint timing and grading run independently of Ollama.
