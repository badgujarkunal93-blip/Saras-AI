# Technical Architecture Audit — Saras AI & Vertex GDNA Proctoring Platform

## Executive Summary
This document provides a comprehensive audit of the **Saras AI** codebase and establishes the unified engineering blueprint to transform it into the **Vertex GDNA Proctored Learning Platform** (Vertex GDNA Edition, MITAOE).

---

## 1. Existing Codebase Audit

### 1.1 Core Framework & Runtime
- **Framework**: Next.js 14.2.10 (App Router architecture with TypeScript).
- **Runtime**: Node.js v24+, React 18.3.1.
- **Styling**: Tailwind CSS 3.4.11 with custom neo-brutalist shadow tokens (`neo`, `neo-md`, `neo-lg`).
- **Icons**: `lucide-react` 0.439.0.

### 1.2 Authentication & Identity System
- **Current State**: Dual-mode auth engine:
  1. **Firebase Auth Client** (`lib/auth/firebase.ts`): Configured for Google Auth & Email/Password.
  2. **Local Session Engine** (`lib/auth/localAuth.ts`): Client-side localStorage session for instant demonstration with seeded demo personas (`kunal_badgujar`, `alex_chen`, `maya_patel`, `guest_student`).
- **Audit Finding**: To provide zero-friction local execution while supporting production deployment, the platform must accept both session types and support server-validated session cookies with cryptographic HMAC verification (`saras_admin`, `saras_student`). Role-based authorization (`admin`, `mentor`, `student`) must be strictly enforced on server endpoints and protected routes (`/admin/*`).

### 1.3 Database & Persistence Layer
- **Current State**: Prisma ORM 5.19.1 configured with SQLite (`file:./dev.db`).
- **Existing Models**: `Video`, `Segment`, `QuizQuestion`, `Flashcard`, `UserVideoProgress`, `Task`, `AttentionEvent`, `ChatMessage`, `ProjectIdea`, `UserProject`, `SmartNote`, `Concept`, `ConceptRelationship`, `ConceptSegment`, `ConceptFlashcard`, `ConceptQuizQuestion`, `UserConceptMastery`, `RevisionSession`, `Exam`, `UserProfile`.
- **Audit Decision**: 
  1. **Prisma Persistence (Local Zero-Config & Production Postgres)**: Extend `prisma/schema.prisma` with the unified Vertex GDNA models (`Room`, `RoomMember`, `CourseModule`, `VideoSegment`, `SegmentQuiz`, `StudentProgress`, `PlaybackSession`, `QuizAttempt`, `ProctorFlag`, `Resource`, `CommunityPost`, `AssignmentSubmission`). This ensures `npx prisma db push` works seamlessly without requiring external credentials.
  2. **Supabase Schema & RLS Migrations**: Provide `supabase/migrations/001_saras_proctor.sql` with complete PostgreSQL DDL, foreign keys, cascade deletes, composite indexes, and strict Row-Level Security (RLS) policies for teams deploying to Supabase cloud.

### 1.4 AI / LLM Engine
- **Current State**: Groq API integration in `lib/services/ai.ts` using `openai/gpt-oss-120b` or `llama-3.3-70b-versatile`.
- **Target Integration**: Support the official **Google Gen AI SDK** (`@google/genai`) for Gemini 1.5 / 2.5 Flash, with seamless fallback to Groq if `GEMINI_API_KEY` or `GROQ_API_KEY` is provided. This powers transcript-grounded semantic video splitting (~3 min segments) and grounded 4-option MCQ quiz generation with citation evidence.

### 1.5 Computer Vision & Proctoring Engine
- **Current State**: Baseline canvas pixel-variance detection in `components/player/StrictModeDetector.tsx`.
- **Target Integration**: Integrated `@mediapipe/tasks-vision` `FaceDetector` task running client-side at 500ms intervals. Emits server-persisted flags (`NO_FACE`, `MULTIPLE_FACES`, `LOOKING_AWAY`, `TAB_SWITCH`, `SEEK_ATTEMPT`, `SPEED_TAMPER`, `COPY_PASTE`).

---

## 2. Standardized Directory Structure

The repository is standardized to a production-grade structure:

