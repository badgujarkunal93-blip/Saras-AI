// components/admin/AdminBatchManager.tsx
'use client';

import React, { useState, useEffect } from 'react';
import {
  Users,
  Plus,
  Trash2,
  Layers,
  GraduationCap,
  Calendar,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  NEO_BORDER,
  NEO_BORDER_SM,
  NEO_SHADOW,
  NEO_SHADOW_SM,
  NeoButton,
  NeoBadge,
  NeoInput,
} from '@/components/ui/NeoBrutalPrimitives';

export function AdminBatchManager() {
  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    division: 'Division 1',
    academic_year: '2025-2026',
    mentor_name: 'Lead Mentor',
  });
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchBatches = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/batches');
      if (res.ok) {
        const json = await res.json();
        setBatches(json.batches || []);
      }
    } catch (err) {
      console.warn('Failed to load batches:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBatches();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);

    try {
      const res = await fetch('/api/admin/batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create batch');
      }

      setStatusMsg({ text: `Batch "${data.batch.name}" created successfully!`, type: 'success' });
      setShowCreateModal(false);
      setFormData({
        name: '',
        code: '',
        division: 'Division 1',
        academic_year: '2025-2026',
        mentor_name: 'Lead Mentor',
      });
      fetchBatches();
    } catch (err: any) {
      setStatusMsg({ text: err.message, type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (batchId: string, name: string) => {
    if (!confirm(`Are you sure you want to delete batch "${name}"?`)) return;

    try {
      const res = await fetch(`/api/admin/batches?id=${batchId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        fetchBatches();
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to delete');
      }
    } catch (err) {
      alert('Error deleting batch');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top action header */}
      <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-5 rounded-[2px] flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <NeoBadge variant="amber">FY Cohorts</NeoBadge>
            <NeoBadge variant="dark">Class of 2026</NeoBadge>
          </div>
          <h2 className="text-xl font-black uppercase tracking-tight text-[#291509] font-display">
            First Year Batch & Division Management
          </h2>
          <p className="text-xs text-[#78350F] font-semibold mt-0.5">
            Group FY students into curriculum cohorts, define academic divisions, and allocate mentor leads.
          </p>
        </div>

        <NeoButton
          variant="amber"
          size="md"
          onClick={() => setShowCreateModal(true)}
        >
          <Plus className="w-4 h-4" />
          Create New Batch
        </NeoButton>
      </div>

      {statusMsg && (
        <div
          className={`p-3 border-2 border-[#291509] text-xs font-black uppercase flex items-center gap-2 ${
            statusMsg.type === 'success' ? 'bg-[#FDE047] text-[#291509]' : 'bg-[#DC2626] text-white'
          }`}
        >
          {statusMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          {statusMsg.text}
        </div>
      )}

      {/* Batches Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {batches.map((batch) => (
          <div
            key={batch.id}
            className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} p-5 rounded-[2px] flex flex-col justify-between space-y-4 hover:-translate-y-0.5 transition-transform`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono font-black text-xs px-2 py-0.5 bg-[#FDE047] border border-[#291509] text-[#291509]">
                  {batch.code}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#78350F]">
                  {batch.academic_year}
                </span>
              </div>

              <div>
                <h3 className="text-base font-black uppercase text-[#291509] leading-tight">
                  {batch.name}
                </h3>
                <p className="text-xs font-bold text-[#78350F] mt-0.5">
                  Division: {batch.division || 'General'}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#291509]/20 text-center font-mono">
                <div className="p-2 bg-[#FEF9C3] border border-[#291509]/40">
                  <span className="block text-[10px] uppercase text-[#78350F]">Students</span>
                  <span className="text-sm font-black text-[#291509]">{batch._count?.students || 0}</span>
                </div>
                <div className="p-2 bg-[#FEF9C3] border border-[#291509]/40">
                  <span className="block text-[10px] uppercase text-[#78350F]">Modules</span>
                  <span className="text-sm font-black text-[#291509]">{batch._count?.modules || 0}</span>
                </div>
                <div className="p-2 bg-[#FEF9C3] border border-[#291509]/40">
                  <span className="block text-[10px] uppercase text-[#78350F]">Tasks</span>
                  <span className="text-sm font-black text-[#291509]">{batch._count?.tasks || 0}</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#291509]/20 flex items-center justify-between text-xs">
              <span className="text-[11px] font-semibold text-[#78350F]">
                Mentor: <strong className="text-[#291509]">{batch.mentor_name}</strong>
              </span>

              <button
                onClick={() => handleDelete(batch.id, batch.name)}
                className="text-[#DC2626] hover:bg-[#DC2626]/10 p-1.5 border border-transparent hover:border-[#DC2626] transition-colors"
                title="Delete Batch"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}

        {batches.length === 0 && !loading && (
          <div className="col-span-full p-8 border-2 border-dashed border-[#291509]/40 bg-[#FFFBEB] text-center space-y-3">
            <p className="text-xs font-bold text-[#78350F]">
              No FY Batches created yet. Click &quot;Create New Batch&quot; above to set up Batch Alpha or Division cohorts.
            </p>
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-[#291509]/60 flex items-center justify-center p-4">
          <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-6 max-w-md w-full rounded-[2px] space-y-4`}>
            <div className="flex items-center justify-between border-b-2 border-[#291509] pb-2">
              <h3 className="text-base font-black uppercase text-[#291509] font-display">
                Create FY Learning Batch
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="font-mono font-black text-sm px-2 py-0.5 border border-[#291509] hover:bg-[#291509] hover:text-[#FEF9C3]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div>
                <label className="block font-black uppercase mb-1 text-[#291509]">
                  Batch Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. FY 2026 Batch Alpha"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className={`w-full p-2.5 ${NEO_BORDER_SM} bg-white text-xs font-medium text-[#291509] focus:outline-none`}
                />
              </div>

              <div>
                <label className="block font-black uppercase mb-1 text-[#291509]">
                  Batch Code (Unique Identifier)
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. FY-2026-A"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  className={`w-full p-2.5 ${NEO_BORDER_SM} bg-white text-xs font-mono font-bold text-[#291509] uppercase focus:outline-none`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-black uppercase mb-1 text-[#291509]">
                    Division
                  </label>
                  <input
                    type="text"
                    value={formData.division}
                    onChange={(e) => setFormData({ ...formData, division: e.target.value })}
                    className={`w-full p-2.5 ${NEO_BORDER_SM} bg-white text-xs font-medium text-[#291509] focus:outline-none`}
                  />
                </div>
                <div>
                  <label className="block font-black uppercase mb-1 text-[#291509]">
                    Academic Year
                  </label>
                  <input
                    type="text"
                    value={formData.academic_year}
                    onChange={(e) => setFormData({ ...formData, academic_year: e.target.value })}
                    className={`w-full p-2.5 ${NEO_BORDER_SM} bg-white text-xs font-medium text-[#291509] focus:outline-none`}
                  />
                </div>
              </div>

              <div>
                <label className="block font-black uppercase mb-1 text-[#291509]">
                  Mentor Lead
                </label>
                <input
                  type="text"
                  value={formData.mentor_name}
                  onChange={(e) => setFormData({ ...formData, mentor_name: e.target.value })}
                  className={`w-full p-2.5 ${NEO_BORDER_SM} bg-white text-xs font-medium text-[#291509] focus:outline-none`}
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <NeoButton
                  variant="secondary"
                  size="sm"
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </NeoButton>
                <NeoButton
                  variant="amber"
                  size="sm"
                  type="submit"
                  disabled={submitting}
                >
                  {submitting ? 'Creating...' : 'Create Batch'}
                </NeoButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
