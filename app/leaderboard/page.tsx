'use client';

import React, { useState, useEffect } from 'react';
import NextLink from 'next/link';
import { Award, ArrowLeft, ShieldAlert, CheckCircle, Clock } from 'lucide-react';
import {
  NEO_BORDER,
  NEO_SHADOW,
  NEO_SHADOW_SM,
  NeoBadge,
  NeoButton,
} from '@/components/ui/NeoBrutalPrimitives';

export default function GlobalLeaderboardPage() {
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchLeaderboard() {
      try {
        const res = await fetch('/api/leaderboard');
        if (res.ok) {
          const data = await res.json();
          setLeaderboard(data.leaderboard || []);
        }
      } catch (err) {
        console.warn('Leaderboard error:', err);
      } finally {
        setIsLoading(false);
      }
    }
    fetchLeaderboard();
  }, []);

  return (
    <main className="min-h-screen bg-[#FEF9C3] text-[#291509] p-4 sm:p-6 lg:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between border-b-[3px] border-[#291509] pb-3">
          <NextLink
            href="/dashboard"
            className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider font-display text-[#291509] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </NextLink>

          <NeoBadge variant="amber">Vertex GDNA Specialization</NeoBadge>
        </div>

        {/* Header */}
        <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-6 sm:p-8 rounded-[2px] space-y-2`}>
          <div className="flex items-center gap-2">
            <Award className="w-6 h-6 text-[#F59E0B]" />
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight font-display text-[#291509]">
              Completionist Leaderboard
            </h1>
          </div>
          <p className="text-xs sm:text-sm font-semibold text-[#78350F] max-w-2xl leading-relaxed">
            Ranked primarily by total completed modules and hands-on assignments. The primary tiebreaker is the earliest verified server completion timestamp. Students exceeding 3 proctor flags trigger an Integrity Review gate.
          </p>
        </div>

        {/* Leaderboard Table */}
        <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} rounded-[2px] overflow-hidden`}>
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#291509] text-[#FEF9C3] uppercase font-black tracking-wider font-display">
              <tr>
                <th className="p-4">Rank</th>
                <th className="p-4">Student</th>
                <th className="p-4 text-center">Modules Completed</th>
                <th className="p-4 text-center">Assignments Done</th>
                <th className="p-4">Earliest Finish Time</th>
                <th className="p-4 text-right">Quiz Points</th>
                <th className="p-4 text-center">Integrity Status</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-[#291509]/20 font-medium">
              {leaderboard.map((item, idx) => {
                const isTop3 = idx < 3 && !item.isUnderReview;
                return (
                  <tr
                    key={item.userId}
                    className={`hover:bg-[#FEF9C3] ${isTop3 ? 'bg-[#FDE047]/20 font-bold' : ''}`}
                  >
                    <td className="p-4 font-mono font-black text-base">
                      {idx === 0 ? '🥇 #1' : idx === 1 ? '🥈 #2' : idx === 2 ? '🥉 #3' : `#${item.rank}`}
                    </td>
                    <td className="p-4 font-extrabold text-[#291509]">{item.userName}</td>
                    <td className="p-4 text-center font-mono font-bold">
                      {item.completedModules}
                    </td>
                    <td className="p-4 text-center font-mono font-bold">
                      {item.completedAssignments}
                    </td>
                    <td className="p-4 font-mono text-xs text-[#78350F]">
                      {item.latestCompletionTime
                        ? new Date(item.latestCompletionTime).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            month: 'short',
                            day: 'numeric',
                          })
                        : '—'}
                    </td>
                    <td className="p-4 text-right font-mono font-bold">
                      {item.totalQuizPoints} pts
                    </td>
                    <td className="p-4 text-center">
                      {item.isUnderReview ? (
                        <NeoBadge variant="danger" className="text-[10px]">
                          <ShieldAlert className="w-3 h-3 inline mr-1" /> Under Review
                        </NeoBadge>
                      ) : (
                        <NeoBadge variant="success" className="text-[10px]">
                          <CheckCircle className="w-3 h-3 inline mr-1" /> Verified
                        </NeoBadge>
                      )}
                    </td>
                  </tr>
                );
              })}

              {leaderboard.length === 0 && !isLoading && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-xs font-bold text-[#78350F]">
                    No completed modules logged yet. Be the first to complete a module and take rank #1!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
