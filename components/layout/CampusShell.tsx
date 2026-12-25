// components/layout/CampusShell.tsx
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Shield,
  BookOpen,
  MessageSquare,
  HelpCircle,
  Video,
  FileCheck,
  FolderArchive,
  Trophy,
  Users,
  Search,
  Bell,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  Plus,
  Hash,
  Lock,
  ExternalLink,
  Calendar,
  LogOut,
  Layers,
  Sparkles,
} from 'lucide-react';
import {
  NEO_BORDER,
  NEO_BORDER_SM,
  NEO_SHADOW_SM,
  NeoBadge,
  NeoButton,
} from '@/components/ui/NeoBrutalPrimitives';
import { GlobalSearchModal } from '@/components/ui/GlobalSearchModal';
import { NotificationDropdown } from '@/components/ui/NotificationDropdown';

export interface CampusShellProps {
  children: React.ReactNode;
  roomCode?: string;
  roomTitle?: string;
  currentUser?: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  channels?: Array<{ id: string; name: string; type: string; topic?: string }>;
  activeChannelId?: string;
  activeTab?: 'chat' | 'doubts' | 'modules' | 'assignments' | 'resources' | 'leaderboard' | 'study';
  roomMembers?: Array<{ id: string; user_id: string; user_name: string; role: string }>;
}

