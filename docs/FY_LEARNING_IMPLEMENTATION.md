# Saras AI – FY Learning & Performance Platform (Vertex GDNA Edition)
**Implementation Architecture & Technical Specification**
*Target Cohort: First Year (FY) Engineering Students – Vertex GDNA Track (MITAOE)*

---

## 1. Executive Architecture Summary

Saras AI has been expanded with a dedicated, enterprise-grade **First Year (FY) Learning & Performance Module**. The platform bridges discord-inspired community workspace ergonomics, rigorous server-authoritative sequential video learning, transparent client-side computer vision proctoring, and an auditable gamification ledger.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        FY STUDENT WORKSPACE                            │
│  (/dashboard, /fy)                                                     │
│                                                                        │
│  ┌───────────────┐  ┌────────────────────────┐  ┌───────────────────┐  │
│  │ Channel Rail  │  │ Core Learning Area      │  │ Right Context     │  │
│  │ - Rooms       │  │ - Hero Progress Banner  │  │ - Top-3 Podium    │  │
│  │ - Announce    │  │ - 4 KPI Metric Cards    │  │ - Urgent Deadlines│  │
│  │ - Modules     │  │ - Assigned Modules Grid │  │ - Faculty Notices │  │
│  │ - Doubt Desk  │  │ - Transparent Flags Log │  │ - Room Summary    │  │
│  │ - Leaderboard │  │ - Point Audit Feed      │  │                   │  │
│  └───────────────┘  └────────────────────────┘  └───────────────────┘  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ Launches
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                     LOCKED PROCTORED PLAYER                            │
│  (/learn/[moduleId])                                                   │
│                                                                        │
│  ┌──────────────────────────────────┐ ┌─────────────────────────────┐  │
│  │ HTML5 Video Player               │ │ MediaPipe BlazeFace (500ms) │  │
│  │ - PlaybackRate hardlocked to 1.0x│ │ - Pre-check Consent Modal   │  │
│  │ - Keyboard seek shortcuts locked │ │ - NO_FACE (>5s)             │  │
│  │ - Forward scrub prevention       │ │ - MULTIPLE_FACES            │  │
│  │ - 3s Heartbeat to Server API     │ │ - HEAD_MOVEMENT (Yaw > 28°) │  │
│  │ - Checkpoint gates at segments   │ │ - PHONE_DETECTED (>70% conf)│  │
│  └──────────────────┬───────────────┘ └──────────────┬──────────────┘  │
└─────────────────────┼────────────────────────────────┼─────────────────┘
                      │ Heartbeats                     │ Observable Flags
                      ▼                                ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   SERVER-AUTHORITATIVE BACKEND ENGINE                  │
│                                                                        │
│  ┌───────────────────────┐ ┌────────────────────┐ ┌──────────────────┐ │
│  │ Playback Validator    │ │ Integrity Engine   │ │ Scoring Ledger   │ │
│  │ - Δpos ≤ Δt*1.35 + 2s │ │ - Severity & Conf  │ │ - Video (100pts) │ │
│  │ - 85% elapsed check   │ │ - Admin Notify Push│ │ - Quiz (50pts)   │ │
│  │ - Violation resets    │ │ - Review Gates     │ │ - Tasks (75pts)  │ │
│  └───────────────────────┘ └────────────────────┘ └──────────────────┘ │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        DATA PERSISTENCE LAYER                          │
│                                                                        │
│  SQLite / Postgres (Prisma ORM):                                       │
│  • FYBatch          • VideoPlaybackSession    • VideoHeartbeat         │
│  • PointsConfig     • ProctorPolicyConfig     • ProctorFlag            │
│  • LearningTask     • TaskSubmission          • PointTransaction       │
│  • UserProfile      • StudentProgress         • AuditLog               │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Directory Structure & Key Files

