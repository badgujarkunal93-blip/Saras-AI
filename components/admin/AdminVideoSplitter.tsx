'use client';

import {validTrims} from '@/lib/segments';
import React, { useState } from 'react';
import { Upload, Sparkles, Check, Edit2, Clock, HelpCircle, Layers, Send } from 'lucide-react';
import {
  NEO_BORDER,
  NEO_SHADOW,
  NEO_SHADOW_SM,
  NeoButton,
  NeoCard,
  NeoInput,
  NeoBadge,
} from '@/components/ui/NeoBrutalPrimitives';

interface Room {
  id: string;
  code: string;
  title: string;
}

interface EditableQuiz {
  question_text: string;
  options: string[];
  correct_index: number;
  correct_answer: string;
  explanation: string;
  time_limit_sec: number;
  points: number;
}

interface EditableSegment {
  segment_index: number;
  title: string;
  start_sec: number;
  end_sec: number;
  summary: string;
  quiz: EditableQuiz;
}

interface AdminVideoSplitterProps {
  rooms: Room[];
  onModulePublished: () => void;
}

export function AdminVideoSplitter({ rooms, onModulePublished }: AdminVideoSplitterProps) {
  const [selectedRoomId, setSelectedRoomId] = useState<string>(rooms[0]?.id || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [durationSeconds, setDurationSeconds] = useState(900);
  const [transcript,setTranscript]=useState('');
  const [moduleDeadline, setModuleDeadline] = useState('');
  const [assignmentPrompt, setAssignmentPrompt] = useState('');
  const [assignmentDeadline, setAssignmentDeadline] = useState('');

  const [isUploading, setIsUploading] = useState(false);
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Editable Preview State
  const [segments, setSegments] = useState<EditableSegment[]>([]);

  // Video File Upload Handler
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setError(null);
    setFeedback('Uploading video file to server...');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');

      setSegments([]);
      setVideoUrl(data.url);
      const preview=document.createElement('video');
      const url=URL.createObjectURL(file);
      try {
        preview.preload='metadata';
        const duration=await new Promise<number>((resolve)=>{
          const timeout=window.setTimeout(()=>resolve(0),5000);
          preview.onloadedmetadata=()=>{clearTimeout(timeout);resolve(preview.duration)};
          preview.onerror=()=>{clearTimeout(timeout);resolve(0)};
          preview.src=url;
        });
        setDurationSeconds(Number.isFinite(duration)?Math.ceil(duration):0);
      } finally {
        URL.revokeObjectURL(url);
      }
      if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ''));
      setFeedback(`Video uploaded successfully (${(data.sizeBytes / 1024 / 1024).toFixed(1)} MB)`);
    } catch (err: any) {
      setError(err.message);
      setFeedback(null);
    } finally {
      setIsUploading(false);
    }
  };

  // Run AI Video Processing (Gemini SDK / Groq)
  const handleRunAISplit = async () => {
    if (!title.trim()) {
      setError('Module title is required for AI video processing');
      return;
    }

    setIsProcessingAI(true);
    setError(null);
    setFeedback('Running Saras AI video segmentation & grounded MCQ synthesis...');

    try {
      const res = await fetch('/api/ai/process-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description,
          videoUrl,
          durationSeconds,
          transcript,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI processing failed');

      setSegments(data.segments || []);
      if (data.assignment_prompt && !assignmentPrompt) {
        setAssignmentPrompt(data.assignment_prompt);
      }
      setFeedback(data.fallback
        ? 'Local time split ready. The quiz and assignment are templates. Edit them before publishing.'
        : 'AI split ready. Review the timestamps and questions before publishing.');
    } catch (err: any) {
      setError(err.message);
      setFeedback(null);
    } finally {
      setIsProcessingAI(false);
    }
  };

  // Update specific segment
  const updateSegment = (index: number, field: string, value: any) => {
    setSegments((prev) =>
      prev.map((s, i) => (i === index ? { ...s, [field]: value } : s))
    );
  };

  // Update segment quiz
  const updateSegmentQuiz = (index: number, field: string, value: any) => {
    setSegments((prev) =>
      prev.map((s, i) =>
        i === index ? { ...s, quiz: { ...s.quiz, [field]: value } } : s
      )
    );
  };

  // Update segment quiz option
  const updateQuizOption = (segIndex: number, optIndex: number, value: string) => {
    setSegments((prev) =>
      prev.map((s, i) => {
        if (i !== segIndex) return s;
        const newOpts = [...s.quiz.options];
        newOpts[optIndex] = value;
        return {
          ...s,
          quiz: {
            ...s.quiz,
            options: newOpts,
            correct_answer: s.quiz.correct_index === optIndex ? value : s.quiz.correct_answer,
          },
        };
      })
    );
  };

  // Publish Module
  const handlePublishModule = async () => {
    if (!selectedRoomId || !title.trim() || !videoUrl || !moduleDeadline) {
      setError('Room, Title, Video URL, and Completion Deadline are required.');
      return;
    }

    if (!validTrims(segments,durationSeconds)){
      setError('Use whole seconds within the video. Each segment must end after it starts and before or at the next start.');
      return;
    }
    setIsPublishing(true);
    setError(null);

    try {
      const res = await fetch('/api/modules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: selectedRoomId,
          title: title.trim(),
          description,
          videoUrl: videoUrl.trim(),
          durationSeconds,
          deadlineAt: moduleDeadline,
          assignmentPrompt: assignmentPrompt.trim(),
          assignmentDeadlineAt: assignmentDeadline || moduleDeadline,
          segments,
          isPublished: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to publish module');

      setFeedback('Module published successfully to student workspace!');
      setSegments([]);
      setTitle('');
      setVideoUrl('');
      setTranscript('');
      setDurationSeconds(900);
      setDescription('');
      onModulePublished();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Configuration Card */}
      <NeoCard variant="surface" elevation="md">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="w-5 h-5 text-[#78350F]" />
          <h3 className="text-base font-black uppercase tracking-tight font-display text-[#291509]">
            AI Video Splitter & Module Builder
          </h3>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-[#DC2626]/15 border-[2px] border-[#DC2626] text-[#DC2626] text-xs font-bold rounded-[2px]">
            {error}
          </div>
        )}

        {feedback && (
          <div className="mb-4 p-3 bg-[#16A34A]/15 border-[2px] border-[#16A34A] text-[#16A34A] text-xs font-bold rounded-[2px]">
            {feedback}
          </div>
        )}

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-black uppercase tracking-wider text-[#291509] font-display">
                Select Room
              </label>
              <select
                value={selectedRoomId}
                onChange={(e) => setSelectedRoomId(e.target.value)}
                className={`w-full mt-1 ${NEO_BORDER} bg-[#FFFBEB] px-3.5 py-2 text-sm text-[#291509] font-bold rounded-[2px]`}
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} — {r.title}
                  </option>
                ))}
              </select>
            </div>

            <NeoInput
              label="Module Title"
              placeholder="e.g. Neural Networks: Loss Functions & Backprop"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />

            <NeoInput
              label="Video duration (seconds)"
              type="number"
              min="1"
              disabled={isUploading || isProcessingAI}
              value={durationSeconds}
              onChange={(e) => {setDurationSeconds(Number(e.target.value));setSegments([])}}
            />
          </div>

          {/* Video Injection: Upload or Paste URL */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="text-xs font-black uppercase tracking-wider text-[#291509] font-display">
                Option A: Direct Video Upload (MP4/WebM)
              </label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  disabled={isUploading || isProcessingAI}
                  onChange={handleFileUpload}
                  className="text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded-[2px] file:border-[2px] file:border-[#291509] file:text-xs file:font-black file:bg-[#FDE047] file:text-[#291509] file:cursor-pointer"
                />
                {isUploading && <span className="text-xs font-bold text-[#78350F]">Uploading...</span>}
              </div>
            </div>

            <NeoInput
              label="Option B: Direct Video URL or YouTube"
              placeholder="e.g. /uploads/vid_123.mp4 or https://storage.googleapis.com/...mp4"
              value={videoUrl}
              disabled={isUploading || isProcessingAI}
              onChange={(e) => {setVideoUrl(e.target.value);setSegments([])}}
            />
          </div>

          <label className="block text-xs font-bold text-[#291509]">
            Optional transcript for AI splitting (include timestamps)
            <textarea className="mt-1 w-full rounded-lg border p-3" rows={3}
              value={transcript} onChange={e=>setTranscript(e.target.value)} />
          </label>

          {/* Deadlines */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <NeoInput
              label="Module Completion Deadline"
              type="datetime-local"
              value={moduleDeadline}
              onChange={(e) => setModuleDeadline(e.target.value)}
              required
            />
            <NeoInput
              label="Hands-On Assignment Deadline"
              type="datetime-local"
              value={assignmentDeadline}
              onChange={(e) => setAssignmentDeadline(e.target.value)}
            />
          </div>

          {/* Practical Assignment Prompt */}
          <div>
            <label className="text-xs font-black uppercase tracking-wider text-[#291509] font-display">
              Daily Hands-On Assignment Prompt
            </label>
            <textarea
              rows={2}
              value={assignmentPrompt}
              onChange={(e) => setAssignmentPrompt(e.target.value)}
              placeholder="Detail deliverables: e.g. Implement categorical cross-entropy in PyTorch from scratch. Commit to GitHub and provide repo link."
              className={`w-full mt-1 ${NEO_BORDER} bg-[#FFFBEB] p-3 text-sm text-[#291509] font-medium rounded-[2px]`}
            />
          </div>

          {/* AI Process Video Action Button */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#291509]/20">
            <span className="text-xs font-bold text-[#78350F]">
              Splits into ~3-min segments & generates 4-option checkpoint MCQs
            </span>

            <NeoButton
              variant="amber"
              size="sm"
              disabled={isUploading || isProcessingAI || !title || durationSeconds<1}
              onClick={handleRunAISplit}
            >
              <Sparkles className="w-4 h-4" />
              {isProcessingAI ? 'Analyzing & Splitting...' : 'Run Saras AI Auto-Splitting'}
            </NeoButton>
          </div>
        </div>
      </NeoCard>

      {/* Editable Preview UI */}
      {segments.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black uppercase tracking-wider text-[#291509] font-display flex items-center gap-2">
              <Edit2 className="w-4 h-4 text-[#78350F]" />
              Generated Segments & Checkpoints ({segments.length})
            </h4>

            <NeoButton
              variant="primary"
              size="md"
              disabled={isPublishing || isProcessingAI || isUploading}
              onClick={handlePublishModule}
            >
              <Send className="w-4 h-4" />
              {isPublishing ? 'Publishing...' : 'Approve & Publish Module'}
            </NeoButton>
          </div>

          <div className="space-y-4">
            {segments.map((seg, sIdx) => (
              <div
                key={sIdx}
                className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} p-5 rounded-[2px] space-y-3`}
              >
                {/* Segment Meta */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#291509]/20 pb-3">
                  <div className="flex items-center gap-2">
                    <NeoBadge variant="amber">Segment {sIdx + 1}</NeoBadge>
                    <input
                      value={seg.title}
                      onChange={(e) => updateSegment(sIdx, 'title', e.target.value)}
                      className="font-black text-sm text-[#291509] bg-transparent border-b border-[#291509] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2 text-xs font-mono font-bold">
                    <span>Start:</span>
                    <input
                      type="number"
                      value={seg.start_sec}
                      onChange={(e) => updateSegment(sIdx, 'start_sec', Number(e.target.value))}
                      className="w-16 px-1.5 py-0.5 border border-[#291509] bg-[#FEF9C3]"
                    />
                    <span>s — End:</span>
                    <input
                      type="number"
                      value={seg.end_sec}
                      onChange={(e) => updateSegment(sIdx, 'end_sec', Number(e.target.value))}
                      className="w-16 px-1.5 py-0.5 border border-[#291509] bg-[#FEF9C3]"
                    />
                    <span>s</span>
                  </div>
                </div>

                {/* Segment Summary */}
                <textarea
                  rows={2}
                  value={seg.summary}
                  onChange={(e) => updateSegment(sIdx, 'summary', e.target.value)}
                  placeholder="Segment summary"
                  className="w-full text-xs font-medium text-[#78350F] bg-[#FEF9C3]/60 p-2 border border-[#291509]/30 rounded-[2px]"
                />

                {/* Checkpoint Quiz Question */}
                <div className="bg-[#FEF9C3] p-3 border border-[#291509] rounded-[2px] space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-black uppercase text-[#291509]">
                    <HelpCircle className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>30-Second Checkpoint MCQ</span>
                  </div>

                  <input
                    value={seg.quiz.question_text}
                    onChange={(e) => updateSegmentQuiz(sIdx, 'question_text', e.target.value)}
                    placeholder="Checkpoint question"
                    className="w-full text-xs font-bold text-[#291509] bg-white p-2 border border-[#291509]"
                  />

                  {/* 4 Options Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {seg.quiz.options.map((opt, oIdx) => (
                      <div
                        key={oIdx}
                        className={`flex items-center gap-2 p-1.5 border border-[#291509] rounded-[2px] ${
                          seg.quiz.correct_index === oIdx ? 'bg-[#16A34A]/20' : 'bg-white'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`correct_${sIdx}`}
                          checked={seg.quiz.correct_index === oIdx}
                          onChange={() => {
                            updateSegmentQuiz(sIdx, 'correct_index', oIdx);
                            updateSegmentQuiz(sIdx, 'correct_answer', opt);
                          }}
                          className="accent-[#16A34A] cursor-pointer"
                        />
                        <input
                          value={opt}
                          onChange={(e) => updateQuizOption(sIdx, oIdx, e.target.value)}
                          className="w-full text-xs bg-transparent focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