```text
Saras-AI/
├── app/
│   ├── (auth)/
│   │   ├── login/
│   │   └── signup/
│   ├── admin/                         # Admin Control Center (Mentor panel)
│   │   ├── page.tsx                   # Rooms, Course Builder, Proctor Monitor, Doubts, Submissions
│   │   └── login/                     # Secure admin gateway
│   ├── dashboard/                     # Student enrolled rooms & module deadlines
│   ├── room/
│   │   ├── join/                      # Join room by 6-char code (VTX-XXXX)
│   │   └── [code]/
│   │       ├── page.tsx               # Room module curriculum & deadline countdown
│   │       ├── leaderboard/           # Completionist Leaderboard & Integrity Gating
│   │       ├── resources/             # Course & Club Asset Library
│   │       └── community/             # Timestamped Doubt Forum
│   ├── learn/
│   │   └── [moduleId]/                # 70/30 Split Proctored Player & MediaPipe Webcam
│   └── api/
│       ├── admin/                     # Admin management & monitoring APIs
│       ├── rooms/                     # Room creation, query, and join endpoints
│       ├── modules/                   # Module CRUD & progress tracking
│       ├── ai/process-video/          # Gemini/Groq video splitter & MCQ generator
│       ├── proctor/
│       │   ├── heartbeat/             # Server-authoritative playback verification
│       │   ├── flags/                 # Realtime violation log ingestion
│       │   └── quiz/                  # Server-timed checkpoint quiz grading
│       ├── submissions/               # Daily assignment submission & late calculation
│       ├── leaderboard/               # Completionist ranking query
│       ├── resources/                 # Resource catalog API
│       └── community/                 # Discussion posts and replies
├── components/
│   ├── ui/                            # Reusable Neo-Brutalist primitives (Buttons, Cards, Badges, Modals)
│   ├── proctor/                       # MediaPipe FaceDetector webcam & Anti-Cheat listeners
│   ├── player/                        # Locked HTML5 Video Player (Seek lock, Speed lock, Face gate)
│   ├── admin/                         # Room builder, Video injector, Live proctoring console
│   └── course/                        # Module curriculum cards & countdown tickers
├── lib/
│   ├── ai/
│   │   └── gemini.ts                  # @google/genai SDK + Groq fallback video processing
│   ├── proctor/
│   │   ├── session.ts                 # Cryptographic session signing & verification
│   │   └── rules.ts                   # Integrity score formulas & flag types
│   ├── supabase/                      # SSR, browser client & types
│   └── db.ts                          # Prisma database client
├── prisma/
│   └── schema.prisma                  # Unified SQLite/Postgres ORM schema
├── supabase/
│   └── migrations/
│       └── 001_saras_proctor.sql      # Production PostgreSQL schema with Row-Level Security
└── docs/                              # Technical specifications & runbooks
```

---

## 3. High-Contrast Neo-Brutalism Color System

The design tokens are unified around Vertex GDNA's high-contrast **Yellow & Brown** Neo-Brutalism:

| Token Name | Hex Code | Semantic Role |
|---|---|---|
| `canvas-bg` | `#FEF9C3` | Warm Lemon Cream Canvas Background |
| `surface-card` | `#FFFBEB` | Primary Card & Component Surface |
| `highlight-yellow` | `#FDE047` | Primary Action Buttons, Badges, Top-3 Leaderboard |
| `amber-accent` | `#F59E0B` | Progress Bar, Countdowns, Active Segments |
| `primary-ink` | `#291509` | Heavy Borders (`3px solid`), Typography, Hard Shadows |
| `earth-brown` | `#78350F` | Tags, Subheadings, Timestamp Badges |
| `proctor-danger` | `#DC2626` | Proctor Flags, No-Face Alerts, Overdue Warnings |
| `proctor-success`| `#16A34A` | Passed Checkpoints, On-Time Submissions |

---

## 4. Key Security & Anti-Cheat Design Decisions

1. **Server-Authoritative Progress**:
   - The browser never self-reports completion percentages.
   - Every 5–10 seconds, the player sends a signed heartbeat containing `(moduleId, currentSegmentId, currentTimestamp, playbackState)`.
   - The server validates elapsed wall-clock time vs playhead movement. Impossible jumps snap `currentTime` back to `maxWatchedSec`.
2. **Hidden Correct Answers**:
   - Quiz options are sent without the correct answer key.
   - Answers are submitted to `/api/proctor/quiz` and graded server-side against the database.
   - The 30-second timer is enforced server-side using the session start timestamp.
3. **Micro-Rewind Penalty**:
   - If a student answers incorrectly or allows the 30-second timer to expire, the video snaps back to that segment's `start_seconds` and the checkpoint locks until the segment is re-watched.
4. **Integrity-Gated Completionist Leaderboard**:
   - Ranked first by total completed modules + assignments (`completed_count DESC`).
   - Tie-breaker: earliest recorded server completion timestamp (`latest_completion_at ASC`).
   - If unresolved flags exceed `3`, status shifts to `"Under Review"`, forfeiting speed-rank priority until mentor review.
