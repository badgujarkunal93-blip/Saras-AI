'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import NextLink from 'next/link';
import { LogIn, ArrowRight, ShieldCheck, Key } from 'lucide-react';
import {
  NEO_BORDER,
  NEO_SHADOW,
  NeoButton,
  NeoInput,
  NeoBadge,
} from '@/components/ui/NeoBrutalPrimitives';

export default function JoinRoomPage() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;

    setError(null);
    setIsLoading(true);

    try {
      const res = await fetch('/api/rooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim(), name: name.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to join room');
      }

      router.push(`/room/${data.room.code}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FEF9C3] flex items-center justify-center p-4">
      <div
        className={`w-full max-w-md ${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-8 rounded-[2px] space-y-6`}
      >
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <NeoBadge variant="amber">Vertex GDNA</NeoBadge>
            <NeoBadge variant="dark">Course Enrollment</NeoBadge>
          </div>
          <h1 className="text-2xl font-black uppercase tracking-tight text-[#291509] font-display">
            Enroll with Room Code
          </h1>
          <p className="text-xs font-semibold text-[#78350F]">
            Enter the 6-character room invitation code provided by your mentor (e.g. <span className="font-mono font-bold text-[#291509]">VTX-94A</span>).
          </p>
        </div>

        {error && (
          <div className="p-3 bg-[#DC2626]/15 border-[2px] border-[#DC2626] text-[#DC2626] text-xs font-bold rounded-[2px]">
            {error}
          </div>
        )}

        <form onSubmit={handleJoin} className="space-y-4">
          <NeoInput
            label="Room Code"
            placeholder="e.g. VTX-94A"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            required
            className="font-mono font-black text-center tracking-widest text-lg"
          />

          <NeoInput
            label="Your Full Name"
            placeholder="e.g. Sukrut Dusane"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <div className="pt-2">
            <NeoButton variant="amber" size="md" fullWidth type="submit" disabled={isLoading}>
              <LogIn className="w-4 h-4" />
              {isLoading ? 'Verifying Room...' : 'Enter Proctored Classroom'}
            </NeoButton>
          </div>
        </form>

        <div className="pt-4 border-t border-[#291509]/20 flex items-center justify-between text-xs font-bold text-[#78350F]">
          <NextLink href="/dashboard" className="hover:underline">
            ← Back to Dashboard
          </NextLink>
          <NextLink href="/admin/login" className="hover:underline">
            Mentor Portal →
          </NextLink>
        </div>
      </div>
    </main>
  );
}
