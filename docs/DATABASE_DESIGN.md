# Database Design — Unified Relational & RLS Specification

## 1. Entity-Relationship Overview
The platform supports both Prisma ORM (SQLite / PostgreSQL) and pure Supabase PostgreSQL with Row-Level Security (RLS).

```mermaid
erDiagram
    Room ||--o{ RoomMember : has
    Room ||--o{ Module : contains
    Room ||--o{ Resource : stores
    Room ||--o{ CommunityPost : hosts
    Module ||--o{ VideoSegment : splits
    Module ||--o{ AssignmentSubmission : receives
    Module ||--o{ StudentProgress : tracks
    VideoSegment ||--o{ SegmentQuiz : tests
    SegmentQuiz ||--o{ QuizAttempt : records
    Module ||--o{ ProctorFlag : logs
    StudentProgress ||--o{ PlaybackSession : maintains
```

## 2. Table Specifications

### 2.1 `rooms`
- `id` (String / UUID, PK)
- `title` (String, required)
- `description` (String, nullable)
- `room_code` (String, unique 6-char e.g. `VTX-94A`)
- `created_by` (String, admin / mentor user id)
- `created_at` (DateTime, default now)

### 2.2 `room_members`
- `id` (String / UUID, PK)
- `room_id` (FK `rooms.id`, onDelete Cascade)
- `user_id` (String, user identifier)
- `user_name` (String, user display name)
- `joined_at` (DateTime, default now)
- Unique: `[room_id, user_id]`

### 2.3 `modules`
- `id` (String / UUID, PK)
- `room_id` (FK `rooms.id`, onDelete Cascade)
- `title` (String, required)
- `description` (String, required)
- `video_url` (String, direct video MP4/WebM or YouTube URL)
- `total_duration_sec` (Int, default 0)
- `deadline_at` (DateTime, required)
- `assignment_prompt` (String, required)
- `assignment_deadline_at` (DateTime, required)
- `is_published` (Boolean, default false)
- `created_at` (DateTime, default now)

### 2.4 `video_segments`
- `id` (String / UUID, PK)
- `module_id` (FK `modules.id`, onDelete Cascade)
- `segment_index` (Int, 0-indexed)
- `title` (String, required)
- `start_sec` (Int, starting timestamp)
- `end_sec` (Int, ending timestamp)
- `summary` (String, core conceptual summary)

### 2.5 `segment_quizzes`
- `id` (String / UUID, PK)
- `segment_id` (FK `video_segments.id`, onDelete Cascade)
- `question_text` (String, required)
- `options` (JSON string or array of 4 strings)
- `correct_index` (Int, 0 to 3)
- `correct_answer` (String, exact text)
- `explanation` (String, transcript evidence citation)
- `time_limit_sec` (Int, default 30)
- `points` (Int, default 10)

### 2.6 `student_progress`
- `id` (String / UUID, PK)
- `user_id` (String, required)
- `module_id` (FK `modules.id`, onDelete Cascade)
- `current_segment_index` (Int, default 0)
- `max_watched_sec` (Int, default 0)
- `completed_segments` (JSON string / array of completed segment IDs)
- `quiz_points` (Int, default 0)
- `video_completed_at` (DateTime, nullable)
- `assignment_submission_url` (String, nullable)
- `assignment_submitted_at` (DateTime, nullable)
- `total_flags` (Int, default 0)
- `focus_integrity_score` (Int, 0-100%, default 100)
- `status` (String, `'in_progress' | 'completed' | 'under_review'`, default `'in_progress'`)
- Unique: `[user_id, module_id]`

### 2.7 `proctor_flags`
- `id` (String / UUID, PK)
- `user_id` (String, student id)
- `module_id` (FK `modules.id`, onDelete Cascade, nullable)
- `flag_type` (`NO_FACE` | `MULTIPLE_FACES` | `TAB_SWITCH` | `FULLSCREEN_EXIT` | `SEEK_ATTEMPT` | `SPEED_TAMPER` | `COPY_PASTE` | `CAMERA_OFF`)
- `video_timestamp_sec` (Int, default 0)
- `details` (String, context description)
- `created_at` (DateTime, default now)
- `review_status` (`'pending' | 'reviewed' | 'dismissed'`, default `'pending'`)

### 2.8 `assignment_submissions`
- `id` (String / UUID, PK)
- `module_id` (FK `modules.id`, onDelete Cascade)
- `user_id` (String, required)
- `submission_url` (String, repository, itch.io, Drive URL)
- `notes` (String, optional student remarks)
- `submitted_at` (DateTime, default now)
- `is_late` (Boolean, calculated against `assignment_deadline_at`)
- `feedback` (String, optional mentor feedback)
- `grade` (Int, optional score)
- Unique: `[module_id, user_id]`

### 2.9 `resources`
- `id` (String / UUID, PK)
- `room_id` (FK `rooms.id`, onDelete Cascade)
- `title` (String, resource name)
- `category` (`'doc' | 'repo' | 'asset'`)
- `url` (String, download or repository link)
- `tags` (String / JSON array, e.g. `["PyTorch", "CUDA", "Starter"]`)
- `created_at` (DateTime, default now)

### 2.10 `community_posts`
- `id` (String / UUID, PK)
- `room_id` (FK `rooms.id`, onDelete Cascade)
- `module_id` (FK `modules.id`, onDelete SetNull, nullable)
- `user_id` (String, author ID)
- `user_name` (String, author display name)
- `parent_id` (String, nullable for threaded replies)
- `video_timestamp_sec` (Int, nullable for `@03:45` tags)
- `content` (String, post content)
- `is_resolved` (Boolean, default false)
- `created_at` (DateTime, default now)
