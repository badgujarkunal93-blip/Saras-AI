// app/admin/page.tsx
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
  FolderArchive,
  UserCheck,
  FileText,
  Clock,
  Shield,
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
import { AdminPeopleManager } from '@/components/admin/AdminPeopleManager';
import { AdminContentManager } from '@/components/admin/AdminContentManager';
import { AdminAuditLogs } from '@/components/admin/AdminAuditLogs';
import { AdminBatchManager } from '@/components/admin/AdminBatchManager';
import { AdminTaskManager } from '@/components/admin/AdminTaskManager';

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<
    'monitor' | 'people' | 'batches' | 'tasks' | 'rooms' | 'content' | 'builder' | 'audit'
  >('monitor');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const tab = new URLSearchParams(window.location.search).get('tab');
    const allowed = new Set([
      'monitor',
      'people',
      'batches',
      'tasks',
      'rooms',
      'content',
      'builder',
      'audit',
    ]);
    if (tab && allowed.has(tab)) {
      setActiveTab(tab as typeof activeTab);
    }
  }, []);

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
              <NeoBadge variant="dark">Central Command</NeoBadge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight font-display text-[#291509]">
              Unified Campus Control Center
            </h1>
            <p className="text-xs text-[#78350F] font-semibold mt-1">
              Supervise student integrity, orchestrate cohort rooms, manage faculty RBAC permissions, and ingest video modules.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <NextLink href="/room/VTX-94A">
              <NeoButton variant="secondary" size="sm">
                <ExternalLink className="w-3.5 h-3.5" />
                Campus Workspace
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
                Active Cohorts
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
                Course Modules
              </span>
              <p className="text-2xl font-black font-mono mt-1 text-[#291509]">
                {data.modules.length}
              </p>
            </div>

            <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} p-4 rounded-[2px]`}>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#DC2626] font-display">
                Proctor Flags
              </span>
              <p className="text-2xl font-black font-mono mt-1 text-[#DC2626]">
                {data.flags.length}
              </p>
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex border-b-[3px] border-[#291509] gap-1.5 overflow-x-auto">
          <button
            onClick={() => setActiveTab('monitor')}
            className={`px-4 py-2 font-display font-black text-xs uppercase tracking-wider border-t-[3px] border-l-[3px] border-r-[3px] border-[#291509] rounded-t-[2px] transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'monitor'
                ? 'bg-[#FDE047] text-[#291509] shadow-[3px_-2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#78350F] hover:bg-[#FEF9C3]'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Proctor & Integrity</span>
          </button>

          <button
            onClick={() => setActiveTab('people')}
            className={`px-4 py-2 font-display font-black text-xs uppercase tracking-wider border-t-[3px] border-l-[3px] border-r-[3px] border-[#291509] rounded-t-[2px] transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'people'
                ? 'bg-[#FDE047] text-[#291509] shadow-[3px_-2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#78350F] hover:bg-[#FEF9C3]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>People & Roles</span>
          </button>

          <button
            onClick={() => setActiveTab('batches')}
            className={`px-4 py-2 font-display font-black text-xs uppercase tracking-wider border-t-[3px] border-l-[3px] border-r-[3px] border-[#291509] rounded-t-[2px] transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'batches'
                ? 'bg-[#FDE047] text-[#291509] shadow-[3px_-2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#78350F] hover:bg-[#FEF9C3]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>FY Batches</span>
          </button>

          <button
            onClick={() => setActiveTab('tasks')}
            className={`px-4 py-2 font-display font-black text-xs uppercase tracking-wider border-t-[3px] border-l-[3px] border-r-[3px] border-[#291509] rounded-t-[2px] transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'tasks'
                ? 'bg-[#FDE047] text-[#291509] shadow-[3px_-2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#78350F] hover:bg-[#FEF9C3]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Tasks & Scoring Rules</span>
          </button>

          <button
            onClick={() => setActiveTab('rooms')}
            className={`px-4 py-2 font-display font-black text-xs uppercase tracking-wider border-t-[3px] border-l-[3px] border-r-[3px] border-[#291509] rounded-t-[2px] transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'rooms'
                ? 'bg-[#FDE047] text-[#291509] shadow-[3px_-2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#78350F] hover:bg-[#FEF9C3]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Rooms & Cohorts</span>
          </button>

          <button
            onClick={() => setActiveTab('content')}
            className={`px-4 py-2 font-display font-black text-xs uppercase tracking-wider border-t-[3px] border-l-[3px] border-r-[3px] border-[#291509] rounded-t-[2px] transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'content'
                ? 'bg-[#FDE047] text-[#291509] shadow-[3px_-2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#78350F] hover:bg-[#FEF9C3]'
            }`}
          >
            <FolderArchive className="w-3.5 h-3.5" />
            <span>Content Assets</span>
          </button>

          <button
            onClick={() => setActiveTab('builder')}
            className={`px-4 py-2 font-display font-black text-xs uppercase tracking-wider border-t-[3px] border-l-[3px] border-r-[3px] border-[#291509] rounded-t-[2px] transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'builder'
                ? 'bg-[#FDE047] text-[#291509] shadow-[3px_-2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#78350F] hover:bg-[#FEF9C3]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Curriculum Splitter</span>
          </button>

          <button
            onClick={() => setActiveTab('audit')}
            className={`px-4 py-2 font-display font-black text-xs uppercase tracking-wider border-t-[3px] border-l-[3px] border-r-[3px] border-[#291509] rounded-t-[2px] transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'audit'
                ? 'bg-[#FDE047] text-[#291509] shadow-[3px_-2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#78350F] hover:bg-[#FEF9C3]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Audit Trail</span>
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

        {activeTab === 'people' && <AdminPeopleManager />}

        {activeTab === 'batches' && <AdminBatchManager />}

        {activeTab === 'tasks' && <AdminTaskManager />}

        {activeTab === 'rooms' && data && (
          <AdminRoomBuilder rooms={data.rooms} onRoomCreated={loadData} />
        )}

        {activeTab === 'content' && <AdminContentManager />}

        {activeTab === 'builder' && data && (
          <AdminVideoSplitter rooms={data.rooms} onModulePublished={loadData} />
        )}

        {activeTab === 'audit' && <AdminAuditLogs />}
      </div>
    </main>
  );
}
