'use client';

import React, { useState } from 'react';
import {
  ShieldAlert,
  Users,
  Award,
  AlertTriangle,
  CheckCircle,
  ExternalLink,
  MessageSquare,
  Check,
} from 'lucide-react';
import {
  NEO_BORDER,
  NEO_SHADOW_SM,
  NeoBadge,
  NeoButton,
} from '@/components/ui/NeoBrutalPrimitives';

interface AdminProctorMonitorProps {
  students: any[];
  flags: any[];
  submissions: any[];
  community: any[];
  onRefresh: () => void;
}

export function AdminProctorMonitor({
  students,
  flags,
  submissions,
  community,
  onRefresh,
}: AdminProctorMonitorProps) {
  const [activeSubTab, setActiveSubTab] = useState<'flags' | 'roster' | 'submissions' | 'doubts'>('flags');
  const [filterType, setFilterType] = useState<string>('ALL');

  const filteredFlags = filterType === 'ALL'
    ? flags
    : flags.filter((f) => f.flag_type === filterType);

  const resolveDoubt = async (postId: string, currentStatus: boolean) => {
    try {
      await fetch('/api/community', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId, isResolved: !currentStatus }),
      });
      onRefresh();
    } catch (err) {
      console.warn('Failed to update post status:', err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-Navigation Pill Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-[#291509] pb-3">
        <div className="flex gap-2">
          <button
            onClick={() => setActiveSubTab('flags')}
            className={`px-3 py-1.5 border-[2px] border-[#291509] text-xs font-black uppercase tracking-wider rounded-[2px] ${
              activeSubTab === 'flags'
                ? 'bg-[#291509] text-[#FEF9C3] shadow-[2px_2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#291509]'
            }`}
          >
            Live Flags ({flags.length})
          </button>
          <button
            onClick={() => setActiveSubTab('roster')}
            className={`px-3 py-1.5 border-[2px] border-[#291509] text-xs font-black uppercase tracking-wider rounded-[2px] ${
              activeSubTab === 'roster'
                ? 'bg-[#291509] text-[#FEF9C3] shadow-[2px_2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#291509]'
            }`}
          >
            Student Roster ({students.length})
          </button>
          <button
            onClick={() => setActiveSubTab('submissions')}
            className={`px-3 py-1.5 border-[2px] border-[#291509] text-xs font-black uppercase tracking-wider rounded-[2px] ${
              activeSubTab === 'submissions'
                ? 'bg-[#291509] text-[#FEF9C3] shadow-[2px_2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#291509]'
            }`}
          >
            Assignments ({submissions.length})
          </button>
          <button
            onClick={() => setActiveSubTab('doubts')}
            className={`px-3 py-1.5 border-[2px] border-[#291509] text-xs font-black uppercase tracking-wider rounded-[2px] ${
              activeSubTab === 'doubts'
                ? 'bg-[#291509] text-[#FEF9C3] shadow-[2px_2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#291509]'
            }`}
          >
            Doubt Forum ({community.length})
          </button>
        </div>

        <NeoButton variant="amber" size="sm" onClick={onRefresh}>
          Refresh Feeds
        </NeoButton>
      </div>

      {/* 1. Live Flags Console */}
      {activeSubTab === 'flags' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black uppercase text-[#291509]">
              Filter Violation Type:
            </span>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="border-[2px] border-[#291509] bg-[#FFFBEB] px-2.5 py-1 text-xs font-bold text-[#291509] rounded-[2px]"
            >
              <option value="ALL">All Violations</option>
              <option value="NO_FACE">NO_FACE</option>
              <option value="MULTIPLE_FACES">MULTIPLE_FACES</option>
              <option value="TAB_SWITCH">TAB_SWITCH</option>
              <option value="FULLSCREEN_EXIT">FULLSCREEN_EXIT</option>
              <option value="SEEK_ATTEMPT">SEEK_ATTEMPT</option>
              <option value="SPEED_TAMPER">SPEED_TAMPER</option>
              <option value="COPY_PASTE">COPY_PASTE</option>
            </select>
          </div>

          <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} overflow-x-auto`}>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#291509] text-[#FEF9C3] uppercase font-black tracking-wider font-display">
                <tr>
                  <th className="p-3">Timestamp</th>
                  <th className="p-3">Student</th>
                  <th className="p-3">Module</th>
                  <th className="p-3">Flag Type</th>
                  <th className="p-3">Video Time</th>
                  <th className="p-3">Details</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#291509]/20 font-medium">
                {filteredFlags.map((flag) => (
                  <tr key={flag.id} className="hover:bg-[#FEF9C3]">
                    <td className="p-3 font-mono text-[#78350F]">
                      {new Date(flag.created_at).toLocaleTimeString()}
                    </td>
                    <td className="p-3 font-bold text-[#291509]">{flag.user_name}</td>
                    <td className="p-3 text-[#291509] max-w-[160px] truncate">
                      {flag.module?.title || 'General'}
                    </td>
                    <td className="p-3">
                      <NeoBadge
                        variant={
                          flag.flag_type === 'NO_FACE' || flag.flag_type === 'MULTIPLE_FACES'
                            ? 'danger'
                            : 'amber'
                        }
                      >
                        {flag.flag_type}
                      </NeoBadge>
                    </td>
                    <td className="p-3 font-mono">
                      {Math.floor(flag.video_timestamp_sec / 60)}:
                      {(flag.video_timestamp_sec % 60).toString().padStart(2, '0')}
                    </td>
                    <td className="p-3 text-[#78350F] max-w-[200px] truncate">
                      {flag.details || '—'}
                    </td>
                    <td className="p-3 font-bold uppercase text-[10px]">
                      <span className="bg-[#FEF9C3] px-2 py-0.5 border border-[#291509]">
                        {flag.review_status}
                      </span>
                    </td>
                  </tr>
                ))}

                {filteredFlags.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-xs font-bold text-[#78350F]">
                      No flags logged for this category. Perfect proctor adherence!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. Student Roster with Integrity Scores */}
      {activeSubTab === 'roster' && (
        <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} overflow-x-auto`}>
          <table className="w-full text-left text-xs">
            <thead className="bg-[#291509] text-[#FEF9C3] uppercase font-black tracking-wider font-display">
              <tr>
                <th className="p-3">Student Name</th>
                <th className="p-3">Module</th>
                <th className="p-3">Integrity Score</th>
                <th className="p-3">Total Flags</th>
                <th className="p-3">Quiz Points</th>
                <th className="p-3">Status</th>
                <th className="p-3">Last Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#291509]/20 font-medium">
              {students.map((st) => (
                <tr key={st.id} className="hover:bg-[#FEF9C3]">
                  <td className="p-3 font-bold text-[#291509]">{st.user_name}</td>
                  <td className="p-3 text-[#291509] max-w-[160px] truncate">
                    {st.module?.title || 'General'}
                  </td>
                  <td className="p-3">
                    <span
                      className={`font-black font-mono px-2 py-0.5 border border-[#291509] ${
                        st.focus_integrity_score >= 80
                          ? 'bg-[#16A34A] text-white'
                          : st.focus_integrity_score >= 60
                          ? 'bg-[#F59E0B] text-[#291509]'
                          : 'bg-[#DC2626] text-white'
                      }`}
                    >
                      {st.focus_integrity_score}%
                    </span>
                  </td>
                  <td className="p-3 font-bold font-mono text-[#78350F]">{st.total_flags}</td>
                  <td className="p-3 font-bold font-mono">{st.quiz_points} pts</td>
                  <td className="p-3">
                    <NeoBadge
                      variant={
                        st.status === 'completed'
                          ? 'success'
                          : st.status === 'under_review'
                          ? 'danger'
                          : 'yellow'
                      }
                    >
                      {st.status}
                    </NeoBadge>
                  </td>
                  <td className="p-3 font-mono text-[#78350F]">
                    {new Date(st.last_active_at).toLocaleTimeString()}
                  </td>
                </tr>
              ))}

              {students.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-xs font-bold text-[#78350F]">
                    No students currently active.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* 3. Hands-On Submissions Review */}
      {activeSubTab === 'submissions' && (
        <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} overflow-x-auto`}>
          <table className="w-full text-left text-xs">
            <thead className="bg-[#291509] text-[#FEF9C3] uppercase font-black tracking-wider font-display">
              <tr>
                <th className="p-3">Student</th>
                <th className="p-3">Module</th>
                <th className="p-3">Repository / Build Link</th>
                <th className="p-3">Submitted At</th>
                <th className="p-3">Deadline Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#291509]/20 font-medium">
              {submissions.map((sub) => (
                <tr key={sub.id} className="hover:bg-[#FEF9C3]">
                  <td className="p-3 font-bold text-[#291509]">{sub.user_name}</td>
                  <td className="p-3 text-[#291509]">{sub.module?.title}</td>
                  <td className="p-3">
                    <a
                      href={sub.submission_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#78350F] font-bold underline flex items-center gap-1 hover:text-[#291509]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      {sub.submission_url.slice(0, 35)}...
                    </a>
                  </td>
                  <td className="p-3 font-mono text-[#78350F]">
                    {new Date(sub.submitted_at).toLocaleString()}
                  </td>
                  <td className="p-3">
                    {sub.is_late ? (
                      <NeoBadge variant="danger">Late Submission</NeoBadge>
                    ) : (
                      <NeoBadge variant="success">On-Time</NeoBadge>
                    )}
                  </td>
                </tr>
              ))}

              {submissions.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-xs font-bold text-[#78350F]">
                    No submissions received yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* 4. Doubt Forum Moderation */}
      {activeSubTab === 'doubts' && (
        <div className="space-y-3">
          {community.map((post) => (
            <div
              key={post.id}
              className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} p-4 rounded-[2px] flex items-start justify-between gap-4`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-black text-xs text-[#291509]">{post.user_name}</span>
                  <span className="text-[10px] text-[#78350F] font-mono">
                    {new Date(post.created_at).toLocaleString()}
                  </span>
                  {post.video_timestamp_sec !== null && (
                    <NeoBadge variant="brown" className="text-[9px] py-0">
                      @{Math.floor(post.video_timestamp_sec / 60)}:
                      {(post.video_timestamp_sec % 60).toString().padStart(2, '0')}
                    </NeoBadge>
                  )}
                  {post.room && (
                    <span className="text-[10px] font-mono font-bold text-[#78350F]">
                      [{post.room.code}]
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold text-[#291509] leading-snug">{post.content}</p>
              </div>

              <button
                onClick={() => resolveDoubt(post.id, post.is_resolved)}
                className={`px-3 py-1 border border-[#291509] text-xs font-bold uppercase rounded-[2px] flex items-center gap-1 ${
                  post.is_resolved
                    ? 'bg-[#16A34A] text-white'
                    : 'bg-[#FEF9C3] text-[#291509] hover:bg-[#FDE047]'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                {post.is_resolved ? 'Resolved' : 'Mark Resolved'}
              </button>
            </div>
          ))}

          {community.length === 0 && (
            <div className="p-8 border-2 border-dashed border-[#291509]/30 text-center text-xs font-bold text-[#78350F]">
              No doubts posted yet.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
