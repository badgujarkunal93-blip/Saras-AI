// app/room/[code]/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import NextLink from 'next/link';
import { useParams } from 'next/navigation';
import {
  Layers,
  Clock,
  Play,
  Award,
  BookOpen,
  MessageSquare,
  Users,
  CheckCircle2,
  Calendar,
  Sparkles,
  HelpCircle,
  Hash,
} from 'lucide-react';
import { CampusShell } from '@/components/layout/CampusShell';
import {
  NEO_BORDER,
  NEO_SHADOW,
  NEO_SHADOW_SM,
  NeoButton,
  NeoBadge,
} from '@/components/ui/NeoBrutalPrimitives';

export default function RoomDetailsPage() {
  const params = useParams();
  const roomCode = (params?.code as string)?.toUpperCase();
  const [room, setRoom] = useState<any | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(undefined);
  const [channels, setChannels] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!roomCode) return;
    async function fetchRoom() {
      try {
        const [roomRes, chanRes] = await Promise.all([
          fetch(`/api/rooms/${roomCode}`),
          fetch(`/api/rooms/${roomCode}/channels`),
        ]);

        const data = await roomRes.json();
        if (!roomRes.ok) throw new Error(data.error || 'Failed to load room');
        setRoom(data.room);
        if (data.currentUser) setCurrentUser(data.currentUser);

        if (chanRes.ok) {
          const chanData = await chanRes.json();
          setChannels(chanData.channels || []);
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    }
    fetchRoom();
  }, [roomCode]);

  if (isLoading) {
    return (
      <main className="min-h-screen bg-[#FEF9C3] flex items-center justify-center p-6 text-sm font-black text-[#78350F]">
        Loading room curriculum...
      </main>
    );
  }

  if (error || !room) {
    return (
      <main className="min-h-screen bg-[#FEF9C3] flex items-center justify-center p-6">
        <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-6 max-w-md text-center space-y-4`}>
          <h2 className="text-xl font-black text-[#DC2626]">Room Not Found</h2>
          <p className="text-xs font-semibold text-[#78350F]">{error || 'Verify room code and retry.'}</p>
          <NextLink href="/room/join">
            <NeoButton variant="amber" size="sm">Try Another Code</NeoButton>
          </NextLink>
        </div>
      </main>
    );
  }

  return (
    <CampusShell
      roomCode={room.code}
      roomTitle={room.title}
      currentUser={currentUser}
      channels={channels}
      activeTab="modules"
      roomMembers={room.members || []}
    >
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 bg-[#FEF9C3]">
        {/* Room Header Banner */}
        <header className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-6 sm:p-8 rounded-[2px] flex flex-col md:flex-row md:items-center justify-between gap-6`}>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="font-mono font-black text-sm px-2.5 py-0.5 bg-[#FDE047] border border-[#291509]">
                {room.code}
              </span>
              <NeoBadge variant="dark">Cohort Campus</NeoBadge>
              <NeoBadge variant="amber">Vertex GDNA</NeoBadge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight font-display text-[#291509]">
              {room.title}
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-[#78350F] max-w-3xl leading-relaxed">
              {room.description || 'Proctored learning room supervised by Vertex GDNA mentors.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <NextLink href={`/room/${room.code}/chat`}>
              <NeoButton variant="secondary" size="sm">
                <Hash className="w-4 h-4" />
                Channels
              </NeoButton>
            </NextLink>
            <NextLink href={`/room/${room.code}/doubts`}>
              <NeoButton variant="secondary" size="sm">
                <HelpCircle className="w-4 h-4" />
                Doubt Desk
              </NeoButton>
            </NextLink>
            <NextLink href={`/room/${room.code}/study`}>
              <NeoButton variant="amber" size="sm">
                <Sparkles className="w-4 h-4" />
                AI Study Space
              </NeoButton>
            </NextLink>
          </div>
        </header>

        {/* Modules Syllabus List */}
        <div className="space-y-4">
          <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-[#291509] font-display flex items-center gap-2 border-b-[3px] border-[#291509] pb-3">
            <Layers className="w-5 h-5 text-[#78350F]" />
            Active Curriculum ({room.modules.length} Modules)
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {room.modules.map((mod: any) => {
              const diffMs = new Date(mod.deadline_at).getTime() - Date.now();
              const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
              const isUrgent = daysLeft <= 2;
              const isDone = mod.userProgress?.status === 'completed';

              return (
                <div
                  key={mod.id}
                  className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-5 rounded-[2px] flex flex-col justify-between space-y-4`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`border border-[#291509] px-2 py-0.5 text-[10px] font-black uppercase font-mono ${
                          isUrgent ? 'bg-[#DC2626] text-white animate-pulse' : 'bg-[#FEF9C3] text-[#291509]'
                        }`}
                      >
                        <Clock className="w-3 h-3 inline mr-1" />
                        {daysLeft > 0 ? `${daysLeft} days left` : 'Due today'}
                      </div>

                      {isDone && (
                        <NeoBadge variant="success">
                          <CheckCircle2 className="w-3 h-3 mr-1 inline" /> Completed
                        </NeoBadge>
                      )}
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
                      <span>{mod.segments?.length ?? 3} Segments</span>
                      <span>{Math.round(mod.total_duration_sec / 60)} Mins</span>
                    </div>

                    <NextLink href={`/learn/${mod.id}`} className="block">
                      <NeoButton variant="amber" size="sm" fullWidth>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        {isDone ? 'Review Module' : 'Start Proctored Session'}
                      </NeoButton>
                    </NextLink>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </CampusShell>
  );
}
