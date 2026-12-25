'use client';

import React, { useState } from 'react';
import { Copy, Plus, Users, BookOpen, Check, Layers } from 'lucide-react';
import {
  NEO_BORDER,
  NEO_SHADOW,
  NEO_SHADOW_SM,
  NeoButton,
  NeoCard,
  NeoInput,
  NeoBadge,
} from '@/components/ui/NeoBrutalPrimitives';

interface Room {
  id: string;
  code: string;
  title: string;
  description?: string | null;
  created_at: string;
  _count?: {
    members: number;
    modules: number;
    resources: number;
  };
}

interface AdminRoomBuilderProps {
  rooms: Room[];
  onRoomCreated: () => void;
}

export function AdminRoomBuilder({ rooms, onRoomCreated }: AdminRoomBuilderProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setIsSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create room');
      }

      setSuccess(`Room created with unique code: ${data.room.code}`);
      setTitle('');
      setDescription('');
      onRoomCreated();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Create Room Card */}
      <NeoCard variant="surface" elevation="md">
        <div className="flex items-center gap-2 mb-4">
          <Layers className="w-5 h-5 text-[#78350F]" />
          <h3 className="text-base font-black uppercase tracking-tight font-display text-[#291509]">
            Create New Learning Room
          </h3>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-[#DC2626]/15 border-[2px] border-[#DC2626] text-[#DC2626] text-xs font-bold rounded-[2px]">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 bg-[#16A34A]/15 border-[2px] border-[#16A34A] text-[#16A34A] text-xs font-bold rounded-[2px]">
            {success}
          </div>
        )}

        <form onSubmit={handleCreateRoom} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <NeoInput
              label="Room Title"
              placeholder="e.g. Vertex GDNA Deep Learning Batch 2026"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <NeoInput
              label="Description (Optional)"
              placeholder="e.g. Proctored Deep Learning & PyTorch Course"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="flex justify-end">
            <NeoButton variant="amber" size="sm" type="submit" disabled={isSubmitting}>
              <Plus className="w-4 h-4" />
              {isSubmitting ? 'Generating Room...' : 'Generate Room & Join Code'}
            </NeoButton>
          </div>
        </form>
      </NeoCard>

      {/* Active Rooms Grid */}
      <div>
        <h4 className="text-sm font-black uppercase tracking-wider text-[#291509] font-display mb-3">
          Active Rooms & Join Codes ({rooms.length})
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rooms.map((room) => (
            <div
              key={room.id}
              className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} p-4 rounded-[2px] flex flex-col justify-between`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-sm font-black text-[#291509] bg-[#FDE047] px-2 py-0.5 border border-[#291509]">
                    {room.code}
                  </span>
                  <button
                    onClick={() => copyCode(room.code)}
                    className="p-1 border border-[#291509] bg-[#FEF9C3] hover:bg-[#FDE047] text-[#291509] rounded-[2px] text-xs flex items-center gap-1 font-bold"
                  >
                    {copiedCode === room.code ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#16A34A]" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy Code
                      </>
                    )}
                  </button>
                </div>

                <h5 className="font-black text-sm text-[#291509] leading-snug line-clamp-2">
                  {room.title}
                </h5>
                {room.description && (
                  <p className="text-xs text-[#78350F] mt-1 line-clamp-2">{room.description}</p>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-[#291509]/20 flex items-center justify-between text-xs font-bold text-[#78350F]">
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" /> {room._count?.members ?? 0} Students
                </span>
                <span className="flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5" /> {room._count?.modules ?? 0} Modules
                </span>
              </div>
            </div>
          ))}

          {rooms.length === 0 && (
            <div className="col-span-full p-8 border-2 border-dashed border-[#291509]/30 text-center text-xs font-bold text-[#78350F]">
              No rooms created yet. Generate your first learning room above.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
