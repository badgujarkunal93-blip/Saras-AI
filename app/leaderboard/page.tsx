// app/leaderboard/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import NextLink from 'next/link';
import {
  Award,
  ArrowLeft,
  ShieldAlert,
  CheckCircle,
  Clock,
  Trophy,
  Filter,
  Sparkles,
  Users,
  Calendar,
  Layers,
  ChevronRight,
} from 'lucide-react';
import {
  NEO_BORDER,
  NEO_BORDER_SM,
  NEO_SHADOW,
  NEO_SHADOW_SM,
  NeoBadge,
  NeoButton,
} from '@/components/ui/NeoBrutalPrimitives';

export default function GlobalLeaderboardPage() {
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [podium, setPodium] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [currentUserRank, setCurrentUserRank] = useState<any | null>(null);
  const [selectedBatch, setSelectedBatch] = useState<string>('all');
  const [timeframe, setTimeframe] = useState<'overall' | 'weekly' | 'monthly'>('overall');
  const [isLoading, setIsLoading] = useState(true);

  const fetchLeaderboard = async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams();
      if (selectedBatch && selectedBatch !== 'all') {
        params.set('batchId', selectedBatch);
      }
      if (timeframe) {
        params.set('timeframe', timeframe);
      }

      const res = await fetch(`/api/leaderboard/fy?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setLeaderboard(data.leaderboard || []);
        setPodium(data.podium || []);
        setBatches(data.batches || []);
        setCurrentUserRank(data.currentUserRank || null);
      }
    } catch (err) {
      console.warn('Leaderboard error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();
  }, [selectedBatch, timeframe]);

  return (
    <main className="min-h-screen bg-[#FEF9C3] text-[#291509] p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between border-b-[3px] border-[#291509] pb-3">
          <NextLink
            href="/dashboard"
            className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider font-display text-[#291509] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to FY Dashboard</span>
          </NextLink>

          <div className="flex items-center gap-2">
            <NeoBadge variant="amber">Vertex GDNA Specialization</NeoBadge>
            <NeoBadge variant="dark">Official Rankings</NeoBadge>
          </div>
        </div>

        {/* Header Hero Banner */}
        <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-6 sm:p-8 rounded-[2px] flex flex-col md:flex-row md:items-center justify-between gap-6`}>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Trophy className="w-7 h-7 text-[#F59E0B]" />
              <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight font-display text-[#291509]">
                FY Performance Leaderboard
              </h1>
            </div>
            <p className="text-xs sm:text-sm font-semibold text-[#78350F] max-w-2xl leading-relaxed">
              Real-time verified standings for First Year students across modules, checkpoints, and daily hands-on assignments. Points ties are resolved by server-verified earliest completion timestamp.
            </p>
          </div>

          {/* Timeframe selector pills */}
          <div className="flex items-center gap-1.5 bg-[#FEF9C3] p-1.5 border-2 border-[#291509]">
            <button
              onClick={() => setTimeframe('overall')}
              className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider transition-all ${
                timeframe === 'overall'
                  ? 'bg-[#291509] text-[#FEF9C3]'
                  : 'text-[#78350F] hover:bg-[#FFFBEB]'
              }`}
            >
              Overall
            </button>
            <button
              onClick={() => setTimeframe('weekly')}
              className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider transition-all ${
                timeframe === 'weekly'
                  ? 'bg-[#291509] text-[#FEF9C3]'
                  : 'text-[#78350F] hover:bg-[#FFFBEB]'
              }`}
            >
              This Week
            </button>
            <button
              onClick={() => setTimeframe('monthly')}
              className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider transition-all ${
                timeframe === 'monthly'
                  ? 'bg-[#291509] text-[#FEF9C3]'
                  : 'text-[#78350F] hover:bg-[#FFFBEB]'
              }`}
            >
              This Month
            </button>
          </div>
        </div>

        {/* Top 3 Podium Cards */}
        {podium.length >= 3 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            {/* Rank 2 - Silver */}
            <div className={`${NEO_BORDER} bg-[#E2E8F0] ${NEO_SHADOW_SM} p-5 rounded-[2px] flex flex-col justify-between order-2 md:order-1 border-[#291509]`}>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-black text-xl px-2.5 py-0.5 bg-white border border-[#291509] text-[#291509]">
                    🥈 #2
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#475569]">
                    {podium[1]?.batchCode} • {podium[1]?.division}
                  </span>
                </div>
                <h3 className="text-lg font-black uppercase text-[#291509] truncate">
                  {podium[1]?.userName}
                </h3>
              </div>
              <div className="pt-3 border-t border-[#291509]/20 flex items-center justify-between">
                <span className="text-xs font-bold text-[#475569]">
                  {podium[1]?.completedModules} Modules • {podium[1]?.completedAssignments} Tasks
                </span>
                <span className="font-mono font-black text-lg text-[#291509]">
                  {podium[1]?.totalPoints} pts
                </span>
              </div>
            </div>

            {/* Rank 1 - Gold (Highlighted & Raised) */}
            <div className={`${NEO_BORDER} bg-[#FDE047] ${NEO_SHADOW} p-6 rounded-[2px] flex flex-col justify-between order-1 md:order-2 md:-translate-y-2 border-[#291509]`}>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-black text-2xl px-3 py-1 bg-[#291509] text-[#FEF9C3] border border-[#291509]">
                    🥇 #1
                  </span>
                  <NeoBadge variant="brown" className="text-[10px]">
                    Current Champion
                  </NeoBadge>
                </div>
                <h3 className="text-xl font-black uppercase text-[#291509] truncate font-display">
                  {podium[0]?.userName}
                </h3>
                <p className="text-xs font-bold text-[#78350F]">
                  {podium[0]?.batchName} ({podium[0]?.division})
                </p>
              </div>
              <div className="pt-4 border-t-2 border-[#291509]/30 flex items-center justify-between">
                <span className="text-xs font-black uppercase text-[#78350F]">
                  {podium[0]?.completedModules} Mod • {podium[0]?.completedAssignments} Tasks
                </span>
                <span className="font-mono font-black text-2xl text-[#291509]">
                  {podium[0]?.totalPoints} pts
                </span>
              </div>
            </div>

            {/* Rank 3 - Bronze */}
            <div className={`${NEO_BORDER} bg-[#FED7AA] ${NEO_SHADOW_SM} p-5 rounded-[2px] flex flex-col justify-between order-3 border-[#291509]`}>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-black text-xl px-2.5 py-0.5 bg-white border border-[#291509] text-[#291509]">
                    🥉 #3
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#9A3412]">
                    {podium[2]?.batchCode} • {podium[2]?.division}
                  </span>
                </div>
                <h3 className="text-lg font-black uppercase text-[#291509] truncate">
                  {podium[2]?.userName}
                </h3>
              </div>
              <div className="pt-3 border-t border-[#291509]/20 flex items-center justify-between">
                <span className="text-xs font-bold text-[#9A3412]">
                  {podium[2]?.completedModules} Modules • {podium[2]?.completedAssignments} Tasks
                </span>
                <span className="font-mono font-black text-lg text-[#291509]">
                  {podium[2]?.totalPoints} pts
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Filter Bar & User Highlighting */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#78350F]" />
            <span className="text-xs font-black uppercase text-[#291509] font-display">
              Filter by Batch:
            </span>
            <select
              value={selectedBatch}
              onChange={(e) => setSelectedBatch(e.target.value)}
              className={`p-2 ${NEO_BORDER_SM} bg-[#FFFBEB] text-xs font-bold text-[#291509] focus:outline-none`}
            >
              <option value="all">All First Year Batches</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} - {b.name} ({b.division || 'All'})
                </option>
              ))}
            </select>
          </div>

          {currentUserRank && (
            <div className="flex items-center gap-2 bg-[#FDE047] px-3 py-1.5 border-2 border-[#291509] text-xs font-mono font-black">
              <span>Your Current Standing:</span>
              <span className="bg-[#291509] text-[#FEF9C3] px-1.5 py-0.5">
                Rank #{currentUserRank.rank}
              </span>
              <span>({currentUserRank.totalPoints} pts)</span>
            </div>
          )}
        </div>

        {/* Full Leaderboard Table */}
        <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} rounded-[2px] overflow-hidden`}>
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#291509] text-[#FEF9C3] uppercase font-black tracking-wider font-display">
              <tr>
                <th className="p-3.5">Rank</th>
                <th className="p-3.5">Student</th>
                <th className="p-3.5">Batch / Div</th>
                <th className="p-3.5 text-center">Modules</th>
                <th className="p-3.5 text-center">Tasks</th>
                <th className="p-3.5">Verified Earliest Finish</th>
                <th className="p-3.5 text-right">Total Points</th>
                <th className="p-3.5 text-center">Integrity</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-[#291509]/20 font-medium">
              {leaderboard.map((item) => {
                const isTop1 = item.rank === 1 && !item.isUnderReview;
                const isTop3 = item.rank <= 3 && !item.isUnderReview;
                const isMe = item.isCurrentUser;

                return (
                  <tr
                    key={item.userId}
                    className={`hover:bg-[#FEF9C3] transition-colors ${
                      isMe
                        ? 'bg-[#FEF9C3] ring-2 ring-inset ring-[#291509] font-bold'
                        : isTop1
                        ? 'bg-[#FDE047]/25 font-bold'
                        : isTop3
                        ? 'bg-[#FDE047]/10'
                        : ''
                    }`}
                  >
                    <td className="p-3.5 font-mono font-black text-sm">
                      {item.rank === 1
                        ? '🥇 #1'
                        : item.rank === 2
                        ? '🥈 #2'
                        : item.rank === 3
                        ? '🥉 #3'
                        : `#${item.rank}`}
                    </td>

                    <td className="p-3.5">
                      <div className="font-extrabold text-[#291509] flex items-center gap-1.5">
                        {item.userName}
                        {isMe && (
                          <span className="text-[9px] bg-[#291509] text-[#FEF9C3] px-1 py-0.2 font-mono">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#78350F] font-mono">
                        {item.email || `${item.batchCode} · ${item.division}`}
                      </div>
                    </td>

                    <td className="p-3.5 font-mono text-xs text-[#78350F]">
                      <span className="font-bold text-[#291509]">{item.batchCode}</span>
                      <span className="ml-1 text-[10px]">({item.division})</span>
                    </td>

                    <td className="p-3.5 text-center font-mono font-bold">
                      {item.completedModules}
                    </td>

                    <td className="p-3.5 text-center font-mono font-bold">
                      {item.completedAssignments}
                    </td>

                    <td className="p-3.5 font-mono text-xs text-[#78350F]">
                      {item.latestCompletionTime
                        ? new Date(item.latestCompletionTime).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            month: 'short',
                            day: 'numeric',
                          })
                        : '—'}
                    </td>

                    <td className="p-3.5 text-right font-mono font-black text-sm text-[#291509]">
                      {item.totalPoints} pts
                    </td>

                    <td className="p-3.5 text-center">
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
                  <td colSpan={8} className="p-8 text-center text-xs font-bold text-[#78350F]">
                    No students ranked in this batch yet. Complete video segments and assignments to rank first!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Tiebreaker Rules Explainer Box */}
        <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} p-5 rounded-[2px] space-y-2`}>
          <h4 className="text-xs font-black uppercase text-[#291509] font-display flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#F59E0B]" />
            Official Vertex GDNA Tiebreaking & Integrity Governance
          </h4>
          <p className="text-xs text-[#78350F] leading-relaxed">
            1. <strong>Integrity Gate:</strong> Students with &gt;3 active proctor flags or an unresolved integrity review are placed in Under Review status and cannot hold podium positions.
            <br />
            2. <strong>Speed-Rank Metric:</strong> For students with identical total verified points, the tiebreaker is strictly the earliest server-verified completion timestamp. Skipping ahead or client clock tampering is rejected by the server heartbeat.
          </p>
        </div>
      </div>
    </main>
  );
}
