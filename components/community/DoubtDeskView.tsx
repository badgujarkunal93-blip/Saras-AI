// components/community/DoubtDeskView.tsx
'use client';

import React, { useState, useEffect } from 'react';
import {
  HelpCircle,
  Plus,
  CheckCircle2,
  Clock,
  Sparkles,
  MessageSquare,
  ThumbsUp,
  Video,
  Check,
  ChevronDown,
  ChevronUp,
  Paperclip,
  ExternalLink,
} from 'lucide-react';
import Link from 'next/link';
import {
  NEO_BORDER,
  NEO_BORDER_SM,
  NEO_SHADOW_SM,
  NEO_SHADOW,
  NeoBadge,
  NeoButton,
  NeoInput,
} from '@/components/ui/NeoBrutalPrimitives';

export interface DoubtThreadItem {
  id: string;
  room_id: string;
  module_id?: string | null;
  user_id: string;
  user_name: string;
  title: string;
  content: string;
  attachment_url?: string | null;
  video_timestamp_sec?: number | null;
  status: string; // 'open' | 'ai_answered' | 'mentor_resolved' | 'closed'
  ai_suggestion?: string | null;
  resolved_at?: string | null;
  resolved_by?: string | null;
  created_at: string;
  room?: { code: string; title: string };
  module?: { id: string; title: string };
  replies?: Array<{
    id: string;
    user_id: string;
    user_name: string;
    user_role: string;
    content: string;
    is_accepted: boolean;
    upvotes: number;
    created_at: string;
  }>;
  _count?: { replies: number };
}

