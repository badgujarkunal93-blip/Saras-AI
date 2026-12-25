# Technical Architecture — Saras AI Proctored Learning Platform

## 1. System Overview
The platform operates as a proctored, interactive learning management system specifically designed for Vertex GDNA. It bridges video-based curriculum with enforced attention, anti-cheat detection, continuous micro-assessments, and hands-on deliverables.

```mermaid
flowchart TD
    subgraph Admin ["Admin / Mentor Control Center"]
        A1[Create Room / Join Code] --> A2[Upload / Link Video]
        A2 --> A3[Gemini / AI Semantic Segmentation]
        A3 --> A4[Review Segments & MCQs]
        A4 --> A5[Publish Module + Daily Assignment]
        A6[Live Proctor Monitor] <--> A7[(Database / Supabase)]
    end

    subgraph Student ["Student Proctored Workspace"]
        S1[Join via VTX-XXXX] --> S2[View Room Modules & Deadlines]
        S2 --> S3[Enter Proctored Player]
        S3 --> S4[MediaPipe Face Detection 500ms]
        S3 --> S5[Seek-Locked Video Player]
        S4 -- Absence >1.5s --> S6[Pause Video & Flag Event]
        S5 -- Segment Boundary Reached --> S7[30-Sec Checkpoint Quiz Modal]
        S7 -- Pass --> S8[Next Segment Unlocked]
        S7 -- Fail / Timeout --> S9[Micro-Rewind to Segment Start]
        S8 --> S10[Assignment Submission Gate]
    end

    subgraph Evaluation ["Completionist Leaderboard & Community"]
        E1[Earliest Completion Timestamp ASC]
        E2[Completed Modules & Assignments DESC]
        E3[Integrity Gate: Flags > 3 -> Under Review]
        E4[Timestamped Doubt Forum & Mentorship]
    end

    A7 --> S2
    S6 --> A7
    S7 --> A7
    S10 --> A7
    A7 --> Evaluation
```

## 2. Component Architecture
1. **App Router Pages (`src/app` & `app/`)**:
   - `/admin`: Control center with subtabs for Room Builder, Video AI Splitting, Daily Assignments, Live Proctoring Monitor, Submissions, and Doubts.
   - `/admin/login`: Secure admin entry point with password/secret verification.
   - `/dashboard`: Student room overview, active assignments, and completion streaks.
   - `/room/join`: Fast 6-character room enrollment.
   - `/room/[code]`: Course syllabus, deadline tickers, and direct module launch.
   - `/room/[code]/leaderboard`: Completionist leaderboard with integrity flags.
   - `/room/[code]/resources`: Curated repositories, documentation, and design assets.
   - `/room/[code]/community`: Timestamped discussion forum (`@mm:ss`).
   - `/learn/[moduleId]`: 70/30 split proctored learning workspace.

2. **Proctoring Engine (`components/proctor/`)**:
   - `MediaPipeProctor.tsx`: Vision pipeline using `@mediapipe/tasks-vision` FaceDetector running at 500ms.
   - `AntiCheatGuard.tsx`: Window blur, visibility change, and clipboard lock.
   - `TimedQuizModal.tsx`: 30-second timed countdown with AI-assistant blackout.

3. **Player Subsystem (`components/player/`)**:
   - `LockedProctorPlayer.tsx`: HTML5 custom video player with seek boundaries, disabled native controls, and rate-change lock (`1.0x`).
