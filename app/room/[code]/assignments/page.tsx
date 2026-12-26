// app/room/[code]/assignments/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  FileCheck,
  Calendar,
  AlertCircle,
  ExternalLink,
  CheckCircle2,
  Clock,
  Send,
  Github,
  Award,
} from 'lucide-react';
import { CampusShell } from '@/components/layout/CampusShell';
import {
  NEO_BORDER,
  NEO_BORDER_SM,
  NEO_SHADOW_SM,
  NeoButton,
  NeoBadge,
  NeoInput,
} from '@/components/ui/NeoBrutalPrimitives';

export default function RoomAssignmentsPage() {
  const params = useParams();
  const roomCode = (params?.code as string)?.toUpperCase();

  const [room, setRoom] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(undefined);
  const [channels, setChannels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Submit Modal
  const [isSubmitOpen, setIsSubmitOpen] = useState(false);
  const [selectedModule, setSelectedModule] = useState<any>(null);
  const [submissionUrl, setSubmissionUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      const [roomRes, chanRes] = await Promise.all([
        fetch(`/api/rooms/${roomCode}`),
        fetch(`/api/rooms/${roomCode}/channels`),
      ]);

      if (roomRes.ok) {
        const roomData = await roomRes.json();
        setRoom(roomData.room);
        if (roomData.currentUser) setCurrentUser(roomData.currentUser);
      }

      if (chanRes.ok) {
        const chanData = await chanRes.json();
        setChannels(chanData.channels || []);
      }
    } catch (err) {
      console.error('Failed to load assignments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (roomCode) loadData();
  }, [roomCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModule || !submissionUrl.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moduleId: selectedModule.id,
          submissionUrl: submissionUrl.trim(),
          notes,
        }),
      });

      if (res.ok) {
        setIsSubmitOpen(false);
        setSubmissionUrl('');
        setNotes('');
        await loadData();
      } else {
        const err = await res.json();
        alert(err.error || 'Submission failed');
      }
    } catch {
      alert('Error submitting assignment');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#FEF9C3] text-sm font-black text-[#78350F]">
        Loading Assignments...
      </div>
    );
  }

  return (
    <CampusShell
      roomCode={roomCode}
      roomTitle={room?.title || 'Vertex GDNA Cohort'}
      currentUser={currentUser}
      channels={channels}
      activeTab="assignments"
      roomMembers={room?.members || []}
    >
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 bg-[#FEF9C3]">
        {/* Header */}
        <div className={`p-6 bg-[#FFFBEB] ${NEO_BORDER} ${NEO_SHADOW_SM} rounded`}>
          <div className="flex items-center gap-2 mb-1">
            <NeoBadge variant="amber">Hands-on Deliverables</NeoBadge>
            <NeoBadge variant="dark">Vertex GDNA</NeoBadge>
          </div>
          <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#291509] font-display">
            Engineering Assignments & Code Reviews
          </h1>
          <p className="text-xs text-[#78350F] font-semibold mt-1">
            Submit public GitHub repositories, Colab notebooks, or live deployments. Mentors evaluate implementation fidelity, clean architecture, and benchmark reproductions.
          </p>
        </div>

        {/* Assignments List */}
        <div className="space-y-4">
          {(!room?.modules || room.modules.length === 0) ? (
            <div className="p-12 text-center bg-[#FFFBEB] border-[3px] border-[#291509] rounded text-sm font-bold text-[#78350F]">
              No assignments published yet for this cohort.
            </div>
          ) : (
            room.modules.map((m: any, idx: number) => {
              const submission = m.userProgress?.assignment_submission_url;
              const submittedAt = m.userProgress?.assignment_submitted_at;
              const isPastDeadline =
                new Date().getTime() > new Date(m.assignment_deadline_at).getTime();

              return (
                <div
                  key={m.id}
                  className={`p-5 bg-[#FFFBEB] ${NEO_BORDER} rounded shadow-[4px_4px_0px_#291509] space-y-3`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono text-xs font-black px-2 py-0.5 bg-[#FEF9C3] border border-[#291509] rounded">
                          TASK #{idx + 1}
                        </span>
                        {submission ? (
                          <NeoBadge variant="success">Submitted</NeoBadge>
                        ) : isPastDeadline ? (
                          <NeoBadge variant="danger">Past Deadline</NeoBadge>
                        ) : (
                          <NeoBadge variant="amber">Pending Submission</NeoBadge>
                        )}
                      </div>
                      <h3 className="font-black text-base text-[#291509] font-display">
                        {m.title} — Practical Deliverable
                      </h3>
                    </div>

                    <div className="text-xs font-bold text-[#78350F] flex items-center gap-1.5 shrink-0">
                      <Calendar className="w-4 h-4" />
                      <span>
                        Deadline: {new Date(m.assignment_deadline_at).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Prompt */}
                  <div className="p-4 bg-[#FEF9C3] border-[2px] border-[#291509] rounded text-xs sm:text-sm text-[#291509] font-mono leading-relaxed whitespace-pre-wrap">
                    {m.assignment_prompt || 'Complete the exercises and submit repository link.'}
                  </div>

                  {/* Submission details or action */}
                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#291509]/20">
                    {submission ? (
                      <div className="flex items-center gap-2 text-xs font-bold text-[#291509]">
                        <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                        <span>Submitted:</span>
                        <a
                          href={submission}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#78350F] hover:text-[#291509] underline truncate max-w-xs flex items-center gap-1"
                        >
                          {submission} <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    ) : (
                      <div className="text-xs font-semibold text-[#78350F]">
                        Upload your repository URL before the deadline.
                      </div>
                    )}

                    <NeoButton
                      size="sm"
                      onClick={() => {
                        setSelectedModule(m);
                        setIsSubmitOpen(true);
                      }}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{submission ? 'Update Submission' : 'Submit Deliverable'}</span>
                    </NeoButton>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Submit Modal */}
      {isSubmitOpen && selectedModule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#291509]/60 backdrop-blur-sm animate-fade-in">
          <div className={`w-full max-w-md bg-[#FFFBEB] ${NEO_BORDER} rounded p-6 shadow-[6px_6px_0px_#291509]`}>
            <div className="flex items-center justify-between pb-3 border-b-[2px] border-[#291509] mb-4">
              <h3 className="font-black text-sm uppercase tracking-wider text-[#291509] flex items-center gap-2">
                <Github className="w-4 h-4 text-[#291509]" /> Submit Assignment
              </h3>
              <button
                onClick={() => setIsSubmitOpen(false)}
                className="text-[#78350F] hover:text-[#291509] font-black"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="text-xs font-bold text-[#78350F] mb-1">
                Module: <span className="text-[#291509] font-black">{selectedModule.title}</span>
              </div>

              <NeoInput
                label="Submission URL *"
                placeholder="https://github.com/username/repository"
                value={submissionUrl}
                onChange={(e) => setSubmissionUrl(e.target.value)}
                required
              />

              <div className="flex flex-col gap-1">
                <label className="text-xs font-black uppercase tracking-wider text-[#291509]">
                  Notes / Benchmark Instructions
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Run python train.py --epochs 10, achieved loss 0.04"
                  className="p-3 bg-[#FFFBEB] border-[2px] border-[#291509] rounded text-sm text-[#291509] outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t-[2px] border-[#291509]">
                <NeoButton
                  type="button"
                  variant="ghost"
                  onClick={() => setIsSubmitOpen(false)}
                >
                  Cancel
                </NeoButton>
                <NeoButton type="submit" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Confirm Submission'}
                </NeoButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </CampusShell>
  );
}
