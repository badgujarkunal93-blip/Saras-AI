'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import NextLink from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Layers,
  Award,
  Lock,
  Send,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import {
  NEO_BORDER,
  NEO_SHADOW,
  NEO_SHADOW_SM,
  NeoButton,
  NeoCard,
  NeoInput,
  NeoBadge,
} from '@/components/ui/NeoBrutalPrimitives';
import { LockedProctorPlayer, SegmentMarker } from '@/components/player/LockedProctorPlayer';
import { MediaPipeProctor } from '@/components/proctor/MediaPipeProctor';
import { CheckpointQuizModal, CheckpointQuizData } from '@/components/proctor/CheckpointQuizModal';

export default function ProctoredLearnPage() {
  const params = useParams();
  const router = useRouter();
  const moduleId = params?.moduleId as string;

  const [moduleData, setModuleData] = useState<any | null>(null);
  const [progress, setProgress] = useState<any | null>(null);
  const [submission, setSubmission] = useState<any | null>(null);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);

  // Proctoring States
  const [isFacePresent, setIsFacePresent] = useState<boolean>(true);
  const [activeSegmentIndex, setActiveSegmentIndex] = useState<number>(0);
  const [maxWatchedSec, setMaxWatchedSec] = useState<number>(0);
  const [focusIntegrityScore, setFocusIntegrityScore] = useState<number>(100);
  const [totalFlags, setTotalFlags] = useState<number>(0);

  // Active Quiz Modal
  const [activeQuiz, setActiveQuiz] = useState<{
    quiz: CheckpointQuizData;
    segment: SegmentMarker;
    index: number;
  } | null>(null);
  const [rewindSignal, setRewindSignal] = useState<{ sec: number; nonce: number } | null>(null);

  // Assignment Submission State
  const [assignmentUrl, setAssignmentUrl] = useState('');
  const [assignmentNotes, setAssignmentNotes] = useState('');
  const [isSubmittingAssignment, setIsSubmittingAssignment] = useState(false);
  const [submissionFeedback, setSubmissionFeedback] = useState<string | null>(null);

  const heartbeatTimerRef = useRef<NodeJS.Timeout | null>(null);
  const currentVideoTimeRef = useRef<number>(0);

  // Initialize server-authoritative playback session
  useEffect(() => {
    async function initSession() {
      try {
        const res = await fetch('/api/proctor/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ moduleId }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.sessionId) setSessionId(data.sessionId);
        }
      } catch (err) {
        console.warn('Playback session init error:', err);
      }
    }
    if (moduleId) initSession();
  }, [moduleId]);

  // Fetch module and progress data
  const loadModuleData = useCallback(async () => {
    try {
      const res = await fetch(`/api/modules/${moduleId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load module');

      setModuleData(data.module);
      setProgress(data.progress);
      if (data.submission) setSubmission(data.submission);

      if (data.progress) {
        setActiveSegmentIndex(data.progress.current_segment_index || 0);
        setMaxWatchedSec(data.progress.max_watched_sec || 0);
        setFocusIntegrityScore(data.progress.focus_integrity_score ?? 100);
        setTotalFlags(data.progress.total_flags ?? 0);
      }
    } catch (err: any) {
      console.warn('Load module error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [moduleId]);

  useEffect(() => {
    loadModuleData();
  }, [loadModuleData]);

  // Fallback Playback Heartbeat only when sessionId is not yet active
  useEffect(() => {
    if (sessionId) return;
    heartbeatTimerRef.current = setInterval(async () => {
      try {
        const res = await fetch('/api/proctor/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            moduleId,
            currentTimestampSec: currentVideoTimeRef.current,
            playbackState: isFacePresent ? 'playing' : 'paused',
            faceDetected: isFacePresent,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          if (typeof data.max_watched_sec === 'number') setMaxWatchedSec(data.max_watched_sec);
          if (typeof data.focus_integrity_score === 'number') {
            setFocusIntegrityScore(data.focus_integrity_score);
          }
        }
      } catch (err) {
        console.warn('Heartbeat error:', err);
      }
    }, 6000);

    return () => {
      if (heartbeatTimerRef.current) clearInterval(heartbeatTimerRef.current);
    };
  }, [moduleId, isFacePresent, sessionId]);

  // Anti-Cheat: Listeners for Visibility Change (Tab Switch), Window Blur, and Copy-Paste
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.hidden) {
        try {
          await fetch('/api/proctor/flags', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              moduleId,
              flagType: 'TAB_SWITCH',
              videoTimestampSec: currentVideoTimeRef.current,
              details: 'Student switched tabs or minimized proctored window',
            }),
          });
          setTotalFlags((prev) => prev + 1);
        } catch (e) {}
      }
    };

    const handleWindowBlur = async () => {
      try {
        await fetch('/api/proctor/flags', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            moduleId,
            flagType: 'TAB_SWITCH',
            videoTimestampSec: currentVideoTimeRef.current,
            details: 'Browser window lost focus',
          }),
        });
        setTotalFlags((prev) => prev + 1);
      } catch (e) {}
    };

    const handleCopyPaste = async (e: ClipboardEvent) => {
      // If quiz modal is open, log copy/paste violation
      if (activeQuiz) {
        e.preventDefault();
        try {
          await fetch('/api/proctor/flags', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              moduleId,
              flagType: 'COPY_PASTE',
              videoTimestampSec: currentVideoTimeRef.current,
              details: 'Copy/paste attempt intercepted during active checkpoint quiz',
            }),
          });
          setTotalFlags((prev) => prev + 1);
        } catch (err) {}
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('copy', handleCopyPaste);
    document.addEventListener('paste', handleCopyPaste);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('copy', handleCopyPaste);
      document.removeEventListener('paste', handleCopyPaste);
    };
  }, [moduleId, activeQuiz]);

  // Video Event Handlers
  const handleSeekAttempt = async (attemptedSec: number, maxAllowedSec: number) => {
    try {
      await fetch('/api/proctor/flags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moduleId,
          flagType: 'SEEK_ATTEMPT',
          videoTimestampSec: attemptedSec,
          details: `Seeking ahead attempted: jumped to ${attemptedSec}s while max allowed was ${maxAllowedSec}s`,
        }),
      });
      setTotalFlags((prev) => prev + 1);
    } catch (e) {}
  };

  const handleSpeedTamper = async (attemptedRate: number) => {
    try {
      await fetch('/api/proctor/flags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moduleId,
          flagType: 'SPEED_TAMPER',
          videoTimestampSec: currentVideoTimeRef.current,
          details: `Attempted to change video playbackRate to ${attemptedRate}x (locked at 1.0x)`,
        }),
      });
      setTotalFlags((prev) => prev + 1);
    } catch (e) {}
  };

  // Reached Segment Boundary -> Open Checkpoint Quiz Gate
  const handleSegmentBoundary = (seg: SegmentMarker) => {
    const rawSeg = moduleData?.segments?.[seg.segment_index];
    if (rawSeg && rawSeg.quizzes && rawSeg.quizzes.length > 0) {
      const q = rawSeg.quizzes[0];
      setActiveQuiz({
        quiz: {
          id: q.id,
          question_text: q.question_text,
          options: q.options,
          time_limit_sec: q.time_limit_sec || 30,
          points: q.points || 10,
        },
        segment: seg,
        index: seg.segment_index,
      });
    } else {
      // If no quiz attached, advance to next segment
      if (activeSegmentIndex < (moduleData?.segments?.length || 1) - 1) {
        setActiveSegmentIndex((prev) => prev + 1);
      }
    }
  };

  // Checkpoint Quiz Passed Handler
  const handleQuizPassed = async (pointsAwarded: number) => {
    setActiveQuiz(null);
    loadModuleData();
    if (activeSegmentIndex < (moduleData?.segments?.length || 1) - 1) {
      setActiveSegmentIndex((prev) => prev + 1);
    } else if (sessionId) {
      // Completed final segment checkpoint! Trigger server-authoritative completion
      try {
        const res = await fetch('/api/proctor/complete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId }),
        });
        if (res.ok) {
          const result = await res.json();
          if (result.pointsEarned > 0) {
            setSubmissionFeedback(result.message);
          }
        }
      } catch (err) {
        console.warn('Completion error:', err);
      }
      loadModuleData();
    }
  };

  // Checkpoint Quiz Failed Handler -> Micro-Rewind Penalty
  const handleQuizFailedAndRewind = (rewindSec: number, reason: string) => {
    setActiveQuiz(null);
    currentVideoTimeRef.current = rewindSec;
    setRewindSignal({ sec: rewindSec, nonce: Date.now() });
    setSubmissionFeedback(reason);
  };

  // Submit Hands-On Assignment
  const handleSubmitAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignmentUrl.trim()) return;

    setIsSubmittingAssignment(true);
    setSubmissionFeedback(null);

    try {
      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moduleId,
          submissionUrl: assignmentUrl.trim(),
          notes: assignmentNotes.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed');

      setSubmission(data.submission);
      setSubmissionFeedback(data.message || 'Assignment submitted successfully!');
      setAssignmentUrl('');
      setAssignmentNotes('');
    } catch (err: any) {
      setSubmissionFeedback(`Error: ${err.message}`);
    } finally {
      setIsSubmittingAssignment(false);
    }
  };

  if (isLoading) {
    return (
      <main className="min-h-screen bg-[#FEF9C3] flex items-center justify-center p-6 text-sm font-black text-[#78350F]">
        Initializing proctored workspace & vision models...
      </main>
    );
  }

  if (!moduleData) {
    return (
      <main className="min-h-screen bg-[#FEF9C3] flex items-center justify-center p-6">
        <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-6 max-w-md text-center space-y-4`}>
          <h2 className="text-xl font-black text-[#DC2626]">Module Not Found</h2>
          <NextLink href="/dashboard">
            <NeoButton variant="amber" size="sm">Back to Dashboard</NeoButton>
          </NextLink>
        </div>
      </main>
    );
  }

  const completedSegmentsList: string[] = progress?.completed_segments || [];
  const segments: SegmentMarker[] = moduleData.segments.map((s: any) => ({
    id: s.id,
    segment_index: s.segment_index,
    title: s.title,
    start_sec: s.start_sec,
    end_sec: s.end_sec,
    isCompleted: completedSegmentsList.includes(s.id),
  }));

  const allSegmentsCompleted =
    segments.length > 0 && segments.every((s) => s.isCompleted);

  return (
    <main className="min-h-screen bg-[#FEF9C3] text-[#291509] p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-[#291509] pb-3">
          <NextLink
            href={moduleData.room ? `/room/${moduleData.room.code}` : '/dashboard'}
            className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider font-display text-[#291509] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Room Curriculum</span>
          </NextLink>

          <div className="flex items-center gap-2">
            <NeoBadge variant="amber">Proctored Session</NeoBadge>
            {moduleData.room && (
              <span className="font-mono font-bold text-xs bg-[#291509] text-[#FEF9C3] px-2 py-0.5 border border-[#291509]">
                {moduleData.room.code}
              </span>
            )}
          </div>
        </div>

        {/* 70/30 SPLIT PROCTORED LEARNING WORKSPACE */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN (70% — 8 cols): Locked Video Player & Curriculum Tabs */}
          <div className="lg:col-span-8 space-y-6">
            {/* Locked Video Player */}
            <LockedProctorPlayer
              videoUrl={moduleData.video_url}
              segments={segments}
              activeSegmentIndex={activeSegmentIndex}
              maxWatchedSec={maxWatchedSec}
              isFacePresent={isFacePresent}
              sessionId={sessionId}
              rewindSignal={rewindSignal}
              onHeartbeatSync={(hb) => {
                if (typeof hb.maxWatchedSec === 'number') setMaxWatchedSec(hb.maxWatchedSec);
                if (typeof hb.focusIntegrityScore === 'number') {
                  setFocusIntegrityScore(hb.focusIntegrityScore);
                }
              }}
              onSegmentBoundaryReached={handleSegmentBoundary}
              onSeekAttempt={handleSeekAttempt}
              onSpeedTamper={handleSpeedTamper}
              onTimeUpdate={(t) => {
                currentVideoTimeRef.current = t;
              }}
              onRestartPlayback={() => {
                setActiveSegmentIndex(0);
                setMaxWatchedSec(0);
              }}
            />

            {/* Module Overview Details */}
            <NeoCard variant="surface" elevation="md">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#291509]/20 pb-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-black uppercase text-[#291509] font-display">
                    {moduleData.title}
                  </h1>
                  <p className="text-xs text-[#78350F] font-semibold mt-1">
                    {moduleData.description}
                  </p>
                </div>
                <div className="shrink-0">
                  <NeoBadge variant="brown">
                    {segments.length} Checkpoint Quizzes
                  </NeoBadge>
                </div>
              </div>

              {/* Sequential Curriculum Breakdown */}
              <div className="mt-4 space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-[#291509] font-display">
                  Syllabus & Segment Gates
                </h4>
                <div className="space-y-2">
                  {segments.map((seg, idx) => {
                    const isCurrent = idx === activeSegmentIndex;
                    const isDone = seg.isCompleted;

                    return (
                      <div
                        key={seg.id}
                        className={`p-3 border-[2px] border-[#291509] rounded-[2px] flex items-center justify-between gap-3 ${
                          isDone
                            ? 'bg-[#16A34A]/10 text-[#291509]'
                            : isCurrent
                            ? 'bg-[#FDE047] text-[#291509] font-bold shadow-[2px_2px_0px_#291509]'
                            : 'bg-[#FEF9C3]/50 text-[#78350F]/70'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {isDone ? (
                            <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                          ) : (
                            <Lock className="w-4 h-4 text-[#78350F] shrink-0" />
                          )}
                          <span className="text-xs font-extrabold uppercase font-display">
                            Part {idx + 1}: {seg.title}
                          </span>
                        </div>

                        <div className="text-xs font-mono font-bold">
                          {Math.floor(seg.start_sec / 60)}:{(seg.start_sec % 60).toString().padStart(2, '0')} -{' '}
                          {Math.floor(seg.end_sec / 60)}:{(seg.end_sec % 60).toString().padStart(2, '0')}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </NeoCard>

            {/* Daily Hands-On Assignment Card */}
            <NeoCard variant="surface" elevation="md">
              <div className="flex items-center justify-between gap-2 border-b border-[#291509]/20 pb-3">
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#F59E0B]" />
                  <h3 className="text-base font-black uppercase font-display text-[#291509]">
                    Daily Practical Assignment
                  </h3>
                </div>
                <span className="text-xs font-bold text-[#78350F]">
                  Due: {new Date(moduleData.assignment_deadline_at).toLocaleDateString()}
                </span>
              </div>

              <div className="mt-4 space-y-4">
                <div className="p-4 bg-[#FEF9C3] border-[2px] border-[#291509] rounded-[2px] text-xs font-medium text-[#291509] leading-relaxed whitespace-pre-wrap">
                  {moduleData.assignment_prompt || 'Complete the assignment prompt provided by the mentor.'}
                </div>

                {/* Submission Form / Gate */}
                {submission ? (
                  <div className="p-4 bg-[#16A34A]/15 border-[2px] border-[#16A34A] rounded-[2px] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-xs uppercase text-[#16A34A] flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> Assignment Submitted
                      </span>
                      {submission.is_late ? (
                        <NeoBadge variant="danger">Late Submission</NeoBadge>
                      ) : (
                        <NeoBadge variant="success">On-Time</NeoBadge>
                      )}
                    </div>
                    <p className="text-xs font-bold text-[#291509]">
                      URL:{' '}
                      <a
                        href={submission.submission_url}
                        target="_blank"
                        rel="noreferrer"
                        className="underline text-[#78350F]"
                      >
                        {submission.submission_url}
                      </a>
                    </p>
                    <p className="text-[11px] text-[#78350F] font-mono">
                      Timestamp: {new Date(submission.submitted_at).toLocaleString()}
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitAssignment} className="space-y-3">
                    {!allSegmentsCompleted && (
                      <div className="p-3 bg-[#F59E0B]/20 border border-[#291509] text-xs font-bold text-[#78350F] rounded-[2px] flex items-center gap-2">
                        <Lock className="w-4 h-4 shrink-0 text-[#291509]" />
                        <span>
                          Assignment submission unlocks once you watch all video segments and pass checkpoint quizzes.
                        </span>
                      </div>
                    )}

                    <NeoInput
                      label="Repository or Build URL"
                      placeholder="e.g. https://github.com/username/project or https://itch.io/build"
                      value={assignmentUrl}
                      onChange={(e) => setAssignmentUrl(e.target.value)}
                      disabled={!allSegmentsCompleted || isSubmittingAssignment}
                      required
                    />

                    <NeoInput
                      label="Submission Notes (Optional)"
                      placeholder="e.g. Completed PyTorch loss function; benchmark logged in README."
                      value={assignmentNotes}
                      onChange={(e) => setAssignmentNotes(e.target.value)}
                      disabled={!allSegmentsCompleted || isSubmittingAssignment}
                    />

                    {submissionFeedback && (
                      <p className="text-xs font-bold text-[#78350F]">{submissionFeedback}</p>
                    )}

                    <NeoButton
                      variant="amber"
                      size="sm"
                      type="submit"
                      disabled={!allSegmentsCompleted || isSubmittingAssignment || !assignmentUrl}
                    >
                      <Send className="w-4 h-4" />
                      {isSubmittingAssignment ? 'Submitting...' : 'Submit Daily Assignment'}
                    </NeoButton>
                  </form>
                )}
              </div>
            </NeoCard>
          </div>

          {/* RIGHT COLUMN (30% — 4 cols): Persistent Webcam & Proctor Status HUD */}
          <div className="lg:col-span-4 space-y-6">
            {/* MediaPipe Webcam Monitor */}
            <MediaPipeProctor
              moduleId={moduleId}
              sessionId={sessionId}
              onFacePresenceChange={setIsFacePresent}
              onFlagLogged={(flag) => setTotalFlags((prev) => prev + 1)}
              onRestartTriggered={() => {
                setActiveSegmentIndex(0);
                setMaxWatchedSec(0);
              }}
            />

            {/* Focus & Anti-Cheat HUD Card */}
            <NeoCard variant="surface" elevation="md">
              <div className="flex items-center gap-2 mb-3 border-b border-[#291509]/20 pb-2">
                <ShieldCheck className="w-5 h-5 text-[#78350F]" />
                <h3 className="text-xs font-black uppercase tracking-wider font-display text-[#291509]">
                  Integrity & Anti-Cheat HUD
                </h3>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#78350F]">Focus Integrity</span>
                  <span
                    className={`font-mono font-black text-sm px-2 py-0.5 border border-[#291509] ${
                      focusIntegrityScore >= 80
                        ? 'bg-[#16A34A] text-white'
                        : focusIntegrityScore >= 60
                        ? 'bg-[#F59E0B] text-[#291509]'
                        : 'bg-[#DC2626] text-white'
                    }`}
                  >
                    {focusIntegrityScore}%
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#78350F]">Violation Flags</span>
                  <span className="font-mono font-black text-xs text-[#DC2626]">
                    {totalFlags} {totalFlags > 3 && '(Under Review)'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#78350F]">Quiz Points</span>
                  <span className="font-mono font-black text-xs text-[#291509]">
                    {progress?.quiz_points ?? 0} pts
                  </span>
                </div>

                <div className="pt-3 border-t border-[#291509]/20 space-y-1.5 text-[11px] font-semibold text-[#78350F]">
                  <p className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
                    Face must stay in camera frame (&gt;1.5s pause)
                  </p>
                  <p className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
                    Seeking forward and speed adjustments locked
                  </p>
                  <p className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
                    Tab switches & copy-paste logged in realtime
                  </p>
                  <p className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#291509]" />
                    Wrong answers trigger micro-rewind penalty
                  </p>
                </div>
              </div>
            </NeoCard>
          </div>
        </div>

        {/* 30-SECOND CHECKPOINT QUIZ MODAL */}
        {activeQuiz && (
          <CheckpointQuizModal
            quiz={activeQuiz.quiz}
            segmentTitle={activeQuiz.segment.title}
            segmentIndex={activeQuiz.index}
            moduleId={moduleId}
            onPass={handleQuizPassed}
            onFailAndRewind={handleQuizFailedAndRewind}
          />
        )}
      </div>
    </main>
  );
}
