export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          avatar_url: string | null;
          role: 'admin' | 'mentor' | 'student';
          created_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          email: string;
          avatar_url?: string | null;
          role?: 'admin' | 'mentor' | 'student';
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          avatar_url?: string | null;
          role?: 'admin' | 'mentor' | 'student';
          created_at?: string;
        };
      };
      rooms: {
        Row: {
          id: string;
          title: string;
          description: string | null;
          room_code: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          description?: string | null;
          room_code: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          description?: string | null;
          room_code?: string;
          created_by?: string | null;
          created_at?: string;
        };
      };
      room_members: {
        Row: {
          id: string;
          room_id: string;
          user_id: string;
          user_name: string;
          joined_at: string;
        };
        Insert: {
          id?: string;
          room_id: string;
          user_id: string;
          user_name?: string;
          joined_at?: string;
        };
        Update: {
          id?: string;
          room_id?: string;
          user_id?: string;
          user_name?: string;
          joined_at?: string;
        };
      };
      modules: {
        Row: {
          id: string;
          room_id: string;
          title: string;
          description: string;
          video_url: string;
          total_duration_sec: number;
          deadline_at: string;
          assignment_prompt: string;
          assignment_deadline_at: string;
          is_published: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          room_id: string;
          title: string;
          description?: string;
          video_url: string;
          total_duration_sec?: number;
          deadline_at: string;
          assignment_prompt?: string;
          assignment_deadline_at: string;
          is_published?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          room_id?: string;
          title?: string;
          description?: string;
          video_url?: string;
          total_duration_sec?: number;
          deadline_at?: string;
          assignment_prompt?: string;
          assignment_deadline_at?: string;
          is_published?: boolean;
          created_at?: string;
        };
      };
      video_segments: {
        Row: {
          id: string;
          module_id: string;
          segment_index: number;
          title: string;
          start_sec: number;
          end_sec: number;
          summary: string;
        };
        Insert: {
          id?: string;
          module_id: string;
          segment_index: number;
          title: string;
          start_sec: number;
          end_sec: number;
          summary?: string;
        };
        Update: {
          id?: string;
          module_id?: string;
          segment_index?: number;
          title?: string;
          start_sec?: number;
          end_sec?: number;
          summary?: string;
        };
      };
      segment_quizzes: {
        Row: {
          id: string;
          segment_id: string;
          question_text: string;
          options: Json;
          correct_index: number;
          correct_answer: string;
          explanation: string | null;
          time_limit_sec: number;
          points: number;
        };
        Insert: {
          id?: string;
          segment_id: string;
          question_text: string;
          options: Json;
          correct_index: number;
          correct_answer: string;
          explanation?: string | null;
          time_limit_sec?: number;
          points?: number;
        };
        Update: {
          id?: string;
          segment_id?: string;
          question_text?: string;
          options?: Json;
          correct_index?: number;
          correct_answer?: string;
          explanation?: string | null;
          time_limit_sec?: number;
          points?: number;
        };
      };
      student_progress: {
        Row: {
          id: string;
          user_id: string;
          user_name: string;
          module_id: string;
          current_segment_index: number;
          max_watched_sec: number;
          completed_segments: Json;
          quiz_points: number;
          video_completed_at: string | null;
          assignment_submission_url: string | null;
          assignment_submitted_at: string | null;
          total_flags: number;
          focus_integrity_score: number;
          status: 'in_progress' | 'completed' | 'under_review';
          last_active_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          user_name?: string;
          module_id: string;
          current_segment_index?: number;
          max_watched_sec?: number;
          completed_segments?: Json;
          quiz_points?: number;
          video_completed_at?: string | null;
          assignment_submission_url?: string | null;
          assignment_submitted_at?: string | null;
          total_flags?: number;
          focus_integrity_score?: number;
          status?: 'in_progress' | 'completed' | 'under_review';
          last_active_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          user_name?: string;
          module_id?: string;
          current_segment_index?: number;
          max_watched_sec?: number;
          completed_segments?: Json;
          quiz_points?: number;
          video_completed_at?: string | null;
          assignment_submission_url?: string | null;
          assignment_submitted_at?: string | null;
          total_flags?: number;
          focus_integrity_score?: number;
          status?: 'in_progress' | 'completed' | 'under_review';
          last_active_at?: string;
        };
      };
      proctor_flags: {
        Row: {
          id: string;
          user_id: string;
          user_name: string;
          module_id: string | null;
          flag_type: string;
          video_timestamp_sec: number;
          details: string | null;
          review_status: 'pending' | 'reviewed' | 'dismissed';
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          user_name?: string;
          module_id?: string | null;
          flag_type: string;
          video_timestamp_sec?: number;
          details?: string | null;
          review_status?: 'pending' | 'reviewed' | 'dismissed';
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          user_name?: string;
          module_id?: string | null;
          flag_type?: string;
          video_timestamp_sec?: number;
          details?: string | null;
          review_status?: 'pending' | 'reviewed' | 'dismissed';
          created_at?: string;
        };
      };
      resources: {
        Row: {
          id: string;
          room_id: string;
          title: string;
          category: 'doc' | 'repo' | 'asset';
          url: string;
          tags: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          room_id: string;
          title: string;
          category?: 'doc' | 'repo' | 'asset';
          url: string;
          tags?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          room_id?: string;
          title?: string;
          category?: 'doc' | 'repo' | 'asset';
          url?: string;
          tags?: Json;
          created_at?: string;
        };
      };
      community_posts: {
        Row: {
          id: string;
          room_id: string;
          module_id: string | null;
          user_id: string;
          user_name: string;
          parent_id: string | null;
          video_timestamp_sec: number | null;
          content: string;
          is_resolved: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          room_id: string;
          module_id?: string | null;
          user_id: string;
          user_name?: string;
          parent_id?: string | null;
          video_timestamp_sec?: number | null;
          content: string;
          is_resolved?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          room_id?: string;
          module_id?: string | null;
          user_id?: string;
          user_name?: string;
          parent_id?: string | null;
          video_timestamp_sec?: number | null;
          content?: string;
          is_resolved?: boolean;
          created_at?: string;
        };
      };
    };
  };
}
