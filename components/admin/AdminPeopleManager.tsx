// components/admin/AdminPeopleManager.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { Users, UserPlus, Shield, UserCheck, UserX, Search, Check, AlertTriangle } from 'lucide-react';
import {
  NEO_BORDER,
  NEO_BORDER_SM,
  NEO_SHADOW_SM,
  NeoBadge,
  NeoButton,
  NeoInput,
} from '@/components/ui/NeoBrutalPrimitives';

export function AdminPeopleManager() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [isInviteOpen, setIsInviteOpen] = useState(false);

  // Invite form
  const [userId, setUserId] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('student');
  const [roomCode, setRoomCode] = useState('VTX-94A');
  const [submitting, setSubmitting] = useState(false);

  const loadUsers = async () => {
    try {
      const res = await fetch(`/api/admin/people?role=${roleFilter}&q=${encodeURIComponent(search)}`);
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
      }
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, [roleFilter, search]);

  const handleUpdateRole = async (targetUserId: string, newRole: string) => {
    try {
      const res = await fetch('/api/admin/people', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: targetUserId, role: newRole }),
      });
      if (res.ok) {
        loadUsers();
      } else {
        alert('Failed to update role');
      }
    } catch {
      alert('Error updating user role');
    }
  };

  const handleToggleStatus = async (targetUserId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'active' ? 'suspended' : 'active';
    try {
      const res = await fetch('/api/admin/people', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: targetUserId, status: nextStatus }),
      });
      if (res.ok) {
        loadUsers();
      }
    } catch {
      alert('Failed to update user status');
    }
  };

  const handleInviteUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId.trim() || !email.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/people', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userId,
          name: name || userId,
          email,
          role,
          room_code: roomCode,
        }),
      });

      if (res.ok) {
        setIsInviteOpen(false);
        setUserId('');
        setName('');
        setEmail('');
        loadUsers();
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to create user');
      }
    } catch {
      alert('Error creating user');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 bg-[#FFFBEB] border-[3px] border-[#291509] rounded">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#78350F]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, ID or email..."
            className="w-full bg-transparent text-xs font-bold text-[#291509] outline-none placeholder:text-[#78350F]/50"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="p-1.5 bg-[#FEF9C3] border-[2px] border-[#291509] rounded text-xs font-black uppercase text-[#291509] outline-none"
          >
            <option value="all">All Roles</option>
            <option value="admin">Admins</option>
            <option value="mentor">Mentors</option>
            <option value="student">Students</option>
          </select>

          <NeoButton size="sm" onClick={() => setIsInviteOpen(true)}>
            <UserPlus className="w-3.5 h-3.5" /> Invite / Add User
          </NeoButton>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-[#FFFBEB] border-[3px] border-[#291509] rounded overflow-x-auto shadow-[4px_4px_0px_#291509]">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#FEF9C3] border-b-[2px] border-[#291509] text-[10px] font-black uppercase tracking-wider text-[#291509]">
              <th className="p-3">User & Email</th>
              <th className="p-3">User ID</th>
              <th className="p-3">Role</th>
              <th className="p-3">Status</th>
              <th className="p-3">Enrolled Cohorts</th>
              <th className="p-3">Proctor Flags</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#291509]/10">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center font-bold text-[#78350F]">
                  Loading roster...
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center font-bold text-[#78350F]">
                  No users found matching query.
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-[#FEF9C3]/50 transition-colors">
                  <td className="p-3">
                    <div className="font-black text-[#291509]">{u.name}</div>
                    <div className="text-[11px] text-[#78350F]">{u.email}</div>
                  </td>
                  <td className="p-3 font-mono text-[#78350F]">{u.user_id}</td>
                  <td className="p-3">
                    <select
                      value={u.role}
                      onChange={(e) => handleUpdateRole(u.user_id, e.target.value)}
                      className="p-1 bg-[#FEF9C3] border border-[#291509] rounded text-[11px] font-black uppercase text-[#291509] outline-none"
                    >
                      <option value="student">Student</option>
                      <option value="mentor">Mentor</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="p-3">
                    <button
                      onClick={() => handleToggleStatus(u.user_id, u.status)}
                      className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border border-[#291509] ${
                        u.status === 'active'
                          ? 'bg-[#DCFCE7] text-[#16A34A]'
                          : 'bg-[#FEE2E2] text-[#DC2626]'
                      }`}
                    >
                      {u.status}
                    </button>
                  </td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1">
                      {u.rooms?.map((r: any, idx: number) => (
                        <span
                          key={idx}
                          className="px-1.5 py-0.2 bg-[#FEF9C3] border border-[#291509] rounded text-[10px] font-bold"
                        >
                          {r.code}
                        </span>
                      ))}
                      {(!u.rooms || u.rooms.length === 0) && (
                        <span className="text-[10px] text-[#78350F]/70">No cohorts</span>
                      )}
                    </div>
                  </td>
                  <td className="p-3">
                    {u.pendingFlags > 0 ? (
                      <span className="px-2 py-0.5 bg-[#DC2626] text-white border border-[#291509] rounded text-[10px] font-black">
                        {u.pendingFlags} pending
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-[#16A34A]">Clean</span>
                    )}
                  </td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => handleToggleStatus(u.user_id, u.status)}
                      className="text-[11px] font-bold text-[#78350F] hover:text-[#291509] underline"
                    >
                      {u.status === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Invite Modal */}
      {isInviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#291509]/60 backdrop-blur-sm animate-fade-in">
          <div className={`w-full max-w-md bg-[#FFFBEB] ${NEO_BORDER} rounded p-6 shadow-[6px_6px_0px_#291509]`}>
            <div className="flex items-center justify-between pb-3 border-b-[2px] border-[#291509] mb-4">
              <h3 className="font-black text-sm uppercase tracking-wider text-[#291509] flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#291509]" /> Add Campus User
              </h3>
              <button
                onClick={() => setIsInviteOpen(false)}
                className="text-[#78350F] hover:text-[#291509] font-black"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleInviteUser} className="space-y-3">
              <NeoInput
                label="Unique User ID *"
                placeholder="e.g. sukrut_dusane"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                required
              />

              <NeoInput
                label="Full Name *"
                placeholder="e.g. Sukrut Dusane"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />

              <NeoInput
                label="Email Address *"
                type="email"
                placeholder="e.g. sukrut@saras.ai"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-black uppercase tracking-wider text-[#291509]">
                    System Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="p-2 bg-[#FEF9C3] border-[2px] border-[#291509] rounded text-xs font-bold text-[#291509]"
                  >
                    <option value="student">Student</option>
                    <option value="mentor">Mentor</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>

                <NeoInput
                  label="Assign Cohort"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t-[2px] border-[#291509]">
                <NeoButton
                  type="button"
                  variant="ghost"
                  onClick={() => setIsInviteOpen(false)}
                >
                  Cancel
                </NeoButton>
                <NeoButton type="submit" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Account'}
                </NeoButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
