// components/community/ChannelChatView.tsx
'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Hash,
  Send,
  Paperclip,
  Smile,
  Pin,
  Lock,
  Download,
  FileText,
  Image as ImageIcon,
  CheckCircle,
  MoreVertical,
  Volume2,
} from 'lucide-react';
import { NEO_BORDER, NEO_SHADOW_SM, NeoBadge, NeoButton } from '@/components/ui/NeoBrutalPrimitives';

export interface ChannelMessageData {
  id: string;
  channel_id: string;
  user_id: string;
  user_name: string;
  user_role: string;
  content: string;
  parent_id?: string | null;
  is_pinned: boolean;
  attachments: Array<{ url: string; name: string; size?: number; type?: string }>;
  reactions: Record<string, string[]>;
  created_at: string;
}

export function ChannelChatView({
  channelId,
  channelName,
  channelType = 'text',
  channelTopic = '',
  roomCode,
  currentUserRole = 'student',
  currentUserId = 'student',
  currentUserName = 'Student',
}: {
  channelId: string;
  channelName: string;
  channelType?: string;
  channelTopic?: string;
  roomCode: string;
  currentUserRole?: string;
  currentUserId?: string;
  currentUserName?: string;
}) {
  const [messages, setMessages] = useState<ChannelMessageData[]>([]);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [attachments, setAttachments] = useState<Array<{ url: string; name: string; size?: number; type?: string }>>([]);
  const [showPinnedOnly, setShowPinnedOnly] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const isMentorOrAdmin = currentUserRole === 'admin' || currentUserRole === 'mentor';
  const isAnnouncement = channelType === 'announcement';
  const canPost = !isAnnouncement || isMentorOrAdmin;

  const loadMessages = async () => {
    try {
      const res = await fetch(`/api/channels/${channelId}/messages`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);
      }
    } catch (err) {
      console.error('Failed to load channel messages:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    loadMessages();
    const interval = setInterval(loadMessages, 5000);
    return () => clearInterval(interval);
  }, [channelId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', 'channels');

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (data.success && data.asset) {
        setAttachments((prev) => [
          ...prev,
          {
            url: data.asset.url,
            name: data.asset.filename,
            size: data.asset.size,
            type: data.asset.type,
          },
        ]);
      } else {
        alert(data.error || 'Upload failed');
      }
    } catch (err) {
      alert('Upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!content.trim() && attachments.length === 0) || sending) return;

    setSending(true);
    try {
      const res = await fetch(`/api/channels/${channelId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          attachments,
          user_id: currentUserId,
          user_name: currentUserName,
          user_role: currentUserRole,
        }),
      });

      if (res.ok) {
        setContent('');
        setAttachments([]);
        await loadMessages();
      } else {
        const err = await res.json();
        alert(err.error || 'Could not send message');
      }
    } catch {
      alert('Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const toggleReaction = async (messageId: string, emoji: string) => {
    try {
      await fetch(`/api/channels/${channelId}/messages`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message_id: messageId, emoji }),
      });
      loadMessages();
    } catch {
      // Ignore
    }
  };

  const togglePin = async (messageId: string, currentPinned: boolean) => {
    if (!isMentorOrAdmin) return;
    try {
      await fetch(`/api/channels/${channelId}/messages`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message_id: messageId, pin: !currentPinned }),
      });
      loadMessages();
    } catch {
      // Ignore
    }
  };

  const filteredMessages = showPinnedOnly
    ? messages.filter((m) => m.is_pinned)
    : messages;

  return (
    <div className="flex flex-col h-full bg-[#FFFBEB]">
      {/* Channel Header Bar */}
      <div className="px-5 py-3 border-b-[3px] border-[#291509] bg-[#FEF9C3] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          {isAnnouncement ? (
            <span className="p-1 bg-[#F59E0B] border-[2px] border-[#291509] rounded">
              <Lock className="w-4 h-4 text-[#291509]" />
            </span>
          ) : (
            <Hash className="w-5 h-5 text-[#291509]" />
          )}
          <span className="font-black text-base text-[#291509] uppercase tracking-wider font-display">
            {channelName}
          </span>
          {channelTopic && (
            <span className="hidden md:inline-block text-xs font-semibold text-[#78350F] border-l-[2px] border-[#291509]/30 pl-3">
              {channelTopic}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPinnedOnly(!showPinnedOnly)}
            className={`px-2.5 py-1 text-xs font-black uppercase tracking-wider border-[2px] border-[#291509] rounded flex items-center gap-1.5 transition-all ${
              showPinnedOnly ? 'bg-[#FDE047]' : 'bg-[#FFFBEB] hover:bg-[#FEF9C3]'
            }`}
          >
            <Pin className="w-3.5 h-3.5" />
            <span>Pinned</span>
          </button>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        {loading && (
          <div className="text-center py-12 text-sm font-bold text-[#78350F]">
            Loading #{channelName}...
          </div>
        )}

        {!loading && filteredMessages.length === 0 && (
          <div className="text-center py-16 px-4">
            <div className="inline-block p-4 bg-[#FEF9C3] border-[3px] border-[#291509] rounded-[2px] mb-3">
              <Hash className="w-8 h-8 text-[#291509]" />
            </div>
            <h3 className="font-black text-lg text-[#291509]">Welcome to #{channelName}!</h3>
            <p className="text-xs text-[#78350F] max-w-sm mx-auto mt-1">
              This is the start of the #{channelName} channel for {roomCode}.
            </p>
          </div>
        )}

        {filteredMessages.map((msg) => {
          const isMe = msg.user_id === currentUserId;
          const roleBadgeVariant =
            msg.user_role === 'admin' ? 'danger' : msg.user_role === 'mentor' ? 'amber' : 'yellow';

          return (
            <div
              key={msg.id}
              className={`group flex items-start gap-3 p-3 rounded-[2px] transition-colors ${
                msg.is_pinned ? 'bg-[#FDE047]/20 border-l-[4px] border-[#F59E0B]' : 'hover:bg-[#FEF9C3]/50'
              }`}
            >
              {/* Avatar circle */}
              <div className="w-9 h-9 rounded-[2px] bg-[#291509] text-[#FEF9C3] font-black flex items-center justify-center text-xs shrink-0 border-[2px] border-[#291509]">
                {msg.user_name.slice(0, 2).toUpperCase()}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-black text-sm text-[#291509]">{msg.user_name}</span>
                  <NeoBadge variant={roleBadgeVariant} className="text-[9px] py-0">
                    {msg.user_role}
                  </NeoBadge>
                  <span className="text-[11px] text-[#78350F]/70 font-mono">
                    {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {msg.is_pinned && (
                    <span className="text-[10px] font-bold text-[#F59E0B] flex items-center gap-0.5">
                      <Pin className="w-3 h-3 fill-[#F59E0B]" /> Pinned
                    </span>
                  )}
                </div>

                {/* Content */}
                <div className="text-sm text-[#291509] mt-1 whitespace-pre-wrap font-medium leading-relaxed">
                  {msg.content}
                </div>

                {/* Attachments preview */}
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {msg.attachments.map((att, i) => {
                      const isImg = att.type?.startsWith('image/') || /\.(jpg|png|webp|jpeg)$/i.test(att.name);
                      return (
                        <a
                          key={i}
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2 p-2 bg-[#FEF9C3] border-[2px] border-[#291509] rounded-[2px] hover:bg-[#FDE047] transition-all text-xs font-bold text-[#291509]"
                        >
                          {isImg ? <ImageIcon className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                          <span className="truncate max-w-[150px]">{att.name}</span>
                          <Download className="w-3.5 h-3.5 ml-1 text-[#78350F]" />
                        </a>
                      );
                    })}
                  </div>
                )}

                {/* Reactions */}
                <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                  {Object.entries(msg.reactions || {}).map(([emoji, users]) => {
                    const hasReacted = users.includes(currentUserId);
                    return (
                      <button
                        key={emoji}
                        onClick={() => toggleReaction(msg.id, emoji)}
                        className={`px-2 py-0.5 text-xs rounded border border-[#291509] flex items-center gap-1 font-bold ${
                          hasReacted ? 'bg-[#FDE047]' : 'bg-[#FFFBEB] hover:bg-[#FEF9C3]'
                        }`}
                      >
                        <span>{emoji}</span>
                        <span className="text-[10px]">{users.length}</span>
                      </button>
                    );
                  })}

                  {/* Reaction quick picks on hover */}
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 ml-2">
                    {['👍', '🔥', '💡', '🚀', '❤️'].map((em) => (
                      <button
                        key={em}
                        onClick={() => toggleReaction(msg.id, em)}
                        className="p-1 hover:bg-[#FEF9C3] rounded text-xs"
                      >
                        {em}
                      </button>
                    ))}
                    {isMentorOrAdmin && (
                      <button
                        onClick={() => togglePin(msg.id, msg.is_pinned)}
                        title={msg.is_pinned ? 'Unpin message' : 'Pin message'}
                        className="p-1 text-[#78350F] hover:text-[#291509] ml-1"
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Composer Area */}
      <div className="p-4 border-t-[3px] border-[#291509] bg-[#FEF9C3] shrink-0">
        {!canPost ? (
          <div className="p-3 bg-[#FFFBEB] border-[2px] border-[#291509] rounded text-center text-xs font-bold text-[#78350F] flex items-center justify-center gap-2">
            <Lock className="w-4 h-4" /> Only mentors and administrators can post in #{channelName}
          </div>
        ) : (
          <form onSubmit={handleSendMessage} className="space-y-2">
            {/* Attached files preview */}
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {attachments.map((att, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FFFBEB] border-[2px] border-[#291509] rounded text-xs font-bold text-[#291509]"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#78350F]" />
                    {att.name}
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                      className="ml-1 text-[#DC2626] font-black"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 bg-[#FFFBEB] border-[3px] border-[#291509] rounded-[2px] p-2">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                title="Attach file (PDF, image, code)"
                className="p-1.5 hover:bg-[#FEF9C3] rounded text-[#78350F] hover:text-[#291509]"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <input
                type="text"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={`Message #${channelName}...`}
                className="flex-1 bg-transparent text-[#291509] font-medium text-sm outline-none placeholder:text-[#78350F]/50"
              />

              <button
                type="submit"
                disabled={(!content.trim() && attachments.length === 0) || sending || uploading}
                className="px-3.5 py-1.5 bg-[#FDE047] text-[#291509] font-black text-xs uppercase tracking-wider border-[2px] border-[#291509] rounded active:translate-x-[1px] active:translate-y-[1px] disabled:opacity-50 flex items-center gap-1"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
