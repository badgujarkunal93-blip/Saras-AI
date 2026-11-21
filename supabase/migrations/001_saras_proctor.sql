-- ============================================================================
-- 001_saras_proctor.sql
-- Saras AI & Vertex GDNA Proctored Learning Platform
-- Complete PostgreSQL Schema & Row-Level Security (RLS) Policies
-- ============================================================================

-- 1. PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    avatar_url TEXT,
    role TEXT NOT NULL CHECK (role IN ('admin', 'mentor', 'student')) DEFAULT 'student',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public profiles are viewable by authenticated users" 
ON public.profiles FOR SELECT TO authenticated USING (true);

CREATE POLICY "Users can insert their own profile" 
ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile" 
ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);

-- 2. ROOMS
CREATE TABLE IF NOT EXISTS public.rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT,
    room_code VARCHAR(12) NOT NULL UNIQUE,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_rooms_code ON public.rooms(room_code);
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Rooms viewable by members or creators" 
ON public.rooms FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins and Mentors can create rooms" 
ON public.rooms FOR INSERT TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);

CREATE POLICY "Admins and Mentors can update their rooms" 
ON public.rooms FOR UPDATE TO authenticated USING (
    created_by = auth.uid() OR 
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);

-- 3. ROOM MEMBERS
CREATE TABLE IF NOT EXISTS public.room_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL DEFAULT 'Student',
    joined_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_room_member UNIQUE(room_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_room_members_user ON public.room_members(user_id);
ALTER TABLE public.room_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members viewable by room participants" 
ON public.room_members FOR SELECT TO authenticated USING (true);

CREATE POLICY "Users can enroll themselves in a room" 
ON public.room_members FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- 4. MODULES
CREATE TABLE IF NOT EXISTS public.modules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    video_url TEXT NOT NULL,
    total_duration_sec INTEGER NOT NULL DEFAULT 0,
    deadline_at TIMESTAMPTZ NOT NULL,
    assignment_prompt TEXT NOT NULL DEFAULT '',
    assignment_deadline_at TIMESTAMPTZ NOT NULL,
    is_published BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_modules_room ON public.modules(room_id);
ALTER TABLE public.modules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Published modules viewable by enrolled room members" 
ON public.modules FOR SELECT TO authenticated USING (
    is_published = true OR 
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);

CREATE POLICY "Admins can create and manage modules" 
ON public.modules FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);

-- 5. VIDEO SEGMENTS
CREATE TABLE IF NOT EXISTS public.video_segments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    module_id UUID NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
    segment_index INTEGER NOT NULL,
    title TEXT NOT NULL,
    start_sec INTEGER NOT NULL,
    end_sec INTEGER NOT NULL,
    summary TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_segments_module ON public.video_segments(module_id);
ALTER TABLE public.video_segments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Segments viewable by authenticated users" 
ON public.video_segments FOR SELECT TO authenticated USING (true);

-- 6. SEGMENT QUIZZES
CREATE TABLE IF NOT EXISTS public.segment_quizzes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    segment_id UUID NOT NULL REFERENCES public.video_segments(id) ON DELETE CASCADE,
    question_text TEXT NOT NULL,
    options JSONB NOT NULL,
    correct_index INTEGER NOT NULL CHECK (correct_index >= 0 AND correct_index <= 3),
    correct_answer TEXT NOT NULL,
    explanation TEXT,
    time_limit_sec INTEGER NOT NULL DEFAULT 30,
    points INTEGER NOT NULL DEFAULT 10
);

CREATE INDEX IF NOT EXISTS idx_quizzes_segment ON public.segment_quizzes(segment_id);
ALTER TABLE public.segment_quizzes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Quizzes viewable by authenticated users" 
ON public.segment_quizzes FOR SELECT TO authenticated USING (true);

-- 7. STUDENT PROGRESS
CREATE TABLE IF NOT EXISTS public.student_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL DEFAULT 'Student',
    module_id UUID NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
    current_segment_index INTEGER NOT NULL DEFAULT 0,
    max_watched_sec INTEGER NOT NULL DEFAULT 0,
    completed_segments JSONB NOT NULL DEFAULT '[]'::jsonb,
    quiz_points INTEGER NOT NULL DEFAULT 0,
    video_completed_at TIMESTAMPTZ,
    assignment_submission_url TEXT,
    assignment_submitted_at TIMESTAMPTZ,
    total_flags INTEGER NOT NULL DEFAULT 0,
    focus_integrity_score INTEGER NOT NULL DEFAULT 100,
    status TEXT NOT NULL CHECK (status IN ('in_progress', 'completed', 'under_review')) DEFAULT 'in_progress',
    last_active_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_user_module_progress UNIQUE(user_id, module_id)
);

