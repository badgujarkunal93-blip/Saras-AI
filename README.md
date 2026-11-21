# Saras AI ✦ (Vertex GDNA Edition)

> **Proctored Learning Platform for Deep Learning & Neural Networks**  
> Built for Vertex GDNA (MITAOE). Transforms raw video lectures into an interactive, proctored education platform featuring AI-powered video auto-splitting, 30-second timed checkpoint quiz gates, client-side MediaPipe face detection, seek/speed lockdown, daily hands-on assignments, and a completionist speed-ranked leaderboard.

---

## ⚡ Core Features

- 🏛️ **Admin & Mentor Control Center (`/admin`)**:
  - **7-Tab Unified Command Center**:
    - **Live Proctor & Flag Audit**: Real-time stream of webcam flags (`NO_FACE`, `TAB_SWITCH`, `SPEED_TAMPER`), review status toggles, and student integrity scores.
    - **People & RBAC Manager**: Searchable roster table, invite modal, role assignment (`admin` | `mentor` | `student`), and account status toggles (`active` | `suspended`).
    - **Rooms & Cohorts**: Auto-generated 6-char codes (`VTX-XXXX`), copy-code button, and member roster management.
    - **Universal Content & File Asset Explorer**: Registry for videos, PDFs, and assignments with drag-and-drop upload, size/mime verification, and public URL copying.
    - **AI Curriculum Splitter**: Powered by the official Google Gen AI SDK (`@google/genai`) with Groq fallback. Automatically splits timelines into ~3-minute logical segments and synthesizes grounded 4-option checkpoint MCQs with an editable preview UI before publishing.
    - **Security & Action Audit Trail**: Database-backed event log of administrative operations (`CREATE_ROOM`, `UPDATE_ROLE`, `RESOLVE_DOUBT`, `UPLOAD_FILE`).

- 💬 **Discord-Inspired Digital Campus & Community (`CampusShell`)**:
  - **Persistent 4-Column Navigation**: Workspace Icon Rail $\rightarrow$ Channel/Room Sidebar $\rightarrow$ Main Viewport $\rightarrow$ Collapsible Contextual Right Inspector.
  - **Realtime Text Channels (`#announcements`, `#general-chat`, `#showcase-and-projects`)**: Rich message composer with file attachment uploads (`/api/upload`), role badges (`[Admin]`, `[Mentor]`, `[Student]`), emoji reactions, and message pinning.
  - **Dedicated Doubt Desk (`/room/[code]/doubts`)**: Timestamped video questions (`@mm:ss`), automated Gemini AI pedagogical explanations, community discussion, and mentor resolution stamps.
  - **Global ⌘K Search & Notifications**: Modal search across rooms, channels, modules, doubts, and resources, with a live notification bell dropdown.

- 🧠 **NotebookLM-Inspired AI Study Spaces (`/room/[code]/study`)**:
  - **Multi-Source Ingestion**: Upload PDFs, documents, notes, or URLs into structured study spaces.
  - **Grounded Semantic Q&A**: Strict grounding on uploaded materials via Gemini 2.5 Flash with clickable inline citations `[1]`, `[2]`.
  - **Citation Verification Modal**: Inspect exact excerpt quotes and section references directly in the chat.
  - **Study Notes Studio**: Capture formulas, derivations, and study guides with quick prompt synthesizers.

- 🎓 **Student Proctored Learning Workspace (`/learn/[moduleId]`)**:
  - **70/30 Split Layout**:
    - **70% Locked Video Player**: Native controls stripped. Seeking forward beyond verified watch progress is intercepted and snapped back (`SEEK_ATTEMPT`). Playback rate is hard-locked to `1.0x` (`SPEED_TAMPER`). Non-interactive segment markers on the timeline.
    - **30% MediaPipe Webcam Proctoring**: Runs `@mediapipe/tasks-vision` `FaceDetector` at 500ms intervals. Pauses playback immediately if no face is detected for >1.5s (`NO_FACE`) and alerts on multiple faces (`MULTIPLE_FACES`).
  - **Anti-Cheat & No-AI Lockdown**: Monitors `visibilitychange`, window `blur`, `copy`, and `paste` events. AI helper drawer is hard-disabled during checkpoint quizzes.
  - **30-Second Checkpoint Quizzes**: Automatic pause at segment boundaries with a 30s countdown MCQ evaluated server-side.
  - **Micro-Rewind Penalty**: Wrong answers or expired timers rewind video to segment `start_sec`, requiring students to re-watch before retrying.
  - **Hands-On Assignment Gate**: Unlocks upon completing all video segments and quizzes. Records server timestamps and calculates late status.

