'use client';

import React, { useState, useEffect } from 'react';
import NextLink from 'next/link';
import { useParams } from 'next/navigation';
import { MessageSquare, ArrowLeft, Send, Check } from 'lucide-react';
import {
  NEO_BORDER,
  NEO_SHADOW,
  NEO_SHADOW_SM,
  NeoBadge,
  NeoButton,
} from '@/components/ui/NeoBrutalPrimitives';

export default function RoomCommunityPage() {
  const params = useParams();
  const roomCode = (params?.code as string)?.toUpperCase();

  const [posts, setPosts] = useState<any[]>([]);
  const [content, setContent] = useState('');
  const [timestampMinutes, setTimestampMinutes] = useState('');
  const [timestampSeconds, setTimestampSeconds] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadPosts = React.useCallback(async () => {
    if (!roomCode) return;
    try {
      const res = await fetch(`/api/community?roomCode=${roomCode}`);
      if (res.ok) {
        const data = await res.json();
        setPosts(data.posts || []);
      }
    } catch (err) {
      console.warn('Community load error:', err);
    }
  }, [roomCode]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    setIsSubmitting(true);

    let totalSec: number | null = null;
    if (timestampMinutes || timestampSeconds) {
      totalSec = (Number(timestampMinutes) || 0) * 60 + (Number(timestampSeconds) || 0);
    }

    try {
      const res = await fetch('/api/community', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode,
          content: content.trim(),
          userName: authorName.trim() || 'Learner',
          videoTimestampSec: totalSec,
        }),
      });

      if (res.ok) {
        setContent('');
        setTimestampMinutes('');
        setTimestampSeconds('');
        loadPosts();
      }
    } catch (err) {
      console.warn('Post error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleResolve = async (postId: string, currentStatus: boolean) => {
    try {
      await fetch('/api/community', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId, isResolved: !currentStatus }),
      });
      loadPosts();
    } catch (err) {
      console.warn('Resolve error:', err);
    }
  };

  return (
    <main className="min-h-screen bg-[#FEF9C3] text-[#291509] p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between border-b-[3px] border-[#291509] pb-3">
          <NextLink
            href={`/room/${roomCode}`}
            className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider font-display text-[#291509] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Room {roomCode}</span>
          </NextLink>

          <span className="font-mono font-bold text-xs bg-[#291509] text-[#FEF9C3] px-2 py-0.5 border border-[#291509]">
            {roomCode}
          </span>
        </div>

        <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-6 sm:p-8 rounded-[2px] space-y-2`}>
          <div className="flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-[#78350F]" />
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight font-display text-[#291509]">
              Room {roomCode} Doubts & Discussion
            </h1>
          </div>
          <p className="text-xs sm:text-sm font-semibold text-[#78350F] max-w-2xl leading-relaxed">
            Collaborative inquiry space for batchmates and mentors enrolled in {roomCode}.
          </p>
        </div>

        {/* Post Form */}
        <form
          onSubmit={handleCreatePost}
          className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} p-5 rounded-[2px] space-y-3`}
        >
          <h3 className="text-xs font-black uppercase tracking-wider text-[#291509] font-display">
            Ask a Question in Room {roomCode}
          </h3>

          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Type your question or doubt..."
            className={`w-full ${NEO_BORDER} bg-[#FEF9C3]/50 p-3 text-sm text-[#291509] font-medium rounded-[2px]`}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Your Name"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              className={`${NEO_BORDER} bg-[#FEF9C3]/50 px-3 py-1.5 text-xs font-bold text-[#291509] rounded-[2px]`}
            />

            <div className="flex items-center gap-2 sm:col-span-2">
              <span className="text-xs font-bold text-[#78350F] whitespace-nowrap">
                Timestamp:
              </span>
              <input
                type="number"
                min="0"
                placeholder="Min"
                value={timestampMinutes}
                onChange={(e) => setTimestampMinutes(e.target.value)}
                className={`w-16 ${NEO_BORDER} bg-[#FEF9C3]/50 px-2 py-1 text-xs font-mono font-bold text-[#291509] rounded-[2px] text-center`}
              />
              <span className="font-bold">:</span>
              <input
                type="number"
                min="0"
                max="59"
                placeholder="Sec"
                value={timestampSeconds}
                onChange={(e) => setTimestampSeconds(e.target.value)}
                className={`w-16 ${NEO_BORDER} bg-[#FEF9C3]/50 px-2 py-1 text-xs font-mono font-bold text-[#291509] rounded-[2px] text-center`}
              />

              <div className="ml-auto">
                <NeoButton variant="amber" size="sm" type="submit" disabled={isSubmitting}>
                  <Send className="w-3.5 h-3.5" />
                  {isSubmitting ? 'Posting...' : 'Post Doubt'}
                </NeoButton>
              </div>
            </div>
          </div>
        </form>

        {/* Posts */}
        <div className="space-y-4">
          {posts.map((post) => (
            <div
              key={post.id}
              className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} p-5 rounded-[2px] space-y-3`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#291509]/20 pb-2">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-sm text-[#291509] font-display">
                    {post.user_name}
                  </span>
                  <span className="text-[11px] font-mono text-[#78350F]">
                    {new Date(post.created_at).toLocaleString()}
                  </span>
                  {post.video_timestamp_sec !== null && (
                    <NeoBadge variant="brown" className="text-[10px] py-0 font-mono">
                      @{Math.floor(post.video_timestamp_sec / 60)}:
                      {(post.video_timestamp_sec % 60).toString().padStart(2, '0')}
                    </NeoBadge>
                  )}
                </div>

                <button
                  onClick={() => toggleResolve(post.id, post.is_resolved)}
                  className={`px-2.5 py-1 border border-[#291509] rounded-[2px] text-[11px] font-black uppercase flex items-center gap-1 ${
                    post.is_resolved
                      ? 'bg-[#16A34A] text-white'
                      : 'bg-[#FEF9C3] text-[#291509] hover:bg-[#FDE047]'
                  }`}
                >
                  <Check className="w-3 h-3" />
                  {post.is_resolved ? 'Resolved' : 'Mark Resolved'}
                </button>
              </div>

              <p className="text-sm font-medium text-[#291509] leading-relaxed">
                {post.content}
              </p>
            </div>
          ))}

          {posts.length === 0 && (
            <div className="p-8 border-2 border-dashed border-[#291509]/30 text-center text-xs font-bold text-[#78350F]">
              No questions posted in room {roomCode} yet.
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