| Module / Component | Path | Responsibility |
| :--- | :--- | :--- |
| **Student Dashboard Component** | `components/dashboard/FYStudentDashboard.tsx` | Discord-inspired UI with left sidebar, KPI cards, module grid, transparent flags feed, and right podium preview. |
| **Student Dashboard Route** | `app/dashboard/page.tsx` & `app/fy/page.tsx` | App Router entrypoints delivering the FY workspace. |
| **Locked Proctor Player** | `components/player/LockedProctorPlayer.tsx` | 1.0x rate lockdown, keyboard seek blocker, 3s heartbeat loop, and restart consequence on threshold breach. |
| **MediaPipe Proctor** | `components/proctor/MediaPipeProctor.tsx` | Client-side BlazeFace detection, keypoint yaw calculation, camera consent pre-check modal, and transparent flag reporting. |
| **Server Playback Engine** | `lib/proctor/playbackSession.ts` | Server-authoritative session creation, heartbeat validation math, and transactional completion ledgering. |
| **Heartbeat & Session APIs** | `app/api/proctor/session/`, `heartbeat/`, `complete/` | Endpoints validating wall-clock progression against video position. |
| **FY Leaderboard Engine** | `app/api/leaderboard/fy/route.ts` | Filterable rankings by batch and timeframe; speed tiebreaker calculation. |
| **Leaderboard Page** | `app/leaderboard/page.tsx` | Top-3 podium cards (#1 Gold, #2 Silver, #3 Bronze), timeframe pills, and tiebreaker explainer. |
| **Admin Batch Manager** | `components/admin/AdminBatchManager.tsx` | Create and manage FY Cohorts, academic years, and division allocations. |
| **Admin Task & Policy Manager**| `components/admin/AdminTaskManager.tsx` | Assign hands-on tasks, review deliverables, award points, and tune proctor policy thresholds. |
| **Admin Control Center** | `app/admin/page.tsx` | Central tabbed command console uniting monitoring, people, batches, tasks, content, and audit logs. |

---

## 3. Database Schema Extensions

The Prisma schema (`prisma/schema.prisma`) and PostgreSQL migrations (`supabase/migrations/001_saras_proctor.sql`) contain the following relational models:

1. **`FYBatch`**:
   - `id`: Primary key CUID.
   - `name`: Human-readable cohort name (e.g., `"FY 2026 Batch Alpha"`).
   - `code`: Unique batch identifier (`"FY-2026-A"`).
   - `division`: Cohort division (`"Division 1"`, `"Division 2"`).
   - `academic_year`: Academic session (`"2025-2026"`).
   - `mentor_name`: Assigned faculty mentor lead.

2. **`VideoPlaybackSession`**:
   - `id`: Session CUID.
   - `user_id`: Target student identifier.
   - `module_id`: Assigned module FK.
   - `session_start_time`: Wall-clock session initiation time.
   - `last_heartbeat_time`: Timestamp of the most recent valid ping.
   - `current_position_sec`: Highest verified sequential playback position.
   - `actual_elapsed_sec`: Cumulative wall-clock watch duration calculated strictly by server.
   - `completion_status`: `'in_progress' | 'completed' | 'abandoned' | 'reset'`.
   - `suspicious_events_count`: Count of high-severity violations.
   - `restart_count`: Number of times the session was reset to 0 due to policy breach.

3. **`PointTransaction`**:
   - `id`: Transaction CUID.
   - `user_id`: Student identifier.
   - `user_name`: Snapshot of student name.
   - `amount`: Number of points credited (positive integer).
   - `activity_type`: `'video_completion' | 'quiz_pass' | 'task' | 'clean_session' | 'on_time_bonus'`.
   - `reference_id`: Module or Task identifier.
   - `description`: Plain-English audit explanation.

4. **`PointsConfig` & `ProctorPolicyConfig`**:
   - Dynamic system-wide policy tables allowing mentors to alter point weights (video: 100, quiz: 50, task: 75, module: 150) and violation thresholds without redeploying code.

5. **`LearningTask` & `TaskSubmission`**:
   - Models handling hands-on code assignments, GitHub repository URLs, mentor review workflows, and point awards.

---

## 4. Security & Server Authoritative Principles

1. **Zero Client Trust on Timers:**
   Students cannot emit arbitrary `currentTime` updates to the server. Every progression step is cross-examined against server elapsed time $\Delta t$.
2. **Sequential Gate Lock:**
   A student cannot open Segment 2 without passing the Checkpoint Quiz for Segment 1. Quizzes require $\ge 1$ passing attempt within 30 seconds.
3. **Transparent Proctoring:**
   The camera never claims to detect specific native phone apps (such as Instagram or TikTok). It only monitors verifiable physical signals: absence from frame, secondary faces, significant head yaw away from screen, or phone-like rectangular objects in front of the lens.
4. **Speed-Rank Integrity:**
   Leaderboard speed rankings are solely tiebreakers for students who have achieved identical verified points. Speed is measured from initial start to final verified completion on the server, completely eliminating client-side clock spoofing.
