# Saras AI – Observable Signal Proctoring & Flag Auditing
**Computer Vision Protocol, Ethics, & Transparency Specification**

---

## 1. Ethical Boundary: Observable Signals vs. Speculative Claims

A core architectural principle of Saras AI is **technical truthfulness**:
> A webcam computer vision pipeline cannot determine whether a student has an Instagram Reel, WhatsApp web window, or private message open on their phone.

Claiming to detect specific native smartphone applications from an external webcam creates false confidence, harms student trust, and leads to invalid academic penalties.

### What Saras AI Detects:
Instead of making unverifiable claims, Saras AI detects **physically observable geometric and optical signals** using Google MediaPipe BlazeFace:
1. **Prolonged Absence (`NO_FACE` / `FACE_NOT_DETECTED`):**
   Zero human faces in the webcam viewport for $> 5$ consecutive seconds during active video playback.
2. **Multiple Occupants (`MULTIPLE_FACES`):**
   Two or more distinct faces detected within the webcam frame during a proctored session.
3. **Severe Head Orientation Away from Screen (`SUSPICIOUS_HEAD_MOVEMENT`):**
   The student's face yaw angle deviates by more than $28^\circ$ from the camera axis for $> 4$ seconds, indicating prolonged attention directed away from the learning material.
4. **Observable Handheld Device (`POSSIBLE_PHONE_DETECTED`):**
   A rectangular handheld object with high specular reflectance held in front of the camera.

---

## 2. MediaPipe BlazeFace Implementation Details

### A. Keypoint Estimation & Head Yaw Calculation
MediaPipe BlazeFace provides 6 facial keypoints:
- Right eye (`kp[0]`)
- Left eye (`kp[1]`)
- Nose tip (`kp[2]`)
- Mouth center (`kp[3]`)
- Right ear tragion (`kp[4]`)
- Left ear tragion (`kp[5]`)

The horizontal yaw angle is estimated by calculating the asymmetry ratio between the nose tip and ear keypoints:
$$\text{Dist}_{\text{left}} = |x_{\text{nose}} - x_{\text{left\_ear}}|$$
$$\text{Dist}_{\text{right}} = |x_{\text{nose}} - x_{\text{right\_ear}}|$$
$$\text{Yaw Ratio} = \frac{\text{Dist}_{\text{left}}}{\text{Dist}_{\text{right}}}$$

If the ratio exceeds $2.8$ or drops below $0.35$ (corresponding to an approximate rotation $\ge 28^\circ$), a timer begins. If sustained for $\ge 4.0\text{ seconds}$, a flag is generated.

### B. Frame Cadence & Performance
- CV inference runs at **500ms intervals (2 FPS)** inside `requestAnimationFrame`.
- This ensures zero frame drops or GPU bottlenecks on standard student Chromebooks and low-power laptops while maintaining low latency.

---

## 3. Flag Taxonomy, Confidence, & Severity

Every logged proctor event contains structured metadata:

| Signal Type | Severity | Default Confidence | Action Triggered |
| :--- | :---: | :---: | :--- |
| `FACE_NOT_DETECTED` | `medium` | $90\% - 98\%$ | Soft UI warning: "Please remain in front of the camera." |
| `MULTIPLE_FACES` | `medium` | $85\% - 95\%$ | Flag logged; warning banner displayed. |
| `SUSPICIOUS_HEAD_MOVEMENT` | `low` | $75\% - 85\%$ | Guidance toast: "Keep your focus on the lecture." |
| `POSSIBLE_PHONE_DETECTED` | `high` | $70\% - 90\%$ | High-severity flag logged; immediate admin notification dispatched. |
| `REPEATED_TAB_SWITCH` | `high` | $100\%$ | Recorded when window `blur` / `visibilitychange` occurs $> 3$ times. |

### Database Representation:
```prisma
model ProctorFlag {
  id                  String   @id @default(cuid())
  session_id          String?
  user_id             String
  user_name           String   @default("Student")
  module_id           String
  flag_type           String
  video_timestamp_sec Int
  details             String?
  severity            String   @default("medium") // 'low' | 'medium' | 'high'
  confidence          Float    @default(0.85)     // 0.0 to 1.0
  action_taken        String?                     // 'warned' | 'paused' | 'restarted'
  admin_notes         String?
  reviewed_by         String?
  reviewed_at         DateTime?
  created_at          DateTime @default(now())
}
```

---

## 4. Student Transparency & Consent Modal

Before starting any proctored module:
1. **Informed Consent Dialog:**
   The student is shown what the system monitors (face presence, head orientation) and what it **does not** monitor (no biometric storage, no continuous video recording to servers).
2. **Webcam Feed Preview:**
   A local video element renders the live stream so the student can verify their lighting, framing, and camera permissions before entering the room.
3. **Live Transparent Warning Strip:**
   During playback, any detected anomaly is communicated directly to the student in real time. Flags are visible on their personal dashboard with confidence scores and timestamps.

---

## 5. Administrative Review Workflow

1. Flags with `severity === 'high'` trigger an asynchronous `AdminNotification` row.
2. In the **Admin Control Center (`/admin`)**, mentors filter flags by student, module, and severity.
3. Mentors can:
   - Dismiss false positives (e.g., student looked down to write lecture notes in a physical notebook).
   - Add internal evaluation notes.
   - Place a student into **Under Review** status if systematic non-compliance is detected.