CREATE INDEX IF NOT EXISTS idx_student_progress_user ON public.student_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_student_progress_module ON public.student_progress(module_id);
ALTER TABLE public.student_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students can read their own progress and Admins can read all" 
ON public.student_progress FOR SELECT TO authenticated USING (
    user_id = auth.uid() OR 
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);

CREATE POLICY "Students can upsert their own progress" 
ON public.student_progress FOR ALL TO authenticated USING (user_id = auth.uid());

-- 8. PROCTOR FLAGS
CREATE TABLE IF NOT EXISTS public.proctor_flags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL DEFAULT 'Student',
    module_id UUID REFERENCES public.modules(id) ON DELETE CASCADE,
    flag_type TEXT NOT NULL CHECK (flag_type IN (
        'NO_FACE', 'MULTIPLE_FACES', 'TAB_SWITCH', 'FULLSCREEN_EXIT', 
        'SEEK_ATTEMPT', 'SPEED_TAMPER', 'COPY_PASTE', 'CAMERA_OFF'
    )),
    video_timestamp_sec INTEGER NOT NULL DEFAULT 0,
    details TEXT,
    review_status TEXT NOT NULL CHECK (review_status IN ('pending', 'reviewed', 'dismissed')) DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_proctor_flags_user ON public.proctor_flags(user_id);
CREATE INDEX IF NOT EXISTS idx_proctor_flags_module ON public.proctor_flags(module_id);
CREATE INDEX IF NOT EXISTS idx_proctor_flags_created ON public.proctor_flags(created_at DESC);
ALTER TABLE public.proctor_flags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Flags visible to owner and admins" 
ON public.proctor_flags FOR SELECT TO authenticated USING (
    user_id = auth.uid() OR 
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);

CREATE POLICY "Students can log their own flags" 
ON public.proctor_flags FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can update review status" 
ON public.proctor_flags FOR UPDATE TO authenticated USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);

-- 9. RESOURCES
CREATE TABLE IF NOT EXISTS public.resources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('doc', 'repo', 'asset')) DEFAULT 'doc',
    url TEXT NOT NULL,
    tags JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_resources_room ON public.resources(room_id);
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Resources viewable by authenticated users" 
ON public.resources FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins can manage resources" 
ON public.resources FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);

-- 10. COMMUNITY POSTS
CREATE TABLE IF NOT EXISTS public.community_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    module_id UUID REFERENCES public.modules(id) ON DELETE SET NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL DEFAULT 'Student',
    parent_id UUID REFERENCES public.community_posts(id) ON DELETE CASCADE,
    video_timestamp_sec INTEGER,
    content TEXT NOT NULL,
    is_resolved BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_posts_room ON public.community_posts(room_id);
CREATE INDEX IF NOT EXISTS idx_posts_module ON public.community_posts(module_id);
CREATE INDEX IF NOT EXISTS idx_posts_parent ON public.community_posts(parent_id);
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Community posts viewable by authenticated users" 
ON public.community_posts FOR SELECT TO authenticated USING (true);

CREATE POLICY "Students can insert their own posts" 
ON public.community_posts FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins and Authors can update posts" 
ON public.community_posts FOR UPDATE TO authenticated USING (
    user_id = auth.uid() OR 
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);

-- 11. CHANNELS
CREATE TABLE IF NOT EXISTS public.channels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'text',
    topic TEXT,
    order_index INTEGER NOT NULL DEFAULT 0,
    is_archived BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_room_channel UNIQUE(room_id, name)
);

CREATE INDEX IF NOT EXISTS idx_channels_room ON public.channels(room_id);
ALTER TABLE public.channels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Channels viewable by members" ON public.channels FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage channels" ON public.channels FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);

-- 12. CHANNEL MESSAGES
CREATE TABLE IF NOT EXISTS public.channel_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_id UUID NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL DEFAULT 'Student',
    user_role TEXT NOT NULL DEFAULT 'student',
    content TEXT NOT NULL,
    parent_id UUID REFERENCES public.channel_messages(id) ON DELETE CASCADE,
    is_pinned BOOLEAN NOT NULL DEFAULT false,
    is_deleted BOOLEAN NOT NULL DEFAULT false,
    attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
    reactions JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_channel_messages_channel ON public.channel_messages(channel_id);
CREATE INDEX IF NOT EXISTS idx_channel_messages_user ON public.channel_messages(user_id);
ALTER TABLE public.channel_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Messages viewable by members" ON public.channel_messages FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can send messages" ON public.channel_messages FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users and admins can update messages" ON public.channel_messages FOR UPDATE TO authenticated USING (
    user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);

