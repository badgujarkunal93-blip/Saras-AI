// app/room/[code]/modules/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Video,
  Clock,
  CheckCircle2,
  Calendar,
  AlertTriangle,
  Play,
  Lock,
  ChevronRight,
} from 'lucide-react';
import { CampusShell } from '@/components/layout/CampusShell';
import {
  NEO_BORDER,
  NEO_SHADOW_SM,
  NeoButton,
  NeoBadge,
} from '@/components/ui/NeoBrutalPrimitives';

export default function RoomModulesPage() {
  const params = useParams();
  const roomCode = (params?.code as string)?.toUpperCase();

  const [room, setRoom] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(undefined);
  const [channels, setChannels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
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
        console.error('Failed to load modules:', err);
      } finally {
        setLoading(false);
      }
    }

    if (roomCode) loadData();
  }, [roomCode]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#FEF9C3] text-sm font-black text-[#78350F]">
        Loading Learning Modules...
      </div>
    );
  }

  const formatDuration = (sec: number) => {
    const mins = Math.floor(sec / 60);
    return `${mins} mins`;
  };

  return (
    <CampusShell
      roomCode={roomCode}
      roomTitle={room?.title || 'Vertex GDNA Cohort'}
      currentUser={currentUser}
      channels={channels}
      activeTab="modules"
      roomMembers={room?.members || []}
    >
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 bg-[#FEF9C3]">
        {/* Header */}
        <div className={`p-6 bg-[#FFFBEB] ${NEO_BORDER} ${NEO_SHADOW_SM} rounded`}>
          <div className="flex items-center gap-2 mb-1">
            <NeoBadge variant="amber">Proctored Curriculum</NeoBadge>
            <NeoBadge variant="dark">{room?.modules?.length || 0} Modules</NeoBadge>
          </div>
          <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#291509] font-display">
            Supervised Video Modules & Checkpoints
          </h1>
          <p className="text-xs text-[#78350F] font-semibold mt-1">
            Each video is partitioned into ~3-minute focus segments with mandatory 30s checkpoint quizzes, MediaPipe face mesh monitoring, and 1.0x rate locking.
          </p>
        </div>

        {/* Modules Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(!room?.modules || room.modules.length === 0) ? (
            <div className="col-span-2 p-12 text-center bg-[#FFFBEB] border-[3px] border-[#291509] rounded text-sm font-bold text-[#78350F]">
              No published modules available in this cohort yet.
            </div>
          ) : (
            room.modules.map((m: any, idx: number) => {
              const isCompleted = m.userProgress?.status === 'completed';
              const completedCount = m.userProgress?.completed_segments?.length || 0;
              const totalSegments = m.segments?.length || 1;
              const progressPct = Math.round((completedCount / totalSegments) * 100);

              return (
                <div
                  key={m.id}
                  className={`p-5 bg-[#FFFBEB] ${NEO_BORDER} rounded flex flex-col justify-between shadow-[4px_4px_0px_#291509] hover:translate-x-[-1px] hover:translate-y-[-1px] transition-all`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span className="font-mono text-xs font-black px-2 py-0.5 bg-[#FEF9C3] border border-[#291509] rounded">
                        MOD #{idx + 1}
                      </span>
                      {isCompleted ? (
                        <NeoBadge variant="success">Completed</NeoBadge>
                      ) : (
                        <NeoBadge variant="amber">In Progress</NeoBadge>
                      )}
                    </div>

                    <h3 className="font-black text-base text-[#291509] font-display line-clamp-1">
                      {m.title}
                    </h3>
                    <p className="text-xs text-[#78350F] font-medium line-clamp-2 mt-1">
                      {m.description || 'Proctored learning checkpoint module.'}
                    </p>

                    <div className="mt-3 flex items-center gap-3 text-xs font-bold text-[#78350F]">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {formatDuration(m.total_duration_sec)}
                      </span>
                      <span>•</span>
                      <span>{totalSegments} Checkpoints</span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        Due {new Date(m.deadline_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="mt-3">
                      <div className="flex justify-between text-[10px] font-black uppercase text-[#78350F] mb-1">
                        <span>Checkpoints: {completedCount}/{totalSegments}</span>
                        <span>{progressPct}%</span>
                      </div>
                      <div className="w-full h-2 bg-[#FEF9C3] border border-[#291509] rounded overflow-hidden">
                        <div
                          className="h-full bg-[#F59E0B] transition-all"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t-[2px] border-[#291509]/20 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#291509]">
                      Score: {m.userProgress?.quiz_points || 0} pts
                    </span>

                    <Link href={`/learn/${m.id}`}>
                      <NeoButton size="sm">
                        <Play className="w-3.5 h-3.5 fill-[#291509]" />
                        <span>{isCompleted ? 'Review Lesson' : 'Start Lesson'}</span>
                      </NeoButton>
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </CampusShell>
  );
}
