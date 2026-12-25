// components/admin/AdminAuditLogs.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { Shield, Clock, Search, Filter } from 'lucide-react';
import { NEO_BORDER, NeoBadge } from '@/components/ui/NeoBrutalPrimitives';

export function AdminAuditLogs() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [entityFilter, setEntityFilter] = useState('all');

  const loadLogs = async () => {
    try {
      const url = entityFilter === 'all' ? '/api/admin/audit-logs' : `/api/admin/audit-logs?entity_type=${entityFilter}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
      }
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [entityFilter]);

  const getActionBadgeVariant = (action: string) => {
    if (action.includes('SUSPEND') || action.includes('DELETE') || action.includes('FLAG')) {
      return 'danger';
    }
    if (action.includes('CREATE') || action.includes('RESOLVE')) {
      return 'success';
    }
    if (action.includes('UPDATE')) {
      return 'amber';
    }
    return 'yellow';
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="flex items-center justify-between p-4 bg-[#FFFBEB] border-[3px] border-[#291509] rounded">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#291509]" />
          <span className="font-black text-xs uppercase tracking-wider text-[#291509]">
            System Security & Action Audit Trail
          </span>
        </div>

        <select
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          className="p-1.5 bg-[#FEF9C3] border-[2px] border-[#291509] rounded text-xs font-black uppercase text-[#291509] outline-none"
        >
          <option value="all">All Operations</option>
          <option value="user">User Changes</option>
          <option value="room">Room Changes</option>
          <option value="channel">Channel Changes</option>
          <option value="doubt">Doubt Resolutions</option>
          <option value="file">File Uploads</option>
        </select>
      </div>

      {/* Logs Table */}
      <div className="bg-[#FFFBEB] border-[3px] border-[#291509] rounded overflow-x-auto shadow-[4px_4px_0px_#291509]">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#FEF9C3] border-b-[2px] border-[#291509] text-[10px] font-black uppercase tracking-wider text-[#291509]">
              <th className="p-3">Timestamp</th>
              <th className="p-3">Actor</th>
              <th className="p-3">Action</th>
              <th className="p-3">Target Entity</th>
              <th className="p-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#291509]/10">
            {loading ? (
              <tr>
                <td colSpan={5} className="p-8 text-center font-bold text-[#78350F]">
                  Loading security audit trail...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center font-bold text-[#78350F]">
                  No audit logs recorded for this filter.
                </td>
              </tr>
            ) : (
              logs.map((l) => (
                <tr key={l.id} className="hover:bg-[#FEF9C3]/50 transition-colors font-mono">
                  <td className="p-3 text-[11px] text-[#78350F] whitespace-nowrap">
                    {new Date(l.created_at).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </td>
                  <td className="p-3">
                    <span className="font-black text-[#291509]">{l.actor_name}</span>
                    <span className="text-[10px] text-[#78350F] block">({l.actor_role})</span>
                  </td>
                  <td className="p-3">
                    <NeoBadge variant={getActionBadgeVariant(l.action)} className="text-[9px] py-0">
                      {l.action}
                    </NeoBadge>
                  </td>
                  <td className="p-3 text-[11px]">
                    <span className="font-bold text-[#291509] uppercase">{l.entity_type}</span>: {l.entity_id}
                  </td>
                  <td className="p-3 text-[11px] text-[#78350F] font-sans max-w-xs truncate">
                    {l.details ? JSON.stringify(l.details) : '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