- 🏆 **Completionist Leaderboard (`/leaderboard` & `/room/[code]/leaderboard`)**:
  - Ranked primarily by **completed modules + assignments (`completed_count DESC`)**.
  - **Earliest completion timestamp (`latest_completion_at ASC`)** acts as the primary tiebreaker so fastest completers rank top.
  - **Integrity Gate**: Students exceeding 3 violation flags are marked `"Under Review"` and lose speed-rank priority until reviewed by a mentor.
  - Quiz points serve as secondary tiebreaker.

- 📚 **Resource Library & Doubt Forum (`/resources`, `/community`)**:
  - Filterable library of starter repositories, PyTorch templates, and documentation.
  - Timestamped doubt discussions (e.g. `@03:45`) with mentor resolution toggles.

---

## 🎨 UI/UX Design System — Neo-Brutalism (Yellow & Brown)

- **Canvas Background**: `#FEF9C3` (Warm Lemon Cream)
- **Primary Card Surface**: `#FFFBEB`
- **Highlight / Buttons**: `#FDE047`
- **Amber Accents & Progress**: `#F59E0B`
- **Primary Ink, Borders & Hard Shadows**: `#291509` (`border: 3px solid #291509; box-shadow: 5px 5px 0px #291509;`)
- **Secondary Earth Brown**: `#78350F`
- **Danger Alerts**: `#DC2626`
- **Tactile Button Press Physics**: `:active` translates `3px, 3px` and reduces shadow to `1px 1px 0px #291509`.

---

## 🛠️ Tech Stack & Packages

- **Framework**: Next.js 14 (App Router, TypeScript)
- **Styling**: Tailwind CSS + High-Contrast Neo-Brutalism Design Tokens
- **Icons**: Lucide React
- **Database & Persistence**:
  - Zero-config local development: SQLite with [Prisma ORM](https://www.prisma.io/)
  - Production cloud deployment: PostgreSQL with complete Row-Level Security (RLS) migrations (`supabase/migrations/001_saras_proctor.sql`)
- **Client-Side Computer Vision**: `@mediapipe/tasks-vision` (BlazeFace Short-Range model running at 500ms)
- **AI Intelligence & Quiz Engine**: `@google/genai` (Official Google Gen AI SDK) with Groq Cloud fallback
- **Authentication & Security**: HMAC-signed HTTP-only cookie sessions with server-authoritative role verification

---

## 🚀 Quick Start Guide

### 1. Clone & Switch to Branch `Sukrut`
```bash
git clone https://github.com/badgujarkunal93-blip/Saras-AI.git
cd Saras-AI
git checkout Sukrut
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Key variables:
- `DATABASE_URL="file:./dev.db"`
- `ADMIN_PASSWORD="vertex-admin-gdna"`
- `PROCTOR_SECRET="vertex-gdna-super-secret-hmac-key-2026"`
- `GEMINI_API_KEY="your_gemini_api_key"` (Optional, or use Groq)
- `GROQ_API_KEY="your_groq_api_key"`

### 4. Push Schema & Seed Cohort Data
```bash
npx prisma db push
npx tsx scripts/seed_proctor.ts
```

### 5. Start Development Server
```bash
npm run dev
```
Open [http://localhost:3000/dashboard](http://localhost:3000/dashboard) in your browser.

---

## 🌐 Routes Map

| Route | Role | Description |
|---|---|---|
| `/room/[code]` | Student / Mentor | Discord-inspired digital campus overview & syllabus |
| `/room/[code]/chat` | Student / Mentor | Text channels (`#announcements`, `#general-chat`) |
| `/room/[code]/doubts` | Student / Mentor | Structured Doubt Desk with AI tutoring & mentor resolutions |
| `/room/[code]/study` | Student / Mentor | NotebookLM AI Study Spaces with grounded source citations |
| `/room/[code]/modules` | Student / Mentor | Proctored video modules with progress checkpoints |
| `/room/[code]/assignments` | Student / Mentor | Practical assignment tasks, deadlines, and GitHub URL submissions |
| `/learn/[moduleId]` | Student | 70/30 split proctored video player & MediaPipe webcam |
| `/leaderboard` | Public/Student | Completionist leaderboard with integrity gate |
| `/resources` | Student | Repositories, documentation, and starter assets |
| `/admin/login` | Admin | Secure mentor gateway (`vertex-admin-gdna`) |
| `/admin` | Admin | Unified Control Center (Monitor, People, Rooms, Content, AI, Logs) |

---

## 📜 Technical Documentation
- [Testing & Verification Report](docs/TESTING_REPORT.md)
- [Architecture Audit](docs/ARCHITECTURE_AUDIT.md)
- [Technical Architecture](docs/TECHNICAL_ARCHITECTURE.md)
- [Database Design](docs/DATABASE_DESIGN.md)
- [AI Video Pipeline](docs/AI_VIDEO_PIPELINE.md)
- [Security & Anti-Cheat Specifications](docs/SECURITY.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