export function CampusShell({
  children,
  roomCode = 'VTX-94A',
  roomTitle = 'Vertex GDNA MITAOE',
  currentUser = { id: 'guest', name: 'Student', email: 'student@saras.ai', role: 'student' },
  channels = [],
  activeChannelId,
  activeTab = 'chat',
  roomMembers = [],
}: CampusShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [searchOpen, setSearchOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [isNewChannelModalOpen, setIsNewChannelModalOpen] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelType, setNewChannelType] = useState('text');

  // Keyboard shortcut for ⌘K search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const copyRoomCode = () => {
    navigator.clipboard.writeText(roomCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChannelName.trim()) return;

    try {
      const res = await fetch(`/api/rooms/${roomCode}/channels`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newChannelName,
          type: newChannelType,
        }),
      });

      if (res.ok) {
        setIsNewChannelModalOpen(false);
        setNewChannelName('');
        router.refresh();
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to create channel');
      }
    } catch {
      alert('Error creating channel');
    }
  };

  const isMentorOrAdmin = currentUser.role === 'admin' || currentUser.role === 'mentor';

  const mentors = roomMembers.filter((m) => m.role === 'mentor' || m.role === 'admin');
  const students = roomMembers.filter((m) => m.role === 'student');

  return (
    <div className="flex h-screen w-screen bg-[#F5F3EC] overflow-hidden select-none font-sans">
      <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* ─────────────────────────────────────────────────────────────
          1. DISCORD-STYLE WORKSPACE ICON RAIL (Leftmost, w-16)
          ───────────────────────────────────────────────────────────── */}
      <div className="w-16 bg-[#111218] flex flex-col items-center py-3.5 space-y-3 shrink-0 z-30 border-r-[3px] border-[#111218]">
        {/* Saras AI Logo */}
        <Link
          href={`/room/${roomCode}`}
          className="w-11 h-11 rounded-[2px] bg-[#B8FF3D] border-[2px] border-[#FFFDF7] flex items-center justify-center font-black text-xs text-[#111218] hover:rounded-[8px] transition-all duration-150 shadow-[2px_2px_0px_#FFFDF7]"
          title="Saras AI Campus Home"
        >
          S⚡
        </Link>

        <div className="w-8 h-[2px] bg-[#FFFDF7]/20 rounded-full" />

        {/* Room Cohort Pill */}
        <Link
          href={`/room/${roomCode}`}
          className={`w-11 h-11 rounded-[2px] border-[2px] border-[#FFFDF7] flex items-center justify-center font-mono font-black text-[11px] transition-all shadow-[2px_2px_0px_#FFFDF7] ${
            pathname?.includes(`/room/${roomCode}`)
              ? 'bg-[#8ECC24] text-[#111218]'
              : 'bg-[#565862] text-[#F5F3EC] hover:bg-[#8ECC24] hover:text-[#111218]'
          }`}
          title={`Cohort: ${roomCode}`}
        >
          {roomCode.slice(0, 3)}
        </Link>

        {/* NotebookLM Study Spaces */}
        <Link
          href={`/room/${roomCode}/study`}
          className={`w-11 h-11 rounded-[2px] border-[2px] border-[#FFFDF7] flex items-center justify-center transition-all shadow-[2px_2px_0px_#FFFDF7] ${
            activeTab === 'study' || pathname?.includes('/study')
              ? 'bg-[#B8FF3D] text-[#111218]'
              : 'bg-[#565862] text-[#F5F3EC] hover:bg-[#B8FF3D] hover:text-[#111218]'
          }`}
          title="NotebookLM AI Study Spaces"
        >
          <BookOpen className="w-5 h-5" />
        </Link>

        {/* Admin Control Center (Only for Admin/Mentor) */}
        {isMentorOrAdmin && (
          <Link
            href="/admin"
            className={`w-11 h-11 rounded-[2px] border-[2px] border-[#FFFDF7] flex items-center justify-center transition-all shadow-[2px_2px_0px_#FFFDF7] ${
              pathname?.startsWith('/admin')
                ? 'bg-[#DC2626] text-white'
                : 'bg-[#565862] text-[#F5F3EC] hover:bg-[#DC2626] hover:text-white'
            }`}
            title="Admin Control Center & Proctor Monitor"
          >
            <Shield className="w-5 h-5" />
          </Link>
        )}

        {/* Bottom User Avatar */}
        <div className="mt-auto flex flex-col items-center gap-2">
          <div
            className="w-10 h-10 rounded-[2px] bg-[#F5F3EC] border-[2px] border-[#FFFDF7] flex items-center justify-center font-black text-xs text-[#111218] relative"
            title={`${currentUser.name} (${currentUser.role})`}
          >
            {currentUser.name.slice(0, 2).toUpperCase()}
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#16A34A] border-[1.5px] border-[#111218]" />
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. CHANNELS & ACADEMIC NAV SIDEBAR (w-60, #FFFDF7)
          ───────────────────────────────────────────────────────────── */}
      <div className="w-60 bg-[#FFFDF7] border-r-[3px] border-[#111218] flex flex-col shrink-0 z-20">
        {/* Cohort Header */}
        <div className="p-3.5 border-b-[3px] border-[#111218] bg-[#F5F3EC] flex items-center justify-between">
          <div className="min-w-0">
            <h3 className="font-black text-xs text-[#111218] uppercase tracking-wider truncate font-display">
              {roomTitle}
            </h3>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="font-mono text-[10px] font-black px-1 bg-[#FFFDF7] border border-[#111218] rounded text-[#565862]">
                {roomCode}
              </span>
              <button
                onClick={copyRoomCode}
                title="Copy Room Join Code"
                className="text-[10px] text-[#565862] hover:text-[#111218] font-bold flex items-center gap-0.5"
              >
                {copiedCode ? <Check className="w-3 h-3 text-[#16A34A]" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Groups */}
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {/* TEXT CHANNELS */}
          <div>
            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-[#565862] px-1 mb-1.5">
              <span>Text Channels</span>
              {isMentorOrAdmin && (
                <button
                  onClick={() => setIsNewChannelModalOpen(true)}
                  className="hover:text-[#111218] p-0.5"
                  title="Create Channel"
                >
                  <Plus className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="space-y-0.5">
              {channels.map((ch) => {
                const isAnnouncement = ch.type === 'announcement';
                const isActive = activeTab === 'chat' && activeChannelId === ch.id;

                return (
                  <Link
                    key={ch.id}
                    href={`/room/${roomCode}/chat?channel=${ch.id}`}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-[2px] text-xs font-bold transition-all ${
                      isActive
                        ? 'bg-[#B8FF3D] text-[#111218] border-[2px] border-[#111218]'
                        : 'text-[#111218] hover:bg-[#F5F3EC]'
                    }`}
                  >
                    {isAnnouncement ? (
                      <Lock className="w-3.5 h-3.5 text-[#8ECC24] shrink-0" />
                    ) : (
                      <Hash className="w-3.5 h-3.5 text-[#565862] shrink-0" />
                    )}
                    <span className="truncate">{ch.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* ACADEMICS & WORKSPACES */}
          <div>
            <div className="text-[10px] font-black uppercase tracking-wider text-[#565862] px-1 mb-1.5">
              Academics & Tools
            </div>

            <div className="space-y-0.5">
              {/* Doubt Desk */}
              <Link
                href={`/room/${roomCode}/doubts`}
                className={`flex items-center justify-between px-2.5 py-1.5 rounded-[2px] text-xs font-bold transition-all ${
                  activeTab === 'doubts'
                    ? 'bg-[#B8FF3D] text-[#111218] border-[2px] border-[#111218]'
                    : 'text-[#111218] hover:bg-[#F5F3EC]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <HelpCircle className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                  <span className="truncate">Doubt Desk</span>
                </div>
                <span className="text-[9px] font-black px-1.5 py-0.2 bg-[#F5F3EC] border border-[#111218] rounded">
                  Q&A
                </span>
              </Link>

              {/* Study Spaces (NotebookLM) */}
              <Link
                href={`/room/${roomCode}/study`}
                className={`flex items-center justify-between px-2.5 py-1.5 rounded-[2px] text-xs font-bold transition-all ${
                  activeTab === 'study'
                    ? 'bg-[#B8FF3D] text-[#111218] border-[2px] border-[#111218]'
                    : 'text-[#111218] hover:bg-[#F5F3EC]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles className="w-3.5 h-3.5 text-[#8ECC24] shrink-0" />
                  <span className="truncate">AI Study Spaces</span>
                </div>
                <span className="text-[9px] font-black px-1.5 py-0.2 bg-[#B8FF3D] border border-[#111218] rounded">
                  RAG
                </span>
              </Link>

              {/* Learning Modules */}
              <Link
                href={`/room/${roomCode}/modules`}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-[2px] text-xs font-bold transition-all ${
                  activeTab === 'modules'
                    ? 'bg-[#B8FF3D] text-[#111218] border-[2px] border-[#111218]'
                    : 'text-[#111218] hover:bg-[#F5F3EC]'
                }`}
              >
                <Video className="w-3.5 h-3.5 text-[#111218] shrink-0" />
                <span className="truncate">Learning Modules</span>
              </Link>

              {/* Assignments */}
              <Link
                href={`/room/${roomCode}/assignments`}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-[2px] text-xs font-bold transition-all ${
                  activeTab === 'assignments'
                    ? 'bg-[#B8FF3D] text-[#111218] border-[2px] border-[#111218]'
                    : 'text-[#111218] hover:bg-[#F5F3EC]'
                }`}
              >
                <FileCheck className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                <span className="truncate">Assignments</span>
              </Link>

              {/* Resources */}
              <Link
                href={`/room/${roomCode}/resources`}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-[2px] text-xs font-bold transition-all ${
                  activeTab === 'resources'
                    ? 'bg-[#B8FF3D] text-[#111218] border-[2px] border-[#111218]'
                    : 'text-[#111218] hover:bg-[#F5F3EC]'
                }`}
              >
                <FolderArchive className="w-3.5 h-3.5 text-[#565862] shrink-0" />
                <span className="truncate">Resources</span>
              </Link>

              {/* Leaderboard */}
              <Link
                href={`/room/${roomCode}/leaderboard`}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-[2px] text-xs font-bold transition-all ${
                  activeTab === 'leaderboard'
                    ? 'bg-[#B8FF3D] text-[#111218] border-[2px] border-[#111218]'
                    : 'text-[#111218] hover:bg-[#F5F3EC]'
                }`}
              >
                <Trophy className="w-3.5 h-3.5 text-[#8ECC24] shrink-0" />
                <span className="truncate">Leaderboard</span>
              </Link>
            </div>
          </div>
        </div>

        {/* User Status Bar at Sidebar bottom */}
        <div className="p-3 border-t-[3px] border-[#111218] bg-[#F5F3EC] flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-[2px] bg-[#111218] text-[#F5F3EC] font-bold text-xs flex items-center justify-center shrink-0">
              {currentUser.name.slice(0, 1)}
            </div>
            <div className="min-w-0">
              <div className="font-black text-xs text-[#111218] truncate">{currentUser.name}</div>
              <div className="text-[10px] font-bold text-[#565862] uppercase">{currentUser.role}</div>
            </div>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          3. MAIN CONTENT CONTAINER (Top Bar + Main Body + Context Panel)
          ───────────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[#F5F3EC]">
        {/* Top Header Bar */}
        <header className="h-14 px-4 sm:px-6 border-b-[3px] border-[#111218] bg-[#FFFDF7] flex items-center justify-between shrink-0 z-10">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 font-black text-xs text-[#111218] uppercase tracking-wider">
            <span>{roomCode}</span>
            <span>/</span>
            <span className="text-[#565862]">
              {activeTab === 'chat' ? `#${channels.find((c) => c.id === activeChannelId)?.name || 'general'}` : activeTab}
            </span>
          </div>

          {/* Center Search Button (⌘K) */}
          <button
            onClick={() => setSearchOpen(true)}
            className={`hidden md:flex items-center gap-3 px-3 py-1.5 bg-[#F5F3EC] ${NEO_BORDER_SM} rounded-[2px] text-xs font-bold text-[#565862] hover:bg-[#B8FF3D] hover:text-[#111218] transition-all`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search campus (modules, doubts, channels)...</span>
            <kbd className="px-1.5 py-0.2 bg-[#FFFDF7] border border-[#111218] rounded text-[10px] font-mono">
              ⌘K
            </kbd>
          </button>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2.5">
            <NotificationDropdown />

            <button
              onClick={() => setRightPanelOpen(!rightPanelOpen)}
              className={`p-2 bg-[#FFFDF7] ${NEO_BORDER_SM} rounded-[2px] hover:bg-[#F5F3EC] text-[#111218]`}
              title="Toggle Members & Resources Panel"
            >
              <Users className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Viewport & Right Inspector Panel */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Main Content Workspace */}
          <main className="flex-1 min-w-0 h-full overflow-hidden flex flex-col">
            {children}
          </main>

          {/* Right Inspector Panel (Discord Contextual Members & Deadlines) */}
          {rightPanelOpen && (
            <aside className="hidden lg:flex w-64 xl:w-72 bg-[#F5F3EC]/50 border-l-[3px] border-[#111218] flex-col shrink-0 overflow-y-auto p-4 space-y-4">
              {/* Proctor Subsystem Status Indicator */}
              <div className="p-3 bg-[#FFFDF7] border-[2px] border-[#111218] rounded">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] animate-pulse" />
                  <span className="font-black text-xs uppercase tracking-wider text-[#111218]">
                    Proctor Active
                  </span>
                </div>
                <p className="text-[11px] text-[#565862] font-medium leading-tight">
                  MediaPipe Face Mesh + 1.0x Rate Lock & Checkpoints enforced.
                </p>
              </div>

              {/* Mentors */}
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-[#565862] mb-2">
                  Mentors & Faculty ({mentors.length || 1})
                </div>
                <div className="space-y-1.5">
                  {mentors.length === 0 ? (
                    <div className="flex items-center gap-2 p-1.5 bg-[#FFFDF7] border border-[#111218] rounded text-xs font-bold text-[#111218]">
                      <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
                      <span>Mentor Lead</span>
                      <NeoBadge variant="amber" className="text-[8px] py-0 ml-auto">
                        Lead
                      </NeoBadge>
                    </div>
                  ) : (
                    mentors.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center gap-2 p-1.5 bg-[#FFFDF7] border border-[#111218] rounded text-xs font-bold text-[#111218]"
                      >
                        <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
                        <span className="truncate">{m.user_name}</span>
                        <NeoBadge variant="amber" className="text-[8px] py-0 ml-auto">
                          Mentor
                        </NeoBadge>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Students Online */}
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-[#565862] mb-2">
                  Enrolled Students ({students.length || 0})
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {students.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center gap-2 p-1.5 bg-[#FFFDF7] border border-[#111218] rounded text-xs font-semibold text-[#111218]"
                    >
                      <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
                      <span className="truncate">{s.user_name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Create Channel Modal */}
      {isNewChannelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111218]/60 backdrop-blur-sm animate-fade-in">
          <div className={`w-full max-w-sm bg-[#FFFDF7] ${NEO_BORDER} ${NEO_SHADOW_SM} rounded p-5`}>
            <h3 className="font-black text-sm uppercase tracking-wider text-[#111218] mb-3">
              Create Channel
            </h3>
            <form onSubmit={handleCreateChannel} className="space-y-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-black uppercase tracking-wider text-[#111218]">
                  Channel Name
                </label>
                <input
                  type="text"
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  placeholder="e.g. project-showcase"
                  required
                  className="p-2 bg-[#F5F3EC] border-[2px] border-[#111218] rounded text-xs font-bold text-[#111218] outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-black uppercase tracking-wider text-[#111218]">
                  Type
                </label>
                <select
                  value={newChannelType}
                  onChange={(e) => setNewChannelType(e.target.value)}
                  className="p-2 bg-[#F5F3EC] border-[2px] border-[#111218] rounded text-xs font-bold text-[#111218] outline-none"
                >
                  <option value="text">Text Channel (General discussion)</option>
                  <option value="announcement">Announcement (Mentors only)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <NeoButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsNewChannelModalOpen(false)}
                >
                  Cancel
                </NeoButton>
                <NeoButton size="sm" type="submit">
                  Create
                </NeoButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
