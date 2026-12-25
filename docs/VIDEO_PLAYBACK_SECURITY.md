# Saras AI – Video Playback Security & Server-Authoritative Architecture
**Technical Specification & Enforcement Mechanics**

---

## 1. Threat Model & Security Objectives

In self-paced online education, students frequently attempt to bypass learning requirements through client-side manipulation:
1. **Speed Hacking:** Accelerating playback to 2x, 5x, or 16x via browser DevTools or extensions (`video.playbackRate = 16`).
2. **Forward Scrubbing / Seeking:** Dragging the progress slider or triggering seek hotkeys to jump straight to the end of the video.
3. **Heartbeat Spoofing:** Submitting counterfeit API requests claiming completion of 10 minutes of video in 2 seconds.
4. **Clock Manipulation:** Altering local computer time or freezing browser intervals.

Saras AI enforces a zero-trust model where **the client renders the video, but the server arbitrates progress, validation, and completion.**

---

## 2. Client-Side Video Lockdown (`LockedProctorPlayer.tsx`)

### A. Playback Rate Hardlock (1.0x)
- Any attempt by browser extensions, developer tools, or DOM modifications to alter `video.playbackRate` triggers an instantaneous revert:
```typescript
const handleRateChange = () => {
  if (videoRef.current && videoRef.current.playbackRate !== 1.0) {
    videoRef.current.playbackRate = 1.0;
    // Log security warning
  }
};
```
- In addition, an active property descriptor guard monitors programmatic overrides of `playbackRate`.

### B. Hotkey Seek Interception
All standard media seeking keystrokes are intercepted and canceled during playback:
- **Left / Right Arrows:** Blocked (`e.preventDefault()`).
- **J / L Keys:** YouTube-style 10-second skip hotkeys blocked.
- **Number Keys (0-9):** Percentage jump hotkeys blocked.
- **Home / End Keys:** Jump to start / end blocked.

### C. Sequential Scrub Lockdown
- The player tracks `maxWatchedSec`.
- If a student attempts to scrub forward past their verified playback position, the `seeking` and `timeupdate` event handlers immediately clamp `currentTime` back to `maxWatchedSec`.
- Rewinding backwards to review previously explained concepts is permitted; however, seeking forward into unverified territory is strictly prohibited.

---

## 3. Server-Authoritative Heartbeat Protocol

Every 3 to 5 seconds during active playback, the client emits a heartbeat packet to `/api/proctor/heartbeat`:

```json
{
  "sessionId": "clv9a81bc000108l0h9z3abcd",
  "clientPositionSec": 142,
  "segmentIndex": 0,
  "isPlaying": true
}
```

### Server Validation Algorithm (`lib/proctor/playbackSession.ts`):
1. **Wall-Clock Elapsed Time ($\Delta t$):**
   The server computes:
   $$\Delta t = \text{now} - \text{last\_heartbeat\_time}$$
2. **Reported Position Delta ($\Delta \text{pos}$):**
   $$\Delta \text{pos} = \text{clientPositionSec} - \text{current\_position\_sec}$$
3. **Allowed Progression Formula:**
   To account for minor network packet jitter, the maximum permissible position advancement is bounded by:
   $$\Delta \text{pos} \le \Delta t \times 1.35 + 2.0$$
4. **Violation Handling:**
   - If $\Delta \text{pos} > \Delta t \times 1.35 + 2.0$, the heartbeat is marked as suspicious.
   - The server clamps `current_position_sec` to the legitimate elapsed time and increments `suspicious_events_count`.
   - If `suspicious_events_count` exceeds `max_violation_threshold` (default: 3), the session is flagged for consequence action.

---

## 4. Consequence Mechanics (Violation Threshold)

When a student triggers repeated suspicious jumps:
- **Action Policy: `'restart'`:**
  The server resets `current_position_sec = 0` and increments `restart_count`. The client receives `{ action: 'restart' }`, displays an alert banner, and rewinds the video to 0:00.
- **Action Policy: `'pause'`:**
  The server locks playback until an instructor or re-verification verification event resolves the warning.

---

## 5. Completion Verification Gate (`/api/proctor/complete`)

Before any points or module completion flags are written to the database, the server conducts a transactional audit:
1. **Total Duration Match:**
   $$\text{actual\_elapsed\_sec} \ge 0.85 \times \text{module.total\_duration\_sec}$$
2. **Current Position Check:**
   $$\text{current\_position\_sec} \ge \text{module.total\_duration\_sec} - 5$$
3. **Idempotency Guarantee:**
   A module can only be completed once per student. Subsequent calls return `{ alreadyCompleted: true }` without awarding duplicate points.
