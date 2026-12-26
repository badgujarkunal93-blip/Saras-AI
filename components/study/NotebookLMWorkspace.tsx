// components/study/NotebookLMWorkspace.tsx
'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpen,
  FileText,
  Upload,
  Plus,
  Send,
  Sparkles,
  Link as LinkIcon,
  CheckCircle,
  File,
  Trash2,
  ExternalLink,
  Edit3,
  Bookmark,
  Share2,
  Info,
  Layers,
} from 'lucide-react';
import {
  NEO_BORDER,
  NEO_BORDER_SM,
  NEO_SHADOW_SM,
  NEO_SHADOW,
  NeoBadge,
  NeoButton,
  NeoCard,
  NeoInput,
} from '@/components/ui/NeoBrutalPrimitives';

export interface StudySourceItem {
  id: string;
  title: string;
  source_type: string;
  file_url?: string | null;
  file_size?: number | null;
  status: string;
  raw_text?: string | null;
  summary?: string | null;
  created_at: string;
}

export interface CitationItem {
  source_id: string;
  source_title: string;
  excerpt: string;
  page_or_time?: string;
}

export interface StudyMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations: CitationItem[];
  created_at: string;
}

export interface StudyNoteItem {
  id: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface StudySpaceData {
  id: string;
  title: string;
  description?: string | null;
  is_shared: boolean;
  sources: StudySourceItem[];
  conversations: Array<{
    id: string;
    title: string;
    messages: StudyMessageItem[];
  }>;
  notes: StudyNoteItem[];
}

export function NotebookLMWorkspace({
  spaceId,
  currentUserId = 'student',
  currentUserName = 'Student',
}: {
  spaceId: string;
  currentUserId?: string;
  currentUserName?: string;
}) {
  const [space, setSpace] = useState<StudySpaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<StudyMessageItem[]>([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);

  // Add Source Modal
  const [isAddSourceOpen, setIsAddSourceOpen] = useState(false);
  const [sourceTab, setSourceTab] = useState<'upload' | 'text' | 'link'>('upload');
  const [textTitle, setTextTitle] = useState('');
  const [textContent, setTextContent] = useState('');
  const [sourceUploading, setSourceUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Citation Inspector Modal
  const [inspectingCitation, setInspectingCitation] = useState<CitationItem | null>(null);

  // Notes state
  const [notes, setNotes] = useState<StudyNoteItem[]>([]);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadSpace = async () => {
    try {
      const res = await fetch(`/api/study-spaces/${spaceId}`);
      if (res.ok) {
        const data = await res.json();
        setSpace(data.space);
        setNotes(data.space.notes || []);
        if (data.space.conversations?.[0]) {
          setMessages(data.space.conversations[0].messages || []);
        }
      }
    } catch (err) {
      console.error('Failed to load study space:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    loadSpace();
  }, [spaceId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleAsk = async (e?: React.FormEvent, customPrompt?: string) => {
    if (e) e.preventDefault();
    const promptToSend = customPrompt || question;
    if (!promptToSend.trim() || asking) return;

    const tempUserMsg: StudyMessageItem = {
      id: `temp_${Date.now()}`,
      role: 'user',
      content: promptToSend,
      citations: [],
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempUserMsg]);
    setQuestion('');
    setAsking(true);

    try {
      const res = await fetch(`/api/study-spaces/${spaceId}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: promptToSend }),
      });

      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== tempUserMsg.id),
          data.userMessage,
          data.assistantMessage,
        ]);
      } else {
        alert('Failed to get answer from study sources.');
      }
    } catch {
      alert('Error querying study space.');
    } finally {
      setAsking(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSourceUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch(`/api/study-spaces/${spaceId}/sources`, {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        setIsAddSourceOpen(false);
        await loadSpace();
      } else {
        const err = await res.json();
        alert(err.error || 'Upload failed');
      }
    } catch {
      alert('Failed to upload source file');
    } finally {
      setSourceUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddTextSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textTitle.trim() || !textContent.trim()) return;

    setSourceUploading(true);
    try {
      const res = await fetch(`/api/study-spaces/${spaceId}/sources`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: textTitle,
          content: textContent,
          source_type: sourceTab === 'link' ? 'url' : 'text',
        }),
      });

      if (res.ok) {
        setIsAddSourceOpen(false);
        setTextTitle('');
        setTextContent('');
        await loadSpace();
      } else {
        alert('Failed to save source');
      }
    } catch {
      alert('Error creating source');
    } finally {
      setSourceUploading(false);
    }
  };

  const handleDeleteSource = async (sourceId: string) => {
    if (!confirm('Remove this source from study space?')) return;
    try {
      await fetch(`/api/study-spaces/${spaceId}/sources?source_id=${sourceId}`, {
        method: 'DELETE',
      });
      loadSpace();
    } catch {
      // Ignore
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle.trim() || !newNoteContent.trim()) return;

    try {
      const res = await fetch(`/api/study-spaces/${spaceId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newNoteTitle,
          content: newNoteContent,
        }),
      });

      if (res.ok) {
        setIsNoteModalOpen(false);
        setNewNoteTitle('');
        setNewNoteContent('');
        loadSpace();
      }
    } catch {
      alert('Failed to save note');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full bg-[#FFFDF7] text-[#565862] font-bold">
        Loading AI Study Space...
      </div>
    );
  }

  if (!space) {
    return (
      <div className="p-8 text-center bg-[#FFFDF7] text-[#DC2626] font-bold">
        Study space not found.
      </div>
    );
  }

  return (
    <div className="flex h-full bg-[#FFFDF7] overflow-hidden">
      {/* Left Panel: Sources List */}
      <div className="w-72 lg:w-80 border-r-[3px] border-[#111218] bg-[#F5F3EC]/50 flex flex-col shrink-0">
        <div className="p-4 border-b-[3px] border-[#111218] bg-[#F5F3EC] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#111218]" />
            <span className="font-black text-xs uppercase tracking-wider text-[#111218]">
              Sources ({space.sources.length})
            </span>
          </div>
          <button
            onClick={() => setIsAddSourceOpen(true)}
            className="p-1.5 bg-[#B8FF3D] hover:bg-[#C6FF57] border-[2px] border-[#111218] rounded text-[#111218] font-black text-xs flex items-center gap-1 active:translate-x-[1px] active:translate-y-[1px]"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {space.sources.length === 0 ? (
            <div className="p-6 text-center text-xs font-bold text-[#565862] bg-[#FFFDF7] border-[2px] border-[#111218] rounded">
              <Upload className="w-8 h-8 text-[#565862] mx-auto mb-2 opacity-60" />
              Upload PDF documents, notes, or URLs to ground your AI study session.
            </div>
          ) : (
            space.sources.map((s) => (
              <div
                key={s.id}
                className="p-3 bg-[#FFFDF7] border-[2px] border-[#111218] rounded hover:bg-[#F5F3EC] transition-all group"
              >
                <div className="flex items-start justify-between gap-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-[#8ECC24] shrink-0" />
                    <span className="font-black text-xs text-[#111218] truncate">{s.title}</span>
                  </div>
                  <button
                    onClick={() => handleDeleteSource(s.id)}
                    className="opacity-0 group-hover:opacity-100 text-[#DC2626] hover:text-[#B91C1C] p-0.5"
                    title="Remove source"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="mt-1 flex items-center gap-2 text-[10px] font-bold text-[#565862]">
                  <span className="uppercase px-1 bg-[#F5F3EC] border border-[#111218] rounded">
                    {s.source_type}
                  </span>
                  <span>{new Date(s.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                </div>
                {s.summary && (
                  <p className="text-[11px] text-[#565862] line-clamp-2 mt-1.5 font-medium">
                    {s.summary}
                  </p>
                )}
              </div>
            ))
          )}
        </div>

        {/* Study Studio Quick Prompts */}
        <div className="p-3 border-t-[3px] border-[#111218] bg-[#F5F3EC]">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#565862] block mb-2">
            Study Prompts
          </span>
          <div className="flex flex-col gap-1.5">
            <button
              onClick={() => handleAsk(undefined, 'Provide a comprehensive executive summary of all uploaded sources with key takeaways.')}
              className="text-left px-2.5 py-1.5 bg-[#FFFDF7] border-[2px] border-[#111218] rounded text-[11px] font-bold text-[#111218] hover:bg-[#B8FF3D] transition-all flex items-center justify-between"
            >
              <span>Summarize Sources</span>
              <Sparkles className="w-3.5 h-3.5 text-[#8ECC24]" />
            </button>
            <button
              onClick={() => handleAsk(undefined, 'Generate 5 challenging conceptual quiz questions testing understanding of these materials with answers and citations.')}
              className="text-left px-2.5 py-1.5 bg-[#FFFDF7] border-[2px] border-[#111218] rounded text-[11px] font-bold text-[#111218] hover:bg-[#B8FF3D] transition-all flex items-center justify-between"
            >
              <span>Generate Quiz Questions</span>
              <Sparkles className="w-3.5 h-3.5 text-[#8ECC24]" />
            </button>
          </div>
        </div>
      </div>

      {/* Center Panel: Grounded AI Q&A */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#FFFDF7]">
        {/* Workspace Title Bar */}
        <div className="px-5 py-3 border-b-[3px] border-[#111218] bg-[#F5F3EC] flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#8ECC24]" />
              <h2 className="font-black text-sm uppercase tracking-wider text-[#111218] font-display">
                {space.title}
              </h2>
            </div>
            {space.description && (
              <p className="text-xs text-[#565862] font-medium">{space.description}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#565862] px-2 py-0.5 bg-[#FFFDF7] border border-[#111218] rounded">
              Grounded on {space.sources.length} sources
            </span>
          </div>
        </div>

        {/* Conversation Stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="text-center py-16 px-4">
              <div className="inline-block p-4 bg-[#F5F3EC] border-[3px] border-[#111218] rounded mb-3">
                <Sparkles className="w-8 h-8 text-[#111218]" />
              </div>
              <h3 className="font-black text-lg text-[#111218]">Ask Grounded Questions</h3>
              <p className="text-xs text-[#565862] max-w-sm mx-auto mt-1 font-medium">
                Saras AI answers questions strictly from your uploaded sources and provides inline citations linking to exact source excerpts.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`p-4 rounded border-[2px] border-[#111218] ${
                  msg.role === 'user'
                    ? 'bg-[#F5F3EC] ml-auto max-w-xl'
                    : 'bg-[#FFFDF7] max-w-3xl mr-auto shadow-[3px_3px_0px_#111218]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="font-black text-xs uppercase tracking-wider text-[#111218]">
                    {msg.role === 'user' ? 'You' : 'Saras AI Notebook Tutor'}
                  </span>
                  <span className="text-[10px] text-[#565862]/70 font-mono">
                    {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>

                <div className="text-sm text-[#111218] whitespace-pre-wrap font-medium leading-relaxed font-sans">
                  {msg.content}
                </div>

                {/* Citations Pill Bar */}
                {msg.citations && msg.citations.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-[#111218]/20">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#565862] block mb-1">
                      Citations & Grounding:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {msg.citations.map((c, idx) => (
                        <button
                          key={idx}
                          onClick={() => setInspectingCitation(c)}
                          className="px-2 py-0.5 bg-[#B8FF3D] hover:bg-[#C6FF57] border border-[#111218] rounded text-[11px] font-bold text-[#111218] flex items-center gap-1 active:translate-x-[1px] active:translate-y-[1px]"
                        >
                          <Bookmark className="w-3 h-3 text-[#111218]" />
                          <span>[{idx + 1}] {c.source_title}</span>
                          {c.page_or_time && (
                            <span className="text-[9px] text-[#565862] font-mono">({c.page_or_time})</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}

          {asking && (
            <div className="p-4 bg-[#F5F3EC] border-[2px] border-[#111218] rounded max-w-sm mr-auto animate-pulse flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#8ECC24] animate-spin" />
              <span className="text-xs font-bold text-[#111218]">
                Synthesizing response from sources...
              </span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-4 border-t-[3px] border-[#111218] bg-[#F5F3EC] shrink-0">
          <form onSubmit={handleAsk} className="flex items-center gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question based on your uploaded sources..."
              className="flex-1 p-2.5 bg-[#FFFDF7] border-[3px] border-[#111218] rounded text-sm text-[#111218] font-medium outline-none focus:bg-white"
            />
            <button
              type="submit"
              disabled={!question.trim() || asking}
              className="px-4 py-2.5 bg-[#B8FF3D] text-[#111218] font-black text-xs uppercase tracking-wider border-[3px] border-[#111218] rounded shadow-[3px_3px_0px_#111218] active:translate-x-[2px] active:translate-y-[2px] disabled:opacity-50 flex items-center gap-1"
            >
              <Send className="w-4 h-4" />
              <span>Ask</span>
            </button>
          </form>
        </div>
      </div>

      {/* Right Panel: Notes Studio */}
      <div className="hidden xl:flex w-72 lg:w-80 border-l-[3px] border-[#111218] bg-[#F5F3EC]/50 flex-col shrink-0">
        <div className="p-4 border-b-[3px] border-[#111218] bg-[#F5F3EC] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Edit3 className="w-5 h-5 text-[#111218]" />
            <span className="font-black text-xs uppercase tracking-wider text-[#111218]">
              Study Notes ({notes.length})
            </span>
          </div>
          <button
            onClick={() => setIsNoteModalOpen(true)}
            className="p-1.5 bg-[#B8FF3D] hover:bg-[#C6FF57] border-[2px] border-[#111218] rounded text-[#111218] font-black text-xs flex items-center gap-1 active:translate-x-[1px] active:translate-y-[1px]"
          >
            <Plus className="w-3.5 h-3.5" /> Note
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {notes.length === 0 ? (
            <div className="p-6 text-center text-xs font-bold text-[#565862] bg-[#FFFDF7] border-[2px] border-[#111218] rounded">
              No notes saved yet. Capture insights, key equations, or revision bullets here.
            </div>
          ) : (
            notes.map((n) => (
              <div
                key={n.id}
                className="p-3 bg-[#FFFDF7] border-[2px] border-[#111218] rounded hover:bg-[#F5F3EC] transition-all"
              >
                <h4 className="font-black text-xs text-[#111218] truncate">{n.title}</h4>
                <p className="text-[11px] text-[#565862] whitespace-pre-wrap mt-1 font-medium line-clamp-4">
                  {n.content}
                </p>
                <div className="mt-2 text-[10px] text-[#565862]/70 font-mono">
                  {new Date(n.updated_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add Source Modal */}
      {isAddSourceOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111218]/60 backdrop-blur-sm animate-fade-in">
          <div className={`w-full max-w-lg bg-[#FFFDF7] ${NEO_BORDER} ${NEO_SHADOW} rounded p-6`}>
            <div className="flex items-center justify-between pb-3 border-b-[2px] border-[#111218] mb-4">
              <h3 className="font-black text-base uppercase tracking-wider text-[#111218] flex items-center gap-2">
                <Upload className="w-5 h-5 text-[#111218]" /> Add Study Source
              </h3>
              <button
                onClick={() => setIsAddSourceOpen(false)}
                className="text-[#565862] hover:text-[#111218] font-black text-lg"
              >
                ×
              </button>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-2 mb-4 border-b-[2px] border-[#111218] pb-2">
              <button
                type="button"
                onClick={() => setSourceTab('upload')}
                className={`px-3 py-1 text-xs font-black uppercase rounded border-[2px] border-[#111218] ${
                  sourceTab === 'upload' ? 'bg-[#B8FF3D]' : 'bg-[#FFFDF7]'
                }`}
              >
                Upload File (PDF/TXT)
              </button>
              <button
                type="button"
                onClick={() => setSourceTab('text')}
                className={`px-3 py-1 text-xs font-black uppercase rounded border-[2px] border-[#111218] ${
                  sourceTab === 'text' ? 'bg-[#B8FF3D]' : 'bg-[#FFFDF7]'
                }`}
              >
                Paste Text
              </button>
            </div>

            {sourceTab === 'upload' ? (
              <div className="p-8 border-[2px] border-dashed border-[#111218] bg-[#F5F3EC] rounded text-center">
                <Upload className="w-10 h-10 text-[#111218] mx-auto mb-3" />
                <p className="text-sm font-black text-[#111218] mb-1">
                  Click to select a file from your device
                </p>
                <p className="text-xs text-[#565862] font-bold mb-4">
                  TXT, MD, CSV or JSON up to 1 MB. Open Notebook Studio for PDF.
                </p>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <NeoButton
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={sourceUploading}
                >
                  {sourceUploading ? 'Processing Document...' : 'Choose File'}
                </NeoButton>
              </div>
            ) : (
              <form onSubmit={handleAddTextSource} className="space-y-3">
                <NeoInput
                  label="Source Title"
                  placeholder="e.g. Lecture 4 Notes - Backprop"
                  value={textTitle}
                  onChange={(e) => setTextTitle(e.target.value)}
                  required
                />
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-black uppercase tracking-wider text-[#111218]">
                    Content / Notes
                  </label>
                  <textarea
                    rows={6}
                    value={textContent}
                    onChange={(e) => setTextContent(e.target.value)}
                    placeholder="Paste textbook excerpt, lecture notes, or derivation..."
                    required
                    className={`p-3 bg-[#FFFDF7] ${NEO_BORDER_SM} rounded text-sm text-[#111218] font-medium outline-none`}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <NeoButton
                    type="button"
                    variant="ghost"
                    onClick={() => setIsAddSourceOpen(false)}
                  >
                    Cancel
                  </NeoButton>
                  <NeoButton type="submit" disabled={sourceUploading}>
                    {sourceUploading ? 'Saving...' : 'Add Source'}
                  </NeoButton>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Citation Inspector Modal */}
      {inspectingCitation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111218]/60 backdrop-blur-sm animate-fade-in">
          <div className={`w-full max-w-md bg-[#FFFDF7] ${NEO_BORDER} ${NEO_SHADOW} rounded p-6`}>
            <div className="flex items-center justify-between pb-3 border-b-[2px] border-[#111218] mb-3">
              <h4 className="font-black text-sm uppercase tracking-wider text-[#111218] flex items-center gap-1.5">
                <Bookmark className="w-4 h-4 text-[#8ECC24]" /> Citation Verification
              </h4>
              <button
                onClick={() => setInspectingCitation(null)}
                className="text-[#565862] hover:text-[#111218] font-black"
              >
                ×
              </button>
            </div>
            <div className="text-xs font-bold text-[#565862] mb-1">Source Document:</div>
            <div className="font-black text-sm text-[#111218] mb-3 p-2 bg-[#F5F3EC] border border-[#111218] rounded">
              {inspectingCitation.source_title}
              {inspectingCitation.page_or_time && (
                <span className="block text-[11px] font-normal text-[#565862] mt-0.5">
                  Reference: {inspectingCitation.page_or_time}
                </span>
              )}
            </div>

            <div className="text-xs font-bold text-[#565862] mb-1">Grounded Excerpt:</div>
            <blockquote className="p-3 bg-[#FFFDF7] border-l-[4px] border-[#8ECC24] border-[1px] border-[#111218] rounded text-xs text-[#111218] font-mono leading-relaxed italic">
              &quot;{inspectingCitation.excerpt}&quot;
            </blockquote>

            <div className="mt-4 flex justify-end">
              <NeoButton size="sm" onClick={() => setInspectingCitation(null)}>
                Close
              </NeoButton>
            </div>
          </div>
        </div>
      )}

      {/* Create Note Modal */}
      {isNoteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111218]/60 backdrop-blur-sm animate-fade-in">
          <div className={`w-full max-w-md bg-[#FFFDF7] ${NEO_BORDER} ${NEO_SHADOW} rounded p-6`}>
            <div className="flex items-center justify-between pb-3 border-b-[2px] border-[#111218] mb-3">
              <h4 className="font-black text-sm uppercase tracking-wider text-[#111218] flex items-center gap-1.5">
                <Edit3 className="w-4 h-4 text-[#111218]" /> Add Study Note
              </h4>
              <button
                onClick={() => setIsNoteModalOpen(false)}
                className="text-[#565862] hover:text-[#111218] font-black"
              >
                ×
              </button>
            </div>
            <form onSubmit={handleSaveNote} className="space-y-3">
              <NeoInput
                label="Note Title"
                placeholder="e.g. Cross-Entropy Derivative Formula"
                value={newNoteTitle}
                onChange={(e) => setNewNoteTitle(e.target.value)}
                required
              />
              <div className="flex flex-col gap-1">
                <label className="text-xs font-black uppercase tracking-wider text-[#111218]">
                  Note Content
                </label>
                <textarea
                  rows={5}
                  value={newNoteContent}
                  onChange={(e) => setNewNoteContent(e.target.value)}
                  placeholder="Record insights, formulas, reminders..."
                  required
                  className={`p-3 bg-[#FFFDF7] ${NEO_BORDER_SM} rounded text-sm text-[#111218] font-medium outline-none`}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <NeoButton
                  type="button"
                  variant="ghost"
                  onClick={() => setIsNoteModalOpen(false)}
                >
                  Cancel
                </NeoButton>
                <NeoButton type="submit">Save Note</NeoButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
