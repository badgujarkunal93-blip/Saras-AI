// app/room/[code]/chat/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { CampusShell } from '@/components/layout/CampusShell';
import { ChannelChatView } from '@/components/community/ChannelChatView';

export default function RoomChatPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const roomCode = (params?.code as string)?.toUpperCase();
  const channelParam = searchParams.get('channel');

  const [room, setRoom] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(undefined);
  const [channels, setChannels] = useState<any[]>([]);
  const [activeChannel, setActiveChannel] = useState<any>(null);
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
          const chs = chanData.channels || [];
          setChannels(chs);

          if (channelParam) {
            const found = chs.find((c: any) => c.id === channelParam || c.name === channelParam);
            setActiveChannel(found || chs[0]);
          } else {
            setActiveChannel(chs[0]);
          }
        }
      } catch (err) {
        console.error('Failed to load chat data:', err);
      } finally {
        setLoading(false);
      }
    }

    if (roomCode) loadData();
  }, [roomCode, channelParam]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#FEF9C3] text-sm font-black text-[#78350F]">
        Loading Campus Channels...
      </div>
    );
  }

  return (
    <CampusShell
      roomCode={roomCode}
      roomTitle={room?.title || 'Vertex GDNA Cohort'}
      currentUser={currentUser}
      channels={channels}
      activeChannelId={activeChannel?.id}
      activeTab="chat"
      roomMembers={room?.members || []}
    >
      {activeChannel ? (
        <ChannelChatView
          channelId={activeChannel.id}
          channelName={activeChannel.name}
          channelType={activeChannel.type}
          channelTopic={activeChannel.topic}
          roomCode={roomCode}
        />
      ) : (
        <div className="p-8 text-center text-sm font-bold text-[#78350F]">
          No channels found in this room.
        </div>
      )}
    </CampusShell>
  );
}
