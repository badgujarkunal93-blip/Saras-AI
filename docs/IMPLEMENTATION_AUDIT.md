# Saras AI Platform Transformation — Implementation Audit

## 1. Executive Discovery & Active Stack Baseline

An exhaustive audit of the `sukrut` branch was conducted to establish the exact running architecture before expanding the platform into a unified Discord + NotebookLM learning environment.

### 1.1 Active Database Architecture
- **Primary & Authoritative Database**: **Prisma ORM with SQLite** (`file:./dev.db`), managed via `prisma/schema.prisma` and `lib/db.ts`.
- **Cloud Migration Target**: `supabase/migrations/001_saras_proctor.sql` provides the complete PostgreSQL schema with Row-Level Security (RLS) policies for teams deploying on Supabase.
- **Decision**: Avoid introducing a competing database layer. All new models for **Study Spaces (NotebookLM)**, **Discord-style Channel Messaging**, **Doubt Desk**, **Notifications**, and **Audit Logs** are directly modeled in `prisma/schema.prisma`.

### 1.2 Active Authentication & Identity Architecture
- **Dual Client Authentication**:
  1. `lib/auth/firebase.ts`: Optional Firebase Auth client for Google Sign-In and Email/Password.
  2. `lib/auth/localAuth.ts`: Zero-latency local session engine for student accounts with seeded personas (`kunal_badgujar`, `alex_chen`, `maya_patel`, `guest_student`).
- **Server-Authoritative Session Security**:
  - `lib/proctor/session.ts` signs and verifies HMAC-SHA256 session cookies (`saras_admin`, `saras_student`).
  - Roles: `admin`, `mentor`, `student`.
- **Decision**: Keep this single authoritative identity setup. We will extend `UserProfile` and `RoomMember` with role tracking (`admin` | `mentor` | `student`) and room-level permission enforcement across all server APIs.

### 1.3 Active AI & Computer Vision Stack
- **AI Intelligence**: Official Google Gen AI SDK (`@google/genai`) for Gemini 2.5 Flash with high-speed fallback to Groq (`GROQ_API_KEY`).
- **Computer Vision**: Client-side `@mediapipe/tasks-vision` `FaceDetector` running at 500ms intervals.
- **Decision**: Reuse `@google/genai` for the NotebookLM-inspired Study Spaces RAG pipeline (extracting document chunks, generating grounded answers with source citations and page/time references).

---

## 2. Platform Architecture Transformation Plan

We transform Saras AI from standalone pages into a cohesive **Digital Campus Workspace** inspired by Discord, Slack, and NotebookLM:

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ TOP BAR: Breadcrumbs · Global Search (⌘K) · Quick Actions · Notifications · Profile   │
├─────────┬───────────────────────────┬──────────────────────────────────┬───────────────┤
│ RAIL    │ CHANNEL SIDEBAR           │ MAIN WORKSPACE VIEWPORT          │ CONTEXT PANEL │
│         │                           │                                  │ (Collapsible) │
│ • Saras │ • Room Selector           │ • Discord-like Channel Chat      │ • Members     │
│ • Home  │ • 📢 #announcements       │ • Structured Doubt Desk Q&A      │ • Pinned Docs │
│ • Rooms │ • 💬 #general-chat        │ • NotebookLM Study Space (RAG)   │ • Deadlines   │
│ • Spaces│ • ❓ #doubt-desk          │ • 70/30 Proctored Video Player   │ • Proctor HUD │
│ • Admin │ • 📓 Study Spaces         │ • Daily Practical Assignments    │               │
│ • Notify│ • 🎬 Learning Modules     │ • Completionist Leaderboard      │               │
│ • User  │ • 📁 Resource Library     │ • Central Admin Control Center   │               │
│         │ • ⚙️ Room Settings        │                                  │               │
└─────────┴───────────────────────────┴──────────────────────────────────┴───────────────┘
```

---

## 3. Milestones & Execution Checklist

- [x] **Phase 0**: Repository audit & documentation (`docs/IMPLEMENTATION_AUDIT.md`)
- [ ] **Phase 1**: Database extension (`Channel`, `ChannelMessage`, `DoubtThread`, `DoubtReply`, `StudySpace`, `StudySource`, `StudyMessage`, `FileAsset`, `Notification`, `AuditLog`)
- [ ] **Phase 2**: Discord-inspired unified UI workspace shell (persistent navigation rail, channel sidebar, top bar, search, notifications)
- [ ] **Phase 3**: Role-Based Access Control (RBAC) service (`lib/auth/rbac.ts`) for admin, mentor, and student roles
- [ ] **Phase 4**: Central Admin & Content Manager (`/admin` unified dashboard for people, rooms, content, assignments, AI, proctoring, audit logs)
- [ ] **Phase 5**: Universal File Upload system (`/api/upload`) with drag-and-drop & type validation
- [ ] **Phase 6**: Discord-inspired real-time room channels & chat (`/api/channels`, `/api/messages`)
- [ ] **Phase 7**: Structured Doubt Desk (`/api/doubts`) with timestamp attachments and mentor resolution
- [ ] **Phase 8**: NotebookLM-inspired Study Spaces with source citations and RAG Q&A
- [ ] **Phase 9**: Camera & Proctoring HUD integration
- [ ] **Phase 10**: Global Search & Notifications dropdown
- [ ] **Phase 11**: Automated verification (`typecheck`, `build`, runtime testing)