export function DoubtDeskView({
  roomCode,
  currentUserRole = 'student',
  currentUserId = 'student',
  currentUserName = 'Student',
  modules = [],
}: {
  roomCode: string;
  currentUserRole?: string;
  currentUserId?: string;
  currentUserName?: string;
  modules?: Array<{ id: string; title: string }>;
}) {
  const [doubts, setDoubts] = useState<DoubtThreadItem[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedThread, setSelectedThread] = useState<DoubtThreadItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form State
  const [formTitle, setFormTitle] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formModuleId, setFormModuleId] = useState('');
  const [formTimestamp, setFormTimestamp] = useState('');
  const [formAttachmentUrl, setFormAttachmentUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Reply State
  const [replyText, setReplyText] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);

  const isMentorOrAdmin = currentUserRole === 'admin' || currentUserRole === 'mentor';

  const loadDoubts = async () => {
    try {
      const res = await fetch(`/api/doubts?room_code=${roomCode}&status=${filterStatus}`);
      if (res.ok) {
        const data = await res.json();
        setDoubts(data.doubts || []);
        if (selectedThread) {
          const updated = data.doubts?.find((d: DoubtThreadItem) => d.id === selectedThread.id);
          if (updated) setSelectedThread(updated);
        }
      }
    } catch (err) {
      console.error('Failed to load doubts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    loadDoubts();
  }, [roomCode, filterStatus]);

  const handleAskDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formContent.trim()) return;

    setSubmitting(true);
    try {
      // Parse mm:ss to integer seconds
      let timestampSec: number | null = null;
      if (formTimestamp.trim()) {
        const parts = formTimestamp.split(':');
        if (parts.length === 2) {
          timestampSec = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
        } else if (!isNaN(Number(formTimestamp))) {
          timestampSec = parseInt(formTimestamp, 10);
        }
      }

      const res = await fetch('/api/doubts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          room_code: roomCode,
          module_id: formModuleId || null,
          title: formTitle,
          content: formContent,
          attachment_url: formAttachmentUrl || null,
          video_timestamp_sec: timestampSec,
          user_id: currentUserId,
          user_name: currentUserName,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setIsModalOpen(false);
        setFormTitle('');
        setFormContent('');
        setFormModuleId('');
        setFormTimestamp('');
        setFormAttachmentUrl('');
        await loadDoubts();
        if (data.doubt) setSelectedThread(data.doubt);
      } else {
        alert('Failed to submit question.');
      }
    } catch {
      alert('Error submitting question.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThread || !replyText.trim() || replySubmitting) return;

    setReplySubmitting(true);
    try {
      const res = await fetch(`/api/doubts/${selectedThread.id}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: replyText,
          user_id: currentUserId,
          user_name: currentUserName,
          user_role: currentUserRole,
        }),
      });

      if (res.ok) {
        setReplyText('');
        // Refresh single thread
        const refreshed = await fetch(`/api/doubts/${selectedThread.id}`);
        const data = await refreshed.json();
        if (data.doubt) {
          setSelectedThread(data.doubt);
          setDoubts((prev) => prev.map((d) => (d.id === data.doubt.id ? data.doubt : d)));
        }
      }
    } catch {
      alert('Failed to post reply.');
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleResolveDoubt = async (threadId: string, status: string) => {
    try {
      const res = await fetch(`/api/doubts/${threadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        loadDoubts();
      }
    } catch {
      alert('Failed to update doubt status.');
    }
  };

  const formatTimestamp = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex h-full bg-[#FFFBEB] overflow-hidden">
      {/* Doubt List Column */}
      <div className="w-full md:w-[420px] lg:w-[480px] border-r-[3px] border-[#291509] flex flex-col shrink-0 bg-[#FEF9C3]/40">
        {/* Header */}
        <div className="p-4 border-b-[3px] border-[#291509] bg-[#FEF9C3] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#291509]" />
            <span className="font-black text-sm uppercase tracking-wider text-[#291509]">
              Doubt Desk
            </span>
          </div>
          <NeoButton size="sm" onClick={() => setIsModalOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            <span>Ask Doubt</span>
          </NeoButton>
        </div>

        {/* Filter Pills */}
        <div className="p-3 border-b-[2px] border-[#291509] bg-[#FFFBEB] flex items-center gap-1.5 overflow-x-auto text-xs font-black uppercase">
          {['all', 'open', 'ai_answered', 'mentor_resolved'].map((st) => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={`px-2.5 py-1 border-[2px] border-[#291509] rounded whitespace-nowrap transition-all ${
                filterStatus === st ? 'bg-[#FDE047]' : 'bg-[#FEF9C3] hover:bg-[#FFFBEB]'
              }`}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>

        {/* List of threads */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#291509]/10">
          {loading && (
            <div className="p-8 text-center text-sm font-bold text-[#78350F]">
              Loading questions...
            </div>
          )}

          {!loading && doubts.length === 0 && (
            <div className="p-8 text-center text-xs font-bold text-[#78350F]">
              No questions found matching &quot;{filterStatus}&quot;. Have a question? Ask your mentors and AI tutor!
            </div>
          )}

          {doubts.map((d) => {
            const isSelected = selectedThread?.id === d.id;
            const statusVariant =
              d.status === 'mentor_resolved'
                ? 'success'
                : d.status === 'ai_answered'
                ? 'amber'
                : 'danger';

            return (
              <div
                key={d.id}
                onClick={() => setSelectedThread(d)}
                className={`p-4 cursor-pointer transition-colors ${
                  isSelected ? 'bg-[#FDE047]/30 border-l-[5px] border-[#291509]' : 'hover:bg-[#FEF9C3]/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-black text-sm text-[#291509] line-clamp-1">{d.title}</h4>
                  <NeoBadge variant={statusVariant} className="text-[9px] py-0 shrink-0">
                    {d.status.replace('_', ' ')}
                  </NeoBadge>
                </div>

                <p className="text-xs text-[#78350F] line-clamp-2 mt-1 font-medium">{d.content}</p>

                <div className="mt-2 flex items-center gap-2 flex-wrap text-[11px] font-bold text-[#78350F]">
                  <span>{d.user_name}</span>
                  <span>•</span>
                  <span>{new Date(d.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                  {d.video_timestamp_sec !== null && d.video_timestamp_sec !== undefined && (
                    <span className="px-1.5 py-0.2 bg-[#FEF9C3] border border-[#291509] rounded flex items-center gap-1 text-[10px]">
                      <Video className="w-3 h-3 text-[#291509]" />
                      @{formatTimestamp(d.video_timestamp_sec)}
                    </span>
                  )}
                  {d._count?.replies ? (
                    <span className="ml-auto flex items-center gap-1 text-[11px] text-[#291509]">
                      <MessageSquare className="w-3 h-3" /> {d._count.replies}
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Selected Doubt Thread Detail View */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#FFFBEB]">
        {!selectedThread ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="p-4 bg-[#FEF9C3] border-[3px] border-[#291509] rounded mb-3">
              <HelpCircle className="w-10 h-10 text-[#291509]" />
            </div>
            <h3 className="font-black text-lg text-[#291509]">Select a Doubt Thread</h3>
            <p className="text-xs text-[#78350F] max-w-sm mt-1 font-medium">
              Click any question from the list on the left to inspect the AI guidance, mentor explanations, or post a reply.
            </p>
          </div>
        ) : (
          <div className="flex-1 flex flex-col h-full overflow-y-auto">
            {/* Thread Header */}
            <div className="p-5 border-b-[3px] border-[#291509] bg-[#FEF9C3]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <NeoBadge
                      variant={
                        selectedThread.status === 'mentor_resolved'
                          ? 'success'
                          : selectedThread.status === 'ai_answered'
                          ? 'amber'
                          : 'danger'
                      }
                    >
                      {selectedThread.status.replace('_', ' ')}
                    </NeoBadge>
                    {selectedThread.module && (
                      <span className="text-xs font-bold text-[#78350F] bg-[#FFFBEB] px-2 py-0.5 border border-[#291509] rounded">
                        Module: {selectedThread.module.title}
                      </span>
                    )}
                    {selectedThread.video_timestamp_sec !== null && selectedThread.video_timestamp_sec !== undefined && (
                      <Link
                        href={`/learn/${selectedThread.module_id}?t=${selectedThread.video_timestamp_sec}`}
                        className="text-xs font-bold text-[#291509] bg-[#FDE047] px-2 py-0.5 border border-[#291509] rounded flex items-center gap-1 hover:underline"
                      >
                        <Video className="w-3 h-3" />
                        Jump to @{formatTimestamp(selectedThread.video_timestamp_sec)}
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                  <h2 className="font-black text-lg text-[#291509] font-display">
                    {selectedThread.title}
                  </h2>
                  <div className="text-xs text-[#78350F] mt-1 font-bold">
                    Asked by {selectedThread.user_name} on{' '}
                    {new Date(selectedThread.created_at).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>

                {isMentorOrAdmin && selectedThread.status !== 'mentor_resolved' && (
                  <button
                    onClick={() => handleResolveDoubt(selectedThread.id, 'mentor_resolved')}
                    className="px-3 py-1.5 bg-[#16A34A] text-white font-black text-xs uppercase tracking-wider border-[2px] border-[#291509] rounded shadow-[2px_2px_0px_#291509] active:translate-x-[1px] active:translate-y-[1px] flex items-center gap-1 shrink-0"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Mark Resolved</span>
                  </button>
                )}
              </div>

              {/* Question Body */}
              <div className="mt-4 p-4 bg-[#FFFBEB] border-[2px] border-[#291509] rounded text-sm text-[#291509] whitespace-pre-wrap font-medium">
                {selectedThread.content}
              </div>

              {selectedThread.attachment_url && (
                <div className="mt-2">
                  <a
                    href={selectedThread.attachment_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#291509] bg-[#FFFBEB] px-3 py-1 border border-[#291509] rounded hover:underline"
                  >
                    <Paperclip className="w-3.5 h-3.5" /> View Attached File
                  </a>
                </div>
              )}
            </div>

            {/* AI Assistant Callout Box */}
            {selectedThread.ai_suggestion && (
              <div className="p-5 border-b-[3px] border-[#291509] bg-[#FDE047]/20">
                <div className="flex items-center gap-2 mb-2">
                  <div className="p-1 bg-[#F59E0B] border-[2px] border-[#291509] rounded">
                    <Sparkles className="w-4 h-4 text-[#291509]" />
                  </div>
                  <span className="font-black text-xs uppercase tracking-wider text-[#291509]">
                    Saras AI Teaching Assistant Guidance
                  </span>
                </div>
                <div className="p-4 bg-[#FFFBEB] border-[2px] border-[#291509] rounded text-xs sm:text-sm text-[#291509] whitespace-pre-wrap leading-relaxed font-mono">
                  {selectedThread.ai_suggestion}
                </div>
              </div>
            )}

            {/* Mentor & Student Replies Thread */}
            <div className="p-5 flex-1 space-y-4">
              <h3 className="font-black text-xs uppercase tracking-wider text-[#291509] flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4" /> Discussion Replies (
                {selectedThread.replies?.length || 0})
              </h3>

              {(!selectedThread.replies || selectedThread.replies.length === 0) && (
                <div className="p-6 text-center text-xs font-bold text-[#78350F] bg-[#FEF9C3] border-[2px] border-[#291509] rounded">
                  No replies yet. Be the first to share an answer or solution!
                </div>
              )}

              {selectedThread.replies?.map((rep) => (
                <div
                  key={rep.id}
                  className={`p-4 rounded border-[2px] border-[#291509] ${
                    rep.is_accepted ? 'bg-[#DCFCE7] border-[#16A34A]' : 'bg-[#FFFBEB]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-xs text-[#291509]">{rep.user_name}</span>
                      <NeoBadge
                        variant={
                          rep.user_role === 'admin'
                            ? 'danger'
                            : rep.user_role === 'mentor'
                            ? 'amber'
                            : 'yellow'
                        }
                        className="text-[9px] py-0"
                      >
                        {rep.user_role}
                      </NeoBadge>
                      <span className="text-[10px] text-[#78350F]/70 font-mono">
                        {new Date(rep.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    {rep.is_accepted && (
                      <span className="text-xs font-black text-[#16A34A] flex items-center gap-1">
                        <Check className="w-4 h-4" /> Accepted Solution
                      </span>
                    )}
                  </div>

                  <div className="text-xs sm:text-sm text-[#291509] mt-2 whitespace-pre-wrap font-medium">
                    {rep.content}
                  </div>
                </div>
              ))}

              {/* Reply Box */}
              <form onSubmit={handleSendReply} className="mt-4 pt-4 border-t-[2px] border-[#291509]/20">
                <textarea
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a clear, helpful response or solution..."
                  rows={3}
                  className={`w-full p-3 bg-[#FFFBEB] ${NEO_BORDER_SM} rounded text-sm text-[#291509] font-medium outline-none focus:bg-white placeholder:text-[#78350F]/50`}
                />
                <div className="flex justify-end mt-2">
                  <NeoButton size="sm" type="submit" disabled={!replyText.trim() || replySubmitting}>
                    {replySubmitting ? 'Posting...' : 'Post Reply'}
                  </NeoButton>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Ask Doubt Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#291509]/60 backdrop-blur-sm animate-fade-in">
          <div className={`w-full max-w-xl bg-[#FFFBEB] ${NEO_BORDER} ${NEO_SHADOW} rounded p-6`}>
            <div className="flex items-center justify-between pb-3 border-b-[2px] border-[#291509] mb-4">
              <h3 className="font-black text-base uppercase tracking-wider text-[#291509] flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-[#291509]" /> Ask a Question to Mentors & AI
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-[#78350F] hover:text-[#291509] font-black text-lg"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAskDoubt} className="space-y-4">
              <NeoInput
                label="Question Title *"
                placeholder="e.g. Backprop dimensions mismatch in Layer 2"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-black uppercase tracking-wider text-[#291509]">
                    Related Module
                  </label>
                  <select
                    value={formModuleId}
                    onChange={(e) => setFormModuleId(e.target.value)}
                    className={`p-2 bg-[#FFFBEB] ${NEO_BORDER_SM} rounded text-xs font-bold text-[#291509] outline-none`}
                  >
                    <option value="">General Cohort Question</option>
                    {modules.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </select>
                </div>

                <NeoInput
                  label="Video Timestamp (mm:ss)"
                  placeholder="e.g. 03:45"
                  value={formTimestamp}
                  onChange={(e) => setFormTimestamp(e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-black uppercase tracking-wider text-[#291509]">
                  Detailed Problem Description *
                </label>
                <textarea
                  rows={4}
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="Explain what you expected, what happened, and any errors encountered..."
                  required
                  className={`p-3 bg-[#FFFBEB] ${NEO_BORDER_SM} rounded text-sm text-[#291509] font-medium outline-none focus:bg-white`}
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t-[2px] border-[#291509]">
                <NeoButton
                  type="button"
                  variant="ghost"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </NeoButton>
                <NeoButton type="submit" disabled={submitting}>
                  {submitting ? 'Generating AI Answer...' : 'Submit Question'}
                </NeoButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
