'use client';

import React, { useState, useEffect, useCallback } from 'react';
import NextLink from 'next/link';
import {
  ShieldAlert,
  Layers,
  Sparkles,
  Users,
  Video,
  LogOut,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import {
  NEO_BORDER,
  NEO_SHADOW,
  NEO_SHADOW_SM,
  NeoButton,
  NeoBadge,
} from '@/components/ui/NeoBrutalPrimitives';
import { AdminRoomBuilder } from '@/components/admin/AdminRoomBuilder';
import { AdminVideoSplitter } from '@/components/admin/AdminVideoSplitter';
import { AdminProctorMonitor } from '@/components/admin/AdminProctorMonitor';

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<'monitor' | 'rooms' | 'builder'>('monitor');
  const [data, setData] = useState<{
    students: any[];
    flags: any[];
    leaderboard: any[];
    submissions: any[];
    community: any[];
    rooms: any[];
    modules: any[];
  } | null>(null);

  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/monitoring');
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (err) {
      console.warn('Failed to load admin monitoring metrics:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 10000); // 10s auto-refresh
    return () => clearInterval(interval);
  }, [loadData]);

  const handleLogout = async () => {
    await fetch('/api/admin/login', { method: 'DELETE' });
    window.location.href = '/admin/login';
  };

  return (
    <main className="min-h-screen bg-[#FEF9C3] text-[#291509] p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Bar */}
        <header
          className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-6 rounded-[2px] flex flex-col md:flex-row md:items-center justify-between gap-4`}
        >
          <div>
            <div className="flex items-center gap-2 mb-1">
              <NeoBadge variant="amber">Vertex GDNA</NeoBadge>
              <NeoBadge variant="dark">Admin Console</NeoBadge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight font-display text-[#291509]">
              Mentor Supervision & Course Orchestrator
            </h1>
            <p className="text-xs text-[#78350F] font-semibold mt-1">
              Manage learning rooms, inject course videos, run AI auto-splitting, and monitor live proctoring flags.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <NextLink href="/dashboard">
              <NeoButton variant="secondary" size="sm">
                <ExternalLink className="w-3.5 h-3.5" />
                Student View
              </NeoButton>
            </NextLink>

            <NeoButton variant="dark" size="sm" onClick={handleLogout}>
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </NeoButton>
          </div>
        </header>

        {/* Live Metrics Overview Cards */}
        {data && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} p-4 rounded-[2px]`}>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#78350F] font-display">
                Active Rooms
              </span>
              <p className="text-2xl font-black font-mono mt-1 text-[#291509]">
                {data.rooms.length}
              </p>
            </div>

            <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} p-4 rounded-[2px]`}>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#78350F] font-display">
                Enrolled Students
              </span>
              <p className="text-2xl font-black font-mono mt-1 text-[#291509]">
                {data.students.length}
              </p>
            </div>

            <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} p-4 rounded-[2px]`}>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#78350F] font-display">
                Published Modules
              </span>
              <p className="text-2xl font-black font-mono mt-1 text-[#291509]">
                {data.modules.length}
              </p>
            </div>

            <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} p-4 rounded-[2px]`}>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#DC2626] font-display">
                Proctor Flags Logged
              </span>
              <p className="text-2xl font-black font-mono mt-1 text-[#DC2626]">
                {data.flags.length}
              </p>
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex border-b-[3px] border-[#291509] gap-2">
          <button
            onClick={() => setActiveTab('monitor')}
            className={`px-5 py-2.5 font-display font-black text-xs uppercase tracking-wider border-t-[3px] border-l-[3px] border-r-[3px] border-[#291509] rounded-t-[2px] transition-all ${
              activeTab === 'monitor'
                ? 'bg-[#FDE047] text-[#291509] shadow-[3px_-2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#78350F] hover:bg-[#FEF9C3]'
            }`}
          >
            Live Proctor & Chat Audit
          </button>
          <button
            onClick={() => setActiveTab('rooms')}
            className={`px-5 py-2.5 font-display font-black text-xs uppercase tracking-wider border-t-[3px] border-l-[3px] border-r-[3px] border-[#291509] rounded-t-[2px] transition-all ${
              activeTab === 'rooms'
                ? 'bg-[#FDE047] text-[#291509] shadow-[3px_-2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#78350F] hover:bg-[#FEF9C3]'
            }`}
          >
            Rooms & Join Codes
          </button>
          <button
            onClick={() => setActiveTab('builder')}
            className={`px-5 py-2.5 font-display font-black text-xs uppercase tracking-wider border-t-[3px] border-l-[3px] border-r-[3px] border-[#291509] rounded-t-[2px] transition-all ${
              activeTab === 'builder'
                ? 'bg-[#FDE047] text-[#291509] shadow-[3px_-2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#78350F] hover:bg-[#FEF9C3]'
            }`}
          >
            AI Video Splitter & Modules
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === 'monitor' && data && (
          <AdminProctorMonitor
            students={data.students}
            flags={data.flags}
            submissions={data.submissions}
            community={data.community}
            onRefresh={loadData}
          />
        )}

        {activeTab === 'rooms' && data && (
          <AdminRoomBuilder rooms={data.rooms} onRoomCreated={loadData} />
        )}

        {activeTab === 'builder' && data && (
          <AdminVideoSplitter rooms={data.rooms} onModulePublished={loadData} />
        )}
      </div>
    </main>
  );
}
