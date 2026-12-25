// app/room/[code]/study/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Plus, BookOpen, Sparkles, Layers, ArrowRight } from 'lucide-react';
import { CampusShell } from '@/components/layout/CampusShell';
import { NotebookLMWorkspace } from '@/components/study/NotebookLMWorkspace';
import {
  NEO_BORDER,
  NEO_SHADOW_SM,
  NeoButton,
  NeoBadge,
  NeoInput,
} from '@/components/ui/NeoBrutalPrimitives';

export default function RoomStudyPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const roomCode = (params?.code as string)?.toUpperCase();
  const spaceIdParam = searchParams.get('space_id');

  const [room, setRoom] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(undefined);
  const [channels, setChannels] = useState<any[]>([]);
  const [spaces, setSpaces] = useState<any[]>([]);
  const [activeSpaceId, setActiveSpaceId] = useState<string | null>(spaceIdParam);
  const [loading, setLoading] = useState(true);

  // New Space Modal
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  const loadSpaces = async () => {
    try {
      const res = await fetch('/api/study-spaces');
      if (res.ok) {
        const data = await res.json();
        setSpaces(data.spaces || []);
        if (!activeSpaceId && data.spaces?.length > 0) {
          setActiveSpaceId(data.spaces[0].id);
        }
      }
    } catch {
      // Ignore
    }
  };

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

        await loadSpaces();
      } catch (err) {
        console.error('Failed to load study space data:', err);
      } finally {
        setLoading(false);
      }
    }

    if (roomCode) loadData();
  }, [roomCode]);

  const handleCreateSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    setCreating(true);
    try {
      const res = await fetch('/api/study-spaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle,
          description: newDesc,
          is_shared: true,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setIsNewOpen(false);
        setNewTitle('');
        setNewDesc('');
        await loadSpaces();
        if (data.space) setActiveSpaceId(data.space.id);
      }
    } catch {
      alert('Failed to create study space');
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#F5F3EC] text-sm font-black text-[#565862]">
        Loading AI Study Spaces...
      </div>
    );
  }

  return (
    <CampusShell
      roomCode={roomCode}
      roomTitle={room?.title || 'Vertex GDNA Cohort'}
      currentUser={currentUser}
      channels={channels}
      activeTab="study"
      roomMembers={room?.members || []}
    >
      {activeSpaceId ? (
        <NotebookLMWorkspace spaceId={activeSpaceId} />
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#FFFDF7]">
          <div className="p-4 bg-[#F5F3EC] border-[3px] border-[#111218] rounded mb-3">
            <Sparkles className="w-10 h-10 text-[#111218]" />
          </div>
          <h2 className="font-black text-xl text-[#111218]">
            NotebookLM AI Study Spaces
          </h2>
          <p className="text-xs text-[#565862] max-w-md mt-1 mb-4 font-medium">
            Upload course slides, research papers, and technical transcripts to ground your AI assistant with exact source citations.
          </p>
          <NeoButton onClick={() => setIsNewOpen(true)}>
            <Plus className="w-4 h-4" /> Create First Study Space
          </NeoButton>
        </div>
      )}

      {/* New Space Modal */}
      {isNewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111218]/60 backdrop-blur-sm animate-fade-in">
          <div className={`w-full max-w-md bg-[#FFFDF7] ${NEO_BORDER} rounded p-6 shadow-[6px_6px_0px_#111218]`}>
            <div className="flex items-center justify-between pb-3 border-b-[2px] border-[#111218] mb-4">
              <h3 className="font-black text-sm uppercase tracking-wider text-[#111218] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#8ECC24]" /> New AI Study Space
              </h3>
              <button
                onClick={() => setIsNewOpen(false)}
                className="text-[#565862] hover:text-[#111218] font-black"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreateSpace} className="space-y-3">
              <NeoInput
                label="Study Space Title *"
                placeholder="e.g. Deep Learning & Transformer Foundations"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
              />

              <div className="flex flex-col gap-1">
                <label className="text-xs font-black uppercase tracking-wider text-[#111218]">
                  Description / Topic Focus
                </label>
                <textarea
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="e.g. Attention mechanism, backprop derivations, and PyTorch implementations..."
                  className="p-3 bg-[#FFFDF7] border-[2px] border-[#111218] rounded text-sm text-[#111218] outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t-[2px] border-[#111218]">
                <NeoButton
                  type="button"
                  variant="ghost"
                  onClick={() => setIsNewOpen(false)}
                >
                  Cancel
                </NeoButton>
                <NeoButton type="submit" disabled={creating}>
                  {creating ? 'Creating...' : 'Create Space'}
                </NeoButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </CampusShell>
  );
}
