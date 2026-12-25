'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Clock, ShieldAlert, CheckCircle2, RotateCcw, AlertTriangle } from 'lucide-react';
import {
  NEO_BORDER,
  NEO_SHADOW,
  NEO_SHADOW_SM,
  NeoButton,
  NeoBadge,
} from '@/components/ui/NeoBrutalPrimitives';

export interface CheckpointQuizData {
  id: string;
  question_text: string;
  options: string[];
  time_limit_sec?: number;
  points?: number;
}

interface CheckpointQuizModalProps {
  quiz: CheckpointQuizData;
  segmentTitle: string;
  segmentIndex: number;
  moduleId: string;
  onPass: (pointsAwarded: number) => void;
  onFailAndRewind: (rewindSec: number, reason: string) => void;
}

export function CheckpointQuizModal({
  quiz,
  segmentTitle,
  segmentIndex,
  moduleId,
  onPass,
  onFailAndRewind,
}: CheckpointQuizModalProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(quiz.time_limit_sec || 30);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    explanation?: string;
    message?: string;
  } | null>(null);

  const startTimeRef = useRef<number>(Date.now());
  const timerSubmittedRef = useRef<boolean>(false);

  // Submit Answer to Server
  const submitAnswer = useCallback(
    async (choiceIndex: number | null) => {
      if (timerSubmittedRef.current || isSubmitting) return;
      timerSubmittedRef.current = true;
      setIsSubmitting(true);

      const elapsedMs = Date.now() - startTimeRef.current;

      try {
        const res = await fetch('/api/proctor/quiz', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            quizId: quiz.id,
            moduleId,
            selectedIndex: choiceIndex,
            timeTakenMs: elapsedMs,
          }),
        });

        const data = await res.json();

        if (res.ok && data.isCorrect) {
          setFeedback({
            isCorrect: true,
            explanation: data.explanation || 'Excellent! Correct comprehension verified.',
          });
          setTimeout(() => {
            onPass(data.pointsAwarded || 10);
          }, 2000);
        } else {
          // Wrong answer or timeout -> Micro-rewind penalty
          setFeedback({
            isCorrect: false,
            explanation: data.explanation || 'Incorrect answer.',
            message:
              data.message ||
              'Micro-rewind penalty applied: Snap back to start of segment. Re-watch and try again.',
          });
          setTimeout(() => {
            onFailAndRewind(
              data.rewindToSec || 0,
              data.message || 'Incorrect checkpoint answer'
            );
          }, 3500);
        }
      } catch (err) {
        console.error('Quiz submission error:', err);
        setFeedback({
          isCorrect: false,
          message: 'Error submitting quiz answer. Please re-try.',
        });
        setTimeout(() => onFailAndRewind(0, 'Submission network error'), 3000);
      } finally {
        setIsSubmitting(false);
      }
    },
    [quiz.id, moduleId, isSubmitting, onPass, onFailAndRewind]
  );

  // 30-Second Countdown Timer
  useEffect(() => {
    if (feedback) return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          submitAnswer(selectedIdx); // auto-submit on timeout
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [feedback, selectedIdx, submitAnswer]);

  // Anti-Cheat: Prevent copy/paste during quiz
  const handleCopyPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
  };

  const isUrgent = timeLeft <= 10;

  return (
    <div
      tabIndex={-1}
      onCopy={handleCopyPaste}
      onPaste={handleCopyPaste}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed inset-0 bg-[#291509]/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fadeIn"
    >
      <div
        className={`w-full max-w-xl ${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} rounded-[2px] overflow-hidden flex flex-col`}
      >
        {/* Header with Countdown Accent */}
        <div
          className={`px-5 py-4 border-b-[3px] border-[#291509] flex items-center justify-between ${
            isUrgent ? 'bg-[#DC2626] text-white animate-pulse' : 'bg-[#FDE047] text-[#291509]'
          }`}
        >
          <div>
            <NeoBadge variant={isUrgent ? 'danger' : 'dark'} className="text-[10px]">
              Checkpoint {segmentIndex + 1}
            </NeoBadge>
            <h3 className="text-base font-black uppercase tracking-tight font-display mt-1">
              Timed Comprehension Gate
            </h3>
          </div>

          <div
            className={`flex items-center gap-2 border-[2px] border-[#291509] px-3 py-1.5 rounded-[2px] font-mono font-black text-lg ${
              isUrgent ? 'bg-white text-[#DC2626]' : 'bg-[#FFFBEB] text-[#291509]'
            }`}
          >
            <Clock className="w-5 h-5" />
            <span>{timeLeft}s</span>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5">
          <div>
            <p className="text-xs font-bold text-[#78350F] uppercase tracking-wider font-display">
              Segment: {segmentTitle}
            </p>
            <h4 className="text-base font-extrabold text-[#291509] mt-1.5 leading-snug">
              {quiz.question_text}
            </h4>
          </div>

          {/* 4-Option Multiple Choice Grid */}
          <div className="space-y-2.5">
            {quiz.options.map((opt, idx) => {
              const isSelected = selectedIdx === idx;
              return (
                <button
                  key={idx}
                  disabled={isSubmitting || !!feedback}
                  onClick={() => setSelectedIdx(idx)}
                  className={`
                    w-full text-left p-3.5 border-[2px] border-[#291509] rounded-[2px] font-semibold text-sm transition-all duration-75 flex items-center justify-between
                    ${
                      isSelected
                        ? 'bg-[#FDE047] text-[#291509] shadow-[3px_3px_0px_#291509] translate-x-[-1px] translate-y-[-1px]'
                        : 'bg-[#FEF9C3] text-[#291509] hover:bg-[#FDE047]/60'
                    }
                    ${isSubmitting || feedback ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'}
                  `}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-[2px] border border-[#291509] bg-[#FFFBEB] flex items-center justify-center font-black font-mono text-xs">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span>{opt}</span>
                  </div>
                  {isSelected && <span className="text-xs font-black uppercase">Selected</span>}
                </button>
              );
            })}
          </div>

          {/* Feedback Display */}
          {feedback && (
            <div
              className={`p-4 border-[2px] border-[#291509] rounded-[2px] ${
                feedback.isCorrect ? 'bg-[#16A34A]/15 text-[#16A34A]' : 'bg-[#DC2626]/15 text-[#DC2626]'
              }`}
            >
              <div className="flex items-center gap-2 font-black uppercase text-sm">
                {feedback.isCorrect ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-[#16A34A]" />
                    <span>Correct Answer — Segment Unlocked (+10 pts)</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-5 h-5 text-[#DC2626]" />
                    <span>Micro-Rewind Penalty Triggered</span>
                  </>
                )}
              </div>
              <p className="text-xs text-[#291509] mt-1 font-medium leading-relaxed">
                {feedback.explanation || feedback.message}
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="bg-[#FEF9C3] px-6 py-4 border-t-[3px] border-[#291509] flex items-center justify-between">
          <span className="text-[11px] font-bold text-[#78350F] uppercase tracking-wider">
            No AI assistant permitted during checkpoint
          </span>

          {!feedback && (
            <NeoButton
              variant="amber"
              size="sm"
              disabled={selectedIdx === null || isSubmitting}
              onClick={() => submitAnswer(selectedIdx)}
            >
              {isSubmitting ? 'Evaluating...' : 'Confirm Answer'}
            </NeoButton>
          )}
        </div>
      </div>
    </div>
  );
}
