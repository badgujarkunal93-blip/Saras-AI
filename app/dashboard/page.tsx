'use client';

import React, { useState, useEffect } from 'react';
import NextLink from 'next/link';
import {
  Layers,
  Clock,
  CheckCircle,
  Play,
  ArrowRight,
  ShieldCheck,
  Award,
  BookOpen,
  MessageSquare,
  Key,
} from 'lucide-react';
import {
  NEO_BORDER,
  NEO_SHADOW,
  NEO_SHADOW_SM,
  NeoButton,
  NeoBadge,
} from '@/components/ui/NeoBrutalPrimitives';

export default function StudentDashboardPage() {
  const [rooms, setRooms] = useState<any[]>([]);
  const [modules, setModules] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [roomsRes, modulesRes] = await Promise.all([
          fetch('/api/rooms'),
          fetch('/api/modules'),
        ]);

        if (roomsRes.ok) {
          const r = await roomsRes.json();
          setRooms(r.rooms || []);
        }
        if (modulesRes.ok) {
          const m = await modulesRes.json();
          setModules(m.modules || []);
        }
      } catch (err) {
        console.warn('Dashboard data fetch error:', err);
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, []);

  const getDaysRemaining = (deadline: string) => {
    const diffMs = new Date(deadline).getTime() - Date.now();
    const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return days;
  };

  return (
    <main className="min-h-screen bg-[#FEF9C3] text-[#291509] p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Hero Banner */}
        <header
          className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-6 sm:p-8 rounded-[2px] flex flex-col md:flex-row md:items-center justify-between gap-6`}
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <NeoBadge variant="amber">Vertex GDNA</NeoBadge>
              <NeoBadge variant="dark">Proctored Learning Track</NeoBadge>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight font-display text-[#291509]">
              Student Proctored Workspace
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-[#78350F] max-w-2xl leading-relaxed">
              Complete sequentially locked video modules, verify comprehension at 30-second timed checkpoint gates, and submit daily hands-on assignments.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <NextLink href="/room/join">
              <NeoButton variant="amber" size="md">
                <Key className="w-4 h-4" />
                Enroll with Room Code
              </NeoButton>
            </NextLink>

            <NextLink href="/leaderboard">
              <NeoButton variant="secondary" size="md">
                <Award className="w-4 h-4" />
                Leaderboard
              </NeoButton>
            </NextLink>
          </div>
        </header>

        {/* Global Navigation Shortcuts */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <NextLink href="/leaderboard">
            <div className={`${NEO_BORDER} bg-[#FDE047] ${NEO_SHADOW_SM} p-4 rounded-[2px] hover:-translate-y-0.5 transition-transform`}>
              <Award className="w-5 h-5 text-[#291509] mb-1" />
              <h4 className="text-xs font-black uppercase text-[#291509] font-display">Completionist Leaderboard</h4>
              <p className="text-[10px] text-[#78350F] font-bold mt-0.5">Speed-ranked tiebreaker</p>
            </div>
          </NextLink>

          <NextLink href="/resources">
            <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} p-4 rounded-[2px] hover:-translate-y-0.5 transition-transform`}>
              <BookOpen className="w-5 h-5 text-[#78350F] mb-1" />
              <h4 className="text-xs font-black uppercase text-[#291509] font-display">Resource Library</h4>
              <p className="text-[10px] text-[#78350F] font-bold mt-0.5">Repos, Docs, Starters</p>
            </div>
          </NextLink>

          <NextLink href="/community">
            <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} p-4 rounded-[2px] hover:-translate-y-0.5 transition-transform`}>
              <MessageSquare className="w-5 h-5 text-[#78350F] mb-1" />
              <h4 className="text-xs font-black uppercase text-[#291509] font-display">Doubt Forum</h4>
              <p className="text-[10px] text-[#78350F] font-bold mt-0.5">Timestamped questions</p>
            </div>
          </NextLink>

          <NextLink href="/admin/login">
            <div className={`${NEO_BORDER} bg-[#291509] text-[#FEF9C3] ${NEO_SHADOW_SM} p-4 rounded-[2px] hover:-translate-y-0.5 transition-transform`}>
              <ShieldCheck className="w-5 h-5 text-[#FDE047] mb-1" />
              <h4 className="text-xs font-black uppercase text-[#FEF9C3] font-display">Mentor Portal</h4>
              <p className="text-[10px] text-[#FEF9C3]/70 font-bold mt-0.5">Admin supervision</p>
            </div>
          </NextLink>
        </div>

        {/* Active Modules Curriculum Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b-[3px] border-[#291509] pb-3">
            <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-[#291509] font-display flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#78350F]" />
              Active Course Modules ({modules.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {modules.map((mod) => {
              const daysLeft = getDaysRemaining(mod.deadline_at);
              const isUrgent = daysLeft <= 2;

              return (
                <div
                  key={mod.id}
                  className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-5 rounded-[2px] flex flex-col justify-between space-y-4`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      {mod.room && (
                        <NeoBadge variant="brown" className="text-[10px]">
                          {mod.room.code}
                        </NeoBadge>
                      )}
                      <div
                        className={`border border-[#291509] px-2 py-0.5 text-[10px] font-black uppercase font-mono ${
                          isUrgent ? 'bg-[#DC2626] text-white animate-pulse' : 'bg-[#FEF9C3] text-[#291509]'
                        }`}
                      >
                        <Clock className="w-3 h-3 inline mr-1" />
                        {daysLeft > 0 ? `${daysLeft} days left` : 'Due today'}
                      </div>
                    </div>

                    <h3 className="text-base font-black uppercase text-[#291509] leading-snug line-clamp-2">
                      {mod.title}
                    </h3>
                    <p className="text-xs font-medium text-[#78350F] line-clamp-2 leading-relaxed">
                      {mod.description || 'Proctored learning module with timed checkpoints.'}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#291509]/20 space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold text-[#78350F]">
                      <span>{mod._count?.segments ?? 3} Segments</span>
                      <span>Daily Assignment Included</span>
                    </div>

                    <NextLink href={`/learn/${mod.id}`} className="block">
                      <NeoButton variant="amber" size="sm" fullWidth>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Launch Proctored Player
                      </NeoButton>
                    </NextLink>
                  </div>
                </div>
              );
            })}

            {modules.length === 0 && !isLoading && (
              <div className="col-span-full p-12 border-2 border-dashed border-[#291509]/40 bg-[#FFFBEB] text-center space-y-3">
                <p className="text-sm font-bold text-[#78350F]">
                  No modules published yet. Have your mentor create a room and publish modules or seed demo curriculum.
                </p>
                <NextLink href="/room/join">
                  <NeoButton variant="amber" size="sm">
                    Enter Room Code
                  </NeoButton>
                </NextLink>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
