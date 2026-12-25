// components/dashboard/FYStudentDashboard.tsx
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Play,
  Award,
  BookOpen,
  HelpCircle,
  Hash,
  Sparkles,
  CheckCircle2,
  Clock,
  Calendar,
  AlertTriangle,
  Layers,
  ArrowRight,
  ShieldCheck,
  Video,
  FileCheck,
  ExternalLink,
  Lock,
  Trophy,
  Megaphone,
  User,
  Bell,
} from 'lucide-react';
import {
  NEO_BORDER,
  NEO_BORDER_SM,
  NEO_SHADOW_SM,
  NEO_SHADOW,
  NeoButton,
  NeoBadge,
  NeoCard,
} from '@/components/ui/NeoBrutalPrimitives';
import { NotificationDropdown } from '@/components/ui/NotificationDropdown';
import { GlobalSearchModal } from '@/components/ui/GlobalSearchModal';

export function FYStudentDashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [moduleFilter, setModuleFilter] = useState<'all' | 'in_progress' | 'completed' | 'pending'>('all');

  const loadDashboard = async () => {
    try {
      const res = await fetch('/api/fy/dashboard');
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (err) {
      console.warn('Failed to load FY dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#FEF9C3] text-sm font-black text-[#78350F]">
        Loading FY Student Workspace...
      </div>
    );
  }

  const {
    user,
    stats,
    nextModule,
    assignedModules = [],
    flags = [],
    pointTransactions = [],
    topThreeLeaderboard = [],
    announcements = [],
    roomCode = 'VTX-94A',
  } = data || {};

  const filteredModules = assignedModules.filter((m: any) => {
    if (moduleFilter === 'all') return true;
    return m.status === moduleFilter;
  });

  return (
    <div className="flex h-screen w-screen bg-[#FEF9C3] overflow-hidden select-none font-sans">
      <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* ─────────────────────────────────────────────────────────────
          1. LEFT NAVIGATION SIDEBAR
          ───────────────────────────────────────────────────────────── */}
      <aside className="w-64 bg-[#FFFBEB] border-r-[3px] border-[#291509] flex flex-col shrink-0 z-20">
        {/* Campus Header */}
        <div className="p-4 border-b-[3px] border-[#291509] bg-[#FEF9C3] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-[2px] bg-[#291509] text-[#FEF9C3] font-black text-xs flex items-center justify-center font-display">
              S⚡
            </span>
            <div>
              <div className="font-black text-xs uppercase tracking-wider text-[#291509]">
                Saras AI Campus
              </div>
              <div className="text-[10px] font-bold text-[#78350F]">{user?.batch}</div>
            </div>
          </div>
        </div>

        {/* Sidebar Nav Links */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <div className="text-[10px] font-black uppercase tracking-wider text-[#78350F] px-2 mb-1">
            Student Navigation
          </div>

          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 px-3 py-2 bg-[#FDE047] text-[#291509] border-[2px] border-[#291509] rounded-[2px] text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_#291509]"
          >
            <Layers className="w-4 h-4 text-[#291509]" />
            <span>Dashboard</span>
          </Link>

          <Link
            href={`/room/${roomCode}`}
            className="flex items-center gap-2.5 px-3 py-2 text-[#291509] hover:bg-[#FEF9C3] rounded-[2px] text-xs font-bold transition-colors"
          >
            <BookOpen className="w-4 h-4 text-[#78350F]" />
            <span>My Learning</span>
          </Link>

          <Link
            href={`/room/${roomCode}/modules`}
            className="flex items-center gap-2.5 px-3 py-2 text-[#291509] hover:bg-[#FEF9C3] rounded-[2px] text-xs font-bold transition-colors"
          >
            <Video className="w-4 h-4 text-[#291509]" />
            <span>Video Modules</span>
          </Link>

          <Link
            href={`/room/${roomCode}/leaderboard`}
            className="flex items-center gap-2.5 px-3 py-2 text-[#291509] hover:bg-[#FEF9C3] rounded-[2px] text-xs font-bold transition-colors"
          >
            <Trophy className="w-4 h-4 text-[#F59E0B]" />
            <span>Leaderboard</span>
          </Link>

          <div className="pt-3 text-[10px] font-black uppercase tracking-wider text-[#78350F] px-2 mb-1">
            Community & AI
          </div>

          <Link
            href={`/room/${roomCode}/chat`}
            className="flex items-center gap-2.5 px-3 py-2 text-[#291509] hover:bg-[#FEF9C3] rounded-[2px] text-xs font-bold transition-colors"
          >
            <Hash className="w-4 h-4 text-[#291509]" />
            <span>Community Chat</span>
          </Link>

          <Link
            href={`/room/${roomCode}/doubts`}
            className="flex items-center gap-2.5 px-3 py-2 text-[#291509] hover:bg-[#FEF9C3] rounded-[2px] text-xs font-bold transition-colors"
          >
            <HelpCircle className="w-4 h-4 text-[#DC2626]" />
            <span>Doubt Desk</span>
          </Link>

          <Link
            href={`/room/${roomCode}/study`}
            className="flex items-center gap-2.5 px-3 py-2 text-[#291509] hover:bg-[#FEF9C3] rounded-[2px] text-xs font-bold transition-colors"
          >
            <Sparkles className="w-4 h-4 text-[#F59E0B]" />
            <span>AI Study Spaces</span>
          </Link>

          <Link
            href={`/room/${roomCode}/resources`}
            className="flex items-center gap-2.5 px-3 py-2 text-[#291509] hover:bg-[#FEF9C3] rounded-[2px] text-xs font-bold transition-colors"
          >
            <BookOpen className="w-4 h-4 text-[#78350F]" />
            <span>Resources</span>
          </Link>

          <Link
            href="/profile"
            className="flex items-center gap-2.5 px-3 py-2 text-[#291509] hover:bg-[#FEF9C3] rounded-[2px] text-xs font-bold transition-colors"
          >
            <User className="w-4 h-4 text-[#291509]" />
            <span>My Profile</span>
          </Link>
        </div>

        {/* User Card at Bottom */}
        <div className="p-3 border-t-[3px] border-[#291509] bg-[#FEF9C3] flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-[2px] bg-[#291509] text-[#FEF9C3] font-black text-xs flex items-center justify-center shrink-0 border border-[#291509]">
            {user?.name?.slice(0, 2).toUpperCase() || 'ST'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-black text-xs text-[#291509] truncate">{user?.name}</div>
            <div className="text-[10px] font-bold text-[#78350F]">{user?.division}</div>
          </div>
        </div>
      </aside>

      {/* ─────────────────────────────────────────────────────────────
          2. MAIN CONTENT VIEWPORT
          ───────────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[#FEF9C3]">
        {/* Top Header */}
        <header className="h-14 px-6 border-b-[3px] border-[#291509] bg-[#FFFBEB] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 font-black text-xs text-[#291509] uppercase tracking-wider">
            <span>Vertex GDNA</span>
            <span>/</span>
            <span className="text-[#78350F]">FY Learning & Performance</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setSearchOpen(true)}
              className="hidden sm:flex items-center gap-2 px-3 py-1 bg-[#FEF9C3] border-[2px] border-[#291509] rounded text-xs font-bold text-[#78350F] hover:bg-[#FDE047] hover:text-[#291509]"
            >
              <span>Quick Search (⌘K)</span>
            </button>
            <NotificationDropdown />
          </div>
        </header>

        {/* Main Content + Right Panel Split */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Scrollable Center Content */}
          <main className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Welcome Banner */}
            <div className={`p-6 bg-[#FFFBEB] ${NEO_BORDER} ${NEO_SHADOW} rounded flex flex-col md:flex-row md:items-center justify-between gap-4`}>
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <NeoBadge variant="amber">{user?.batch}</NeoBadge>
                  <NeoBadge variant="dark">{user?.division}</NeoBadge>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black uppercase text-[#291509] font-display">
                  Welcome back, {user?.name}!
                </h1>
                <p className="text-xs font-semibold text-[#78350F] mt-1">
                  Track assigned curriculum videos, verify learning checkpoints, and build hands-on deliverables.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Link href={`/room/${roomCode}/modules`}>
                  <NeoButton size="sm">
                    <Play className="w-3.5 h-3.5 fill-[#291509]" />
                    <span>View Curriculum</span>
                  </NeoButton>
                </Link>
              </div>
            </div>

            {/* 4 Metric KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className={`p-4 bg-[#FFFBEB] ${NEO_BORDER} ${NEO_SHADOW_SM} rounded`}>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#78350F] block">
                  Overall Completion
                </span>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-2xl font-black font-mono text-[#291509]">
                    {stats?.overallCompletionPct || 0}%
                  </span>
                  <span className="text-[10px] font-bold text-[#78350F]">
                    ({stats?.completedVideosCount}/{stats?.totalVideosCount})
                  </span>
                </div>
              </div>

              <div className={`p-4 bg-[#FFFBEB] ${NEO_BORDER} ${NEO_SHADOW_SM} rounded`}>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#78350F] block">
                  Verified Points
                </span>
                <span className="text-2xl font-black font-mono text-[#291509] mt-1 block">
                  {stats?.totalPoints || 0} pts
                </span>
              </div>

              <div className={`p-4 bg-[#FFFBEB] ${NEO_BORDER} ${NEO_SHADOW_SM} rounded`}>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#78350F] block">
                  Leaderboard Rank
                </span>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-2xl font-black font-mono text-[#F59E0B]">
                    #{stats?.currentRank || 1}
                  </span>
                  <span className="text-[10px] font-bold text-[#78350F]">
                    of {stats?.totalStudentsCount || 1}
                  </span>
                </div>
              </div>

              <div className={`p-4 bg-[#FFFBEB] ${NEO_BORDER} ${NEO_SHADOW_SM} rounded`}>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#78350F] block">
                  Focus Integrity
                </span>
                <span
                  className={`text-2xl font-black font-mono mt-1 block ${
                    stats?.focusIntegrityScore >= 80 ? 'text-[#16A34A]' : 'text-[#DC2626]'
                  }`}
                >
                  {stats?.focusIntegrityScore || 100}%
                </span>
              </div>
            </div>

            {/* Continue Learning Banner */}
            {nextModule && (
              <div className={`p-5 bg-[#FEF9C3] ${NEO_BORDER} ${NEO_SHADOW_SM} rounded border-l-[6px] border-l-[#F59E0B]`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-1.5 py-0.2 bg-[#FDE047] border border-[#291509] rounded text-[10px] font-black uppercase">
                        Continue Learning
                      </span>
                      <span className="text-xs font-bold text-[#78350F] flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        Due {new Date(nextModule.deadline_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    <h3 className="text-base font-black uppercase text-[#291509] font-display">
                      {nextModule.title}
                    </h3>
                    <p className="text-xs text-[#78350F] font-medium line-clamp-1 mt-0.5">
                      {nextModule.description}
                    </p>
                  </div>

                  <Link href={`/learn/${nextModule.id}`} className="shrink-0">
                    <NeoButton size="sm">
                      <Play className="w-3.5 h-3.5 fill-[#291509]" />
                      <span>{nextModule.status === 'completed' ? 'Review Lesson' : 'Resume Lesson'}</span>
                    </NeoButton>
                  </Link>
                </div>
              </div>
            )}

            {/* Assigned Modules List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b-[2px] border-[#291509] pb-2">
                <h3 className="font-black text-sm uppercase tracking-wider text-[#291509] flex items-center gap-2">
                  <Video className="w-4 h-4 text-[#291509]" /> Assigned FY Video Modules ({assignedModules.length})
                </h3>

                {/* Filter Pills */}
                <div className="flex items-center gap-1 text-[11px] font-black uppercase">
                  {(['all', 'in_progress', 'completed', 'pending'] as const).map((filter) => (
                    <button
                      key={filter}
                      onClick={() => setModuleFilter(filter)}
                      className={`px-2 py-0.5 border border-[#291509] rounded ${
                        moduleFilter === filter ? 'bg-[#FDE047]' : 'bg-[#FFFBEB] hover:bg-[#FEF9C3]'
                      }`}
                    >
                      {filter.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredModules.map((m: any, idx: number) => {
                  const isDone = m.status === 'completed';
                  return (
                    <div
                      key={m.id}
                      className={`p-4 bg-[#FFFBEB] ${NEO_BORDER} rounded flex flex-col justify-between shadow-[3px_3px_0px_#291509]`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="font-mono text-[10px] font-black px-1.5 py-0.2 bg-[#FEF9C3] border border-[#291509] rounded">
                            #{idx + 1}
                          </span>
                          {isDone ? (
                            <NeoBadge variant="success">Completed</NeoBadge>
                          ) : m.status === 'in_progress' ? (
                            <NeoBadge variant="amber">In Progress</NeoBadge>
                          ) : (
                            <NeoBadge variant="dark">Pending</NeoBadge>
                          )}
                        </div>

                        <h4 className="font-black text-sm text-[#291509] line-clamp-1">{m.title}</h4>
                        <p className="text-xs text-[#78350F] line-clamp-2 mt-1 font-medium">{m.description}</p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#291509]/20 flex items-center justify-between">
                        <span className="text-xs font-bold text-[#78350F]">
                          {m.segmentCount} Checkpoints • {Math.round(m.total_duration_sec / 60)}m
                        </span>

                        <Link href={`/learn/${m.id}`}>
                          <NeoButton size="sm">
                            <Play className="w-3 h-3 fill-[#291509]" />
                            <span>{isDone ? 'Review' : 'Start'}</span>
                          </NeoButton>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* My Proctoring Flags & Session History */}
            <div className="space-y-3 pt-2">
              <h3 className="font-black text-sm uppercase tracking-wider text-[#291509] flex items-center gap-2 border-b-[2px] border-[#291509] pb-2">
                <ShieldCheck className="w-4 h-4 text-[#78350F]" /> Transparent Proctoring Session Flags
              </h3>

              {flags.length === 0 ? (
                <div className="p-4 bg-[#FFFBEB] border-[2px] border-[#291509] rounded text-xs font-bold text-[#16A34A] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> Clean record — Zero proctoring flags logged. Keep up the focused work!
                </div>
              ) : (
                <div className="bg-[#FFFBEB] border-[2px] border-[#291509] rounded divide-y divide-[#291509]/10">
                  {flags.map((f: any) => (
                    <div key={f.id} className="p-3 text-xs flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <NeoBadge
                            variant={f.severity === 'high' ? 'danger' : f.severity === 'medium' ? 'amber' : 'yellow'}
                            className="text-[9px] py-0"
                          >
                            {f.flag_type.replace(/_/g, ' ')}
                          </NeoBadge>
                          <span className="font-bold text-[#291509]">{f.module?.title || 'Session'}</span>
                          <span className="text-[10px] text-[#78350F]">({Math.round(f.confidence * 100)}% confidence)</span>
                        </div>
                        <p className="text-[11px] text-[#78350F] mt-0.5">{f.details || 'Observable signal detected'}</p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-[10px] font-mono text-[#78350F] block">
                          {new Date(f.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <span className="text-[10px] font-bold text-[#291509] uppercase">{f.review_status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </main>

          {/* ─────────────────────────────────────────────────────────────
              3. RIGHT CONTEXTUAL PANEL (Leaderboard, Deadlines, Announcements)
              ───────────────────────────────────────────────────────────── */}
          <aside className="hidden xl:flex w-80 bg-[#FEF9C3]/50 border-l-[3px] border-[#291509] flex-col shrink-0 overflow-y-auto p-4 space-y-5">
            {/* Leaderboard Preview */}
            <div className="p-4 bg-[#FFFBEB] border-[2px] border-[#291509] rounded space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-black text-xs uppercase tracking-wider text-[#291509] flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-[#F59E0B]" /> Top Cohort Ranks
                </span>
                <Link href={`/room/${roomCode}/leaderboard`} className="text-[11px] font-bold text-[#78350F] hover:underline">
                  Full Board →
                </Link>
              </div>

              <div className="space-y-1.5">
                {topThreeLeaderboard.map((item: any) => (
                  <div
                    key={item.userId}
                    className={`flex items-center justify-between p-2 rounded border border-[#291509] text-xs font-bold ${
                      item.userId === user?.id ? 'bg-[#FDE047]' : 'bg-[#FEF9C3]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-xs w-4">#{item.rank}</span>
                      <span className="truncate max-w-[120px]">{item.name}</span>
                    </div>
                    <span className="font-mono">{item.points} pts</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Upcoming Deadlines */}
            <div className="p-4 bg-[#FFFBEB] border-[2px] border-[#291509] rounded space-y-2.5">
              <span className="font-black text-xs uppercase tracking-wider text-[#291509] flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#DC2626]" /> Upcoming Deadlines
              </span>

              <div className="space-y-2">
                {assignedModules.slice(0, 3).map((m: any) => (
                  <div key={m.id} className="text-xs border-b border-[#291509]/10 pb-2 last:border-0 last:pb-0">
                    <div className="font-black text-[#291509] line-clamp-1">{m.title}</div>
                    <div className="text-[11px] text-[#78350F] flex items-center justify-between mt-0.5">
                      <span>Module Due</span>
                      <span className="font-mono font-bold">
                        {new Date(m.deadline_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Faculty Announcements */}
            <div className="p-4 bg-[#FFFBEB] border-[2px] border-[#291509] rounded space-y-2.5">
              <span className="font-black text-xs uppercase tracking-wider text-[#291509] flex items-center gap-1.5">
                <Megaphone className="w-4 h-4 text-[#D97706]" /> Announcements
              </span>

              <div className="space-y-2">
                {announcements.length === 0 ? (
                  <div className="text-xs text-[#78350F] italic">No active announcements.</div>
                ) : (
                  announcements.map((a: any) => (
                    <div key={a.id} className="p-2 bg-[#FEF9C3] border border-[#291509] rounded text-xs space-y-1">
                      <div className="font-black text-[#291509] line-clamp-2">{a.content}</div>
                      <div className="text-[10px] text-[#78350F] font-mono">
                        {new Date(a.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
