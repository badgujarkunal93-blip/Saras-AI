// app/room/[code]/doubts/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { CampusShell } from '@/components/layout/CampusShell';
import { DoubtDeskView } from '@/components/community/DoubtDeskView';

export default function RoomDoubtsPage() {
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
        console.error('Failed to load doubt desk data:', err);
      } finally {
        setLoading(false);
      }
    }

    if (roomCode) loadData();
  }, [roomCode]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#FEF9C3] text-sm font-black text-[#78350F]">
        Loading Doubt Desk...
      </div>
    );
  }

  return (
    <CampusShell
      roomCode={roomCode}
      roomTitle={room?.title || 'Vertex GDNA Cohort'}
      currentUser={currentUser}
      channels={channels}
      activeTab="doubts"
      roomMembers={room?.members || []}
    >
      <DoubtDeskView
        roomCode={roomCode}
        modules={room?.modules?.map((m: any) => ({ id: m.id, title: m.title })) || []}
      />
    </CampusShell>
  );
}
