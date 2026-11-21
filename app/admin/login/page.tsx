'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck, Lock, ArrowRight } from 'lucide-react';
import {
  NEO_BORDER,
  NEO_SHADOW,
  NeoButton,
  NeoInput,
  NeoBadge,
} from '@/components/ui/NeoBrutalPrimitives';

export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      router.push('/admin');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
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
            <NeoBadge variant="dark">Admin Gateway</NeoBadge>
          </div>
          <h1 className="text-2xl font-black uppercase tracking-tight text-[#291509] font-display">
            Mentor Control Center
          </h1>
          <p className="text-xs font-semibold text-[#78350F]">
            Enter the authorized admin master secret to configure proctored course modules, review flags, and supervise student timelines.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-[#DC2626]/15 border-[2px] border-[#DC2626] text-[#DC2626] text-xs font-bold rounded-[2px]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <NeoInput
            label="Admin Master Password"
            type="password"
            placeholder="••••••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <div className="pt-2">
            <NeoButton variant="amber" size="md" fullWidth type="submit" disabled={loading}>
              <Lock className="w-4 h-4" />
              {loading ? 'Authenticating...' : 'Enter Control Center'}
            </NeoButton>
          </div>
        </form>

        <div className="pt-4 border-t border-[#291509]/20 text-center">
          <p className="text-[11px] font-bold text-[#78350F]">
            Default Local Dev Password: <code className="bg-[#FDE047] px-1 py-0.5 border border-[#291509] font-mono text-[#291509]">vertex-admin-gdna</code>
          </p>
        </div>
      </div>
    </main>
  );
}