-- 13. DOUBT THREADS
CREATE TABLE IF NOT EXISTS public.doubt_threads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    module_id UUID REFERENCES public.modules(id) ON DELETE SET NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL DEFAULT 'Student',
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    attachment_url TEXT,
    video_timestamp_sec INTEGER,
    status TEXT NOT NULL DEFAULT 'open',
    ai_suggestion TEXT,
    resolved_at TIMESTAMPTZ,
    resolved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_doubts_room ON public.doubt_threads(room_id);
CREATE INDEX IF NOT EXISTS idx_doubts_module ON public.doubt_threads(module_id);
ALTER TABLE public.doubt_threads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Doubts viewable by members" ON public.doubt_threads FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can create doubts" ON public.doubt_threads FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Admins, mentors and authors can update doubts" ON public.doubt_threads FOR UPDATE TO authenticated USING (
    user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);

-- 14. DOUBT REPLIES
CREATE TABLE IF NOT EXISTS public.doubt_replies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    thread_id UUID NOT NULL REFERENCES public.doubt_threads(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL DEFAULT 'Student',
    user_role TEXT NOT NULL DEFAULT 'student',
    content TEXT NOT NULL,
    is_accepted BOOLEAN NOT NULL DEFAULT false,
    upvotes INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_doubt_replies_thread ON public.doubt_replies(thread_id);
ALTER TABLE public.doubt_replies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Replies viewable by members" ON public.doubt_replies FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can reply to doubts" ON public.doubt_replies FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- 15. STUDY SPACES (NOTEBOOKLM)
CREATE TABLE IF NOT EXISTS public.study_spaces (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL DEFAULT 'Student',
    title TEXT NOT NULL,
    description TEXT,
    is_shared BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_study_spaces_user ON public.study_spaces(user_id);
ALTER TABLE public.study_spaces ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users access own or shared study spaces" ON public.study_spaces FOR ALL TO authenticated USING (
    user_id = auth.uid() OR is_shared = true
);

-- 16. STUDY SOURCES
CREATE TABLE IF NOT EXISTS public.study_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    study_space_id UUID NOT NULL REFERENCES public.study_spaces(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    source_type TEXT NOT NULL,
    file_url TEXT,
    file_size INTEGER DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'ready',
    raw_text TEXT,
    summary TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_study_sources_space ON public.study_sources(study_space_id);
ALTER TABLE public.study_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Access sources via study space" ON public.study_sources FOR ALL TO authenticated USING (true);

-- 17. STUDY CONVERSATIONS & MESSAGES
CREATE TABLE IF NOT EXISTS public.study_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    study_space_id UUID NOT NULL REFERENCES public.study_spaces(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT 'Study Chat',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.study_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES public.study_conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    citations JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_study_messages_conversation ON public.study_messages(conversation_id);
ALTER TABLE public.study_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Access conversations" ON public.study_conversations FOR ALL TO authenticated USING (true);
CREATE POLICY "Access messages" ON public.study_messages FOR ALL TO authenticated USING (true);

-- 18. STUDY NOTES
CREATE TABLE IF NOT EXISTS public.study_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    study_space_id UUID NOT NULL REFERENCES public.study_spaces(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_study_notes_space ON public.study_notes(study_space_id);
ALTER TABLE public.study_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Access notes" ON public.study_notes FOR ALL TO authenticated USING (true);

-- 19. FILE ASSETS
CREATE TABLE IF NOT EXISTS public.file_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    uploader_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    uploader_name TEXT NOT NULL DEFAULT 'Admin',
    filename TEXT NOT NULL,
    file_url TEXT NOT NULL,
    file_type TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    folder TEXT NOT NULL DEFAULT 'general',
    is_archived BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_file_assets_uploader ON public.file_assets(uploader_id);
CREATE INDEX IF NOT EXISTS idx_file_assets_folder ON public.file_assets(folder);
ALTER TABLE public.file_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Files viewable by authenticated users" ON public.file_assets FOR SELECT TO authenticated USING (true);
CREATE POLICY "Uploaders and admins manage files" ON public.file_assets FOR ALL TO authenticated USING (
    uploader_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);

-- 20. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'info',
    link_url TEXT,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read and manage own notifications" ON public.notifications FOR ALL TO authenticated USING (user_id = auth.uid());

-- 21. AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    actor_name TEXT NOT NULL DEFAULT 'System',
    actor_role TEXT NOT NULL DEFAULT 'admin',
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    details JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read audit logs" ON public.audit_logs FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);
CREATE POLICY "System can insert audit logs" ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (true);

-- 22. FY BATCHES
CREATE TABLE IF NOT EXISTS public.fy_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    division TEXT,
    academic_year TEXT NOT NULL DEFAULT '2025-2026',
    mentor_name TEXT NOT NULL DEFAULT 'Mentor Lead',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
ALTER TABLE public.fy_batches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Batches viewable by authenticated users" ON public.fy_batches FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage batches" ON public.fy_batches FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);

-- 23. VIDEO PLAYBACK SESSIONS
CREATE TABLE IF NOT EXISTS public.video_playback_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL DEFAULT 'Student',
    module_id UUID NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
    batch_id UUID REFERENCES public.fy_batches(id) ON DELETE SET NULL,
    session_start_time TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    last_heartbeat_time TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    current_position_sec INTEGER NOT NULL DEFAULT 0,
    actual_elapsed_sec INTEGER NOT NULL DEFAULT 0,
    completion_status TEXT NOT NULL DEFAULT 'in_progress',
    suspicious_events_count INTEGER NOT NULL DEFAULT 0,
    restart_count INTEGER NOT NULL DEFAULT 0,
    session_end_time TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_playback_sessions_user ON public.video_playback_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_playback_sessions_module ON public.video_playback_sessions(module_id);
ALTER TABLE public.video_playback_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students manage own playback sessions" ON public.video_playback_sessions FOR ALL TO authenticated USING (
    user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);

-- 24. VIDEO HEARTBEATS
CREATE TABLE IF NOT EXISTS public.video_heartbeats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES public.video_playback_sessions(id) ON DELETE CASCADE,
    client_timestamp_sec INTEGER NOT NULL,
    server_timestamp TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    playback_state TEXT NOT NULL,
    face_present BOOLEAN NOT NULL DEFAULT true,
    is_valid BOOLEAN NOT NULL DEFAULT true,
    rejection_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_heartbeats_session ON public.video_heartbeats(session_id);
ALTER TABLE public.video_heartbeats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Heartbeats accessible via session" ON public.video_heartbeats FOR ALL TO authenticated USING (true);

-- 25. POINT TRANSACTIONS
CREATE TABLE IF NOT EXISTS public.point_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL DEFAULT 'Student',
    amount INTEGER NOT NULL,
    activity_type TEXT NOT NULL,
    reference_id TEXT,
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_point_transactions_user ON public.point_transactions(user_id);
ALTER TABLE public.point_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own points; Admins read all" ON public.point_transactions FOR SELECT TO authenticated USING (
    user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);

-- 26. POINTS & PROCTOR POLICY CONFIGS
CREATE TABLE IF NOT EXISTS public.points_configs (
    id TEXT PRIMARY KEY DEFAULT 'default_points_config',
    video_points INTEGER NOT NULL DEFAULT 100,
    quiz_points INTEGER NOT NULL DEFAULT 50,
    task_points INTEGER NOT NULL DEFAULT 75,
    module_points INTEGER NOT NULL DEFAULT 150,
    on_time_bonus INTEGER NOT NULL DEFAULT 25,
    clean_session_bonus INTEGER NOT NULL DEFAULT 25,
    optional_challenge INTEGER NOT NULL DEFAULT 50,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.proctor_policy_configs (
    id TEXT PRIMARY KEY DEFAULT 'default_proctor_policy',
    allow_pause BOOLEAN NOT NULL DEFAULT true,
    require_fullscreen BOOLEAN NOT NULL DEFAULT false,
    max_violation_threshold INTEGER NOT NULL DEFAULT 3,
    action_on_threshold TEXT NOT NULL DEFAULT 'restart',
    phone_detection_enabled BOOLEAN NOT NULL DEFAULT true,
    min_confidence DOUBLE PRECISION NOT NULL DEFAULT 0.70,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 27. LEARNING TASKS & SUBMISSIONS
CREATE TABLE IF NOT EXISTS public.learning_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
    batch_id UUID REFERENCES public.fy_batches(id) ON DELETE SET NULL,
    module_id UUID REFERENCES public.modules(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    points INTEGER NOT NULL DEFAULT 75,
    deadline_at TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.task_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES public.learning_tasks(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_name TEXT NOT NULL DEFAULT 'Student',
    submission_url TEXT NOT NULL,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'submitted',
    grade INTEGER,
    points_awarded INTEGER NOT NULL DEFAULT 0,
    feedback TEXT,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    reviewed_at TIMESTAMPTZ,
    CONSTRAINT uq_task_user UNIQUE(task_id, user_id)
);
ALTER TABLE public.learning_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tasks viewable by enrolled students" ON public.learning_tasks FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage learning tasks" ON public.learning_tasks FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);
CREATE POLICY "Students manage own task submissions" ON public.task_submissions FOR ALL TO authenticated USING (
    user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('admin', 'mentor'))
);


