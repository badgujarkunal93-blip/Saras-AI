# Saras AI – Leaderboard Scoring Matrix & Speed-Rank Mechanics
**Gamification Architecture, Tiebreaker Formulas, & Audit Ledger**

---

## 1. Core Principles of the FY Leaderboard

The Saras AI leaderboard is engineered to reward **demonstrated comprehension, consistent study habits, and verifiable deliverable submissions**.

### Anti-Gaming Guardrails:
- Points cannot be awarded via client-side fetch payloads.
- All points are issued server-side inside atomic database transactions (`tx.pointTransaction.create` + `tx.userProfile.update`).
- Fast-forwarding or scrubbing videos to artificially claim "speed records" is rejected by server heartbeat progression bounds ($\Delta \text{pos} \le \Delta t \times 1.35 + 2$).

---

## 2. Dynamic Scoring Matrix (`PointsConfig`)

Faculty mentors can configure the point economy via the **Admin Control Center (`/admin` → Tasks & Scoring Rules)** without code redeployment:

| Activity | Default Value | Description |
| :--- | :---: | :--- |
| **Video Playback Verification** | `100 pts` | Awarded upon completing $\ge 85\%$ sequential playback of a lecture module. |
| **Checkpoint Quiz Pass** | `50 pts` | Awarded for answering timed checkpoint questions correctly within 30 seconds. |
| **Hands-On Task Deliverable** | `75 pts` | Awarded when an admin or mentor approves a submitted GitHub repo / project link. |
| **Full Module Mastery** | `150 pts` | Awarded when all segments, quizzes, and tasks within a module are complete. |
| **On-Time Submission Bonus** | `25 pts` | Bonus granted if the deliverable is submitted before the official deadline date. |
| **Clean Session Bonus** | `25 pts` | Bonus granted if the module playback session concluded with **zero proctor flags**. |
| **Optional Challenge** | `50 pts` | Bonus for advanced optional problem sets. |

---

## 3. The Speed-Rank Tiebreaker Algorithm

When two or more students have accumulated the exact same number of verified points, the leaderboard uses a strict, server-authoritative tiebreaker hierarchy:

```
Step 1: Integrity Gate Check
   │
   ├─ If student.total_flags > 3 or status === 'under_review':
   │     Rank forced below all verified active students
   │
Step 2: Total Verified Points (DESC)
   │
   ├─ Highest points rank highest
   │
Step 3: Completed Deliverables (DESC)
   │
   ├─ Total Modules Completed + Hands-On Tasks Approved
   │
Step 4: Speed-Rank Tiebreaker: Earliest Completion Timestamp (ASC)
   │
   ├─ T_comp = MIN(session_end_time, video_completed_at)
   │  Student who completed the requirements earlier in real-world time wins the tiebreaker
   │
Step 5: Checkpoint Quiz Accuracy (DESC)
   └─ Highest aggregate quiz points break any remaining tie
```

### Mathematical Formulation:
Let student $i$ have verified points $P_i$, completed items $C_i$, server completion timestamp $T_i$, and quiz score $Q_i$. For two students $A$ and $B$:

$$\text{Rank}(A) < \text{Rank}(B) \iff
\begin{cases}
P_A > P_B \\
P_A = P_B \land C_A > C_B \\
P_A = P_B \land C_A = C_B \land T_A < T_B \\
P_A = P_B \land C_A = C_B \land T_A = T_B \land Q_A > Q_B
\end{cases}$$

---

## 4. The Point Transaction Ledger (`PointTransaction`)

Every single score modification creates an immutable audit row:

```prisma
model PointTransaction {
  id            String   @id @default(cuid())
  user_id       String
  user_name     String   @default("Student")
  amount        Int
  activity_type String   // 'video_completion' | 'quiz_pass' | 'task' | 'clean_session' | 'on_time_bonus'
  reference_id  String?  // module_id, task_id, etc.
  description   String
  created_at    DateTime @default(now())

  @@index([user_id])
  @@index([activity_type])
  @@index([created_at])
}
```

### Auditability Features:
1. **Student Personal Feed:**
   On the FY Dashboard (`/dashboard`), students see a line-by-line itemized receipt of every point received with exact timestamps.
2. **Timeframe Filtering:**
   The leaderboard supports filtering by:
   - **Overall:** Cumulative points since inception.
   - **Weekly:** Points earned within the trailing 7 days ($\sum \text{amount}$ where $\text{created\_at} \ge \text{now} - 7\text{d}$).
   - **Monthly:** Points earned within the trailing 30 days.

---

## 5. Neo-Brutalist Visual Podium

The leaderboard UI presents the top 3 contenders in an elevated podium:
- **🥇 #1 Gold Podium (`#FDE047`):** Raised with tactile drop shadows and "Current Champion" badge.
- **🥈 #2 Silver Podium (`#E2E8F0`):** Solid contrast with division tag.
- **🥉 #3 Bronze Podium (`#FED7AA`):** Highlighting third-place achievement.
- **Active Student Indicator:** Highlights the logged-in student's personal row and rank directly within the global view.
