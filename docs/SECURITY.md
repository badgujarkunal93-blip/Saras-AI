# Security Architecture & Anti-Cheat Specifications

## 1. Threat Model & Mitigations

| Threat Vector | Client Deterrent | Server Authoritative Enforcement |
|---|---|---|
| **Video Scrubbing / Skipping** | HTML5 native controls removed; seeking beyond `maxWatchedSec` snapped back. | Server playback heartbeat checks elapsed wall-clock time against playhead delta; rejects impossible progress jumps. |
| **Playback Speed Acceleration (2x/3x)** | Custom player forces `video.playbackRate = 1.0` on every `ratechange` event. | Heartbeat measures real elapsed seconds between pings; advances `verified_watch_sec` proportionally. |
| **Absence from Screen** | MediaPipe `FaceDetector` evaluates presence every 500ms; >1.5s absence pauses player. | Real-time `NO_FACE` flags sent to server and decrement `focus_integrity_score`. |
| **Multiple Faces / Co-pilot** | Multi-face detection alerts user. | Real-time `MULTIPLE_FACES` flags logged to admin monitor. |
| **Tab Switching / Side Research** | Listeners on `visibilitychange` and window `blur` pause video. | `TAB_SWITCH` flags logged with timestamps; >3 unresolved flags triggers `"Under Review"` status. |
| **Quiz Answer Inspection** | Client never receives `correct_answer` or `correct_index`. | Evaluation happens entirely inside `/api/proctor/quiz` against database records. |
| **AI Extension / Copy-Paste** | Clipboard `copy`, `paste`, `contextmenu` disabled during active quiz modal. | `COPY_PASTE` attempts logged; quiz modal enforces server-authoritative 30s countdown. |
| **Micro-Rewind Enforcement** | Wrong answer or timeout forces playhead rewind to `start_sec`. | Progress endpoint blocks next segment unlock until segment is fully re-watched and passed. |

## 2. Authentication & Authorization Guardrails
- **Admin Isolation**: Admin routes (`/admin/*`) and administrative API endpoints (`/api/admin/*`) require verified admin session credentials.
- **Room Isolation**: Students can only access modules, resources, and community threads of rooms they have joined with a valid 6-character room code (`VTX-XXXX`).
- **Idempotent Progress Updates**: Multiple clicks or network retries do not artificially inflate quiz scores or duplicate completion timestamps.
