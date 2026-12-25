// components/admin/AdminTaskManager.tsx
'use client';

import React, { useState, useEffect } from 'react';
import {
  FileCheck,
  Plus,
  Sliders,
  Award,
  Clock,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ShieldAlert,
  Save,
  AlertTriangle,
} from 'lucide-react';
import {
  NEO_BORDER,
  NEO_BORDER_SM,
  NEO_SHADOW,
  NEO_SHADOW_SM,
  NeoButton,
  NeoBadge,
} from '@/components/ui/NeoBrutalPrimitives';

export function AdminTaskManager() {
  const [subTab, setSubTab] = useState<'tasks' | 'submissions' | 'policy'>('tasks');
  const [tasks, setTasks] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Policy state
  const [pointsConfig, setPointsConfig] = useState({
    video_points: 100,
    quiz_points: 50,
    task_points: 75,
    module_points: 150,
    on_time_bonus: 25,
    clean_session_bonus: 25,
    optional_challenge: 50,
  });

  const [proctorPolicy, setProctorPolicy] = useState({
    allow_pause: true,
    require_fullscreen: false,
    max_violation_threshold: 3,
    action_on_threshold: 'restart',
    phone_detection_enabled: true,
    min_confidence: 0.70,
  });

  // Task creation state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    points: 75,
    deadline_at: '',
    batch_id: '',
  });

  // Submissions review state
  const [selectedSubmission, setSelectedSubmission] = useState<any | null>(null);
  const [reviewGrade, setReviewGrade] = useState({
    status: 'approved',
    points_awarded: 75,
    feedback: 'Excellent implementation following all architectural constraints.',
  });

  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [tasksRes, batchesRes, policyRes] = await Promise.all([
        fetch('/api/admin/tasks'),
        fetch('/api/admin/batches'),
        fetch('/api/admin/policy'),
      ]);

      if (tasksRes.ok) {
        const tData = await tasksRes.json();
        setTasks(tData.tasks || []);
      }
      if (batchesRes.ok) {
        const bData = await batchesRes.json();
        setBatches(bData.batches || []);
      }
      if (policyRes.ok) {
        const pData = await policyRes.json();
        if (pData.pointsConfig) setPointsConfig(pData.pointsConfig);
        if (pData.proctorPolicy) setProctorPolicy(pData.proctorPolicy);
      }
    } catch (err) {
      console.warn('Failed to load tasks/policy:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newTask),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to create task');
      }

      setStatusMsg({ text: 'Learning task published successfully!', type: 'success' });
      setShowCreateModal(false);
      setNewTask({
        title: '',
        description: '',
        points: 75,
        deadline_at: '',
        batch_id: '',
      });
      loadData();
    } catch (err: any) {
      setStatusMsg({ text: err.message, type: 'error' });
    }
  };

  const handleReviewSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubmission) return;

    try {
      const res = await fetch('/api/admin/tasks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId: selectedSubmission.id,
          ...reviewGrade,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to review submission');
      }

      setStatusMsg({
        text: `Submission by ${selectedSubmission.user_name} marked as ${reviewGrade.status}!`,
        type: 'success',
      });
      setSelectedSubmission(null);
      loadData();
    } catch (err: any) {
      setStatusMsg({ text: err.message, type: 'error' });
    }
  };

  const handleSavePolicy = async () => {
    try {
      const res = await fetch('/api/admin/policy', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pointsConfig,
          proctorPolicy,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to update policy');
      }

      setStatusMsg({ text: 'Scoring policy and proctoring rules updated!', type: 'success' });
    } catch (err: any) {
      setStatusMsg({ text: err.message, type: 'error' });
    }
  };

  // Flatten submissions from tasks for submission view
  const allSubmissions = tasks.flatMap((t) =>
    (t.submissions || []).map((sub: any) => ({
      ...sub,
      taskTitle: t.title,
      taskPoints: t.points,
      taskDeadline: t.deadline_at,
    }))
  );

  return (
    <div className="space-y-6">
      {/* Subtab navigation */}
      <div className="flex border-b-[3px] border-[#291509] gap-2">
        <button
          onClick={() => setSubTab('tasks')}
          className={`px-4 py-2 font-display font-black text-xs uppercase tracking-wider border-t-[3px] border-l-[3px] border-r-[3px] border-[#291509] rounded-t-[2px] transition-all flex items-center gap-1.5 ${
            subTab === 'tasks'
              ? 'bg-[#FDE047] text-[#291509] shadow-[3px_-2px_0px_#291509]'
              : 'bg-[#FFFBEB] text-[#78350F]'
          }`}
        >
          <FileCheck className="w-3.5 h-3.5" />
          <span>Assigned Tasks ({tasks.length})</span>
        </button>

        <button
          onClick={() => setSubTab('submissions')}
          className={`px-4 py-2 font-display font-black text-xs uppercase tracking-wider border-t-[3px] border-l-[3px] border-r-[3px] border-[#291509] rounded-t-[2px] transition-all flex items-center gap-1.5 ${
            subTab === 'submissions'
              ? 'bg-[#FDE047] text-[#291509] shadow-[3px_-2px_0px_#291509]'
              : 'bg-[#FFFBEB] text-[#78350F]'
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          <span>Submissions Review ({allSubmissions.length})</span>
        </button>

        <button
          onClick={() => setSubTab('policy')}
          className={`px-4 py-2 font-display font-black text-xs uppercase tracking-wider border-t-[3px] border-l-[3px] border-r-[3px] border-[#291509] rounded-t-[2px] transition-all flex items-center gap-1.5 ${
            subTab === 'policy'
              ? 'bg-[#FDE047] text-[#291509] shadow-[3px_-2px_0px_#291509]'
              : 'bg-[#FFFBEB] text-[#78350F]'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Points & Proctoring Rules</span>
        </button>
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

      {/* Tab 1: Tasks List */}
      {subTab === 'tasks' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black uppercase tracking-wider text-[#291509] font-display">
              Hands-On Assignments & Deliverables
            </h3>
            <NeoButton
              variant="amber"
              size="sm"
              onClick={() => setShowCreateModal(true)}
            >
              <Plus className="w-4 h-4" />
              Publish New Task
            </NeoButton>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tasks.map((task) => (
              <div
                key={task.id}
                className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} p-4 rounded-[2px] space-y-3`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <NeoBadge variant="brown" className="text-[10px]">
                      {task.batch?.code || 'All FY'}
                    </NeoBadge>
                    <span className="font-mono font-bold text-xs text-[#F59E0B]">
                      {task.points} pts
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-[#78350F] flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3" />
                    Due {new Date(task.deadline_at).toLocaleDateString()}
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-black uppercase text-[#291509]">{task.title}</h4>
                  <p className="text-xs text-[#78350F] line-clamp-2 mt-1">{task.description}</p>
                </div>

                <div className="pt-2 border-t border-[#291509]/20 flex items-center justify-between text-xs font-bold text-[#78350F]">
                  <span>{task._count?.submissions || 0} Submissions</span>
                  <button
                    onClick={() => setSubTab('submissions')}
                    className="text-[#291509] hover:underline flex items-center gap-1 text-[11px]"
                  >
                    View submissions →
                  </button>
                </div>
              </div>
            ))}

            {tasks.length === 0 && !loading && (
              <div className="col-span-full p-8 border-2 border-dashed border-[#291509]/40 bg-[#FFFBEB] text-center text-xs font-bold text-[#78350F]">
                No active tasks published yet. Click &quot;Publish New Task&quot; above to create one.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Submissions Review */}
      {subTab === 'submissions' && (
        <div className="space-y-4">
          <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} rounded-[2px] overflow-hidden`}>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#291509] text-[#FEF9C3] uppercase font-black tracking-wider font-display">
                <tr>
                  <th className="p-3">Student</th>
                  <th className="p-3">Task Deliverable</th>
                  <th className="p-3">Repository / Link</th>
                  <th className="p-3">Submitted At</th>
                  <th className="p-3 text-center">Status</th>
                  <th className="p-3 text-right">Points</th>
                  <th className="p-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-[#291509]/20 font-medium">
                {allSubmissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-[#FEF9C3]">
                    <td className="p-3 font-bold text-[#291509]">{sub.user_name}</td>
                    <td className="p-3 font-semibold text-[#78350F]">{sub.taskTitle}</td>
                    <td className="p-3">
                      <a
                        href={sub.submission_url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-[11px] text-blue-700 hover:underline flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        {sub.submission_url.replace(/https?:\/\//, '').slice(0, 24)}...
                      </a>
                    </td>
                    <td className="p-3 font-mono text-[11px] text-[#78350F]">
                      {new Date(sub.submitted_at).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="p-3 text-center">
                      <span
                        className={`px-2 py-0.5 border border-[#291509] text-[10px] font-black uppercase ${
                          sub.status === 'approved'
                            ? 'bg-[#FDE047] text-[#291509]'
                            : sub.status === 'rejected'
                            ? 'bg-[#DC2626] text-white'
                            : 'bg-[#FEF9C3] text-[#78350F]'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </td>
                    <td className="p-3 text-right font-mono font-bold">
                      {sub.points_awarded || 0} pts
                    </td>
                    <td className="p-3 text-center">
                      <button
                        onClick={() => {
                          setSelectedSubmission(sub);
                          setReviewGrade({
                            status: sub.status === 'rejected' ? 'rejected' : 'approved',
                            points_awarded: sub.taskPoints || 75,
                            feedback: sub.feedback || 'Approved after verification.',
                          });
                        }}
                        className="px-2 py-1 bg-[#FDE047] border border-[#291509] text-[10px] font-black uppercase hover:bg-[#F59E0B]"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}

                {allSubmissions.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-xs font-bold text-[#78350F]">
                      No student submissions logged yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Points & Proctoring Policy Configuration */}
      {subTab === 'policy' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Points matrix configuration */}
          <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-5 rounded-[2px] space-y-4`}>
            <div className="flex items-center gap-2 border-b-2 border-[#291509] pb-2">
              <Award className="w-5 h-5 text-[#F59E0B]" />
              <h3 className="text-sm font-black uppercase text-[#291509] font-display">
                Gamification & Scoring Matrix
              </h3>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-black uppercase mb-1 text-[#291509]">
                  Video Playback Points (Per verified module)
                </label>
                <input
                  type="number"
                  value={pointsConfig.video_points}
                  onChange={(e) =>
                    setPointsConfig({ ...pointsConfig, video_points: Number(e.target.value) })
                  }
                  className={`w-full p-2 ${NEO_BORDER_SM} bg-white text-xs font-mono font-bold focus:outline-none`}
                />
              </div>

              <div>
                <label className="block font-black uppercase mb-1 text-[#291509]">
                  Checkpoint Quiz Passing Points
                </label>
                <input
                  type="number"
                  value={pointsConfig.quiz_points}
                  onChange={(e) =>
                    setPointsConfig({ ...pointsConfig, quiz_points: Number(e.target.value) })
                  }
                  className={`w-full p-2 ${NEO_BORDER_SM} bg-white text-xs font-mono font-bold focus:outline-none`}
                />
              </div>

              <div>
                <label className="block font-black uppercase mb-1 text-[#291509]">
                  Hands-On Task Deliverable Points
                </label>
                <input
                  type="number"
                  value={pointsConfig.task_points}
                  onChange={(e) =>
                    setPointsConfig({ ...pointsConfig, task_points: Number(e.target.value) })
                  }
                  className={`w-full p-2 ${NEO_BORDER_SM} bg-white text-xs font-mono font-bold focus:outline-none`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-black uppercase mb-1 text-[#291509]">
                    On-Time Submission Bonus
                  </label>
                  <input
                    type="number"
                    value={pointsConfig.on_time_bonus}
                    onChange={(e) =>
                      setPointsConfig({ ...pointsConfig, on_time_bonus: Number(e.target.value) })
                    }
                    className={`w-full p-2 ${NEO_BORDER_SM} bg-white text-xs font-mono font-bold focus:outline-none`}
                  />
                </div>
                <div>
                  <label className="block font-black uppercase mb-1 text-[#291509]">
                    Clean Session Bonus (Zero Flags)
                  </label>
                  <input
                    type="number"
                    value={pointsConfig.clean_session_bonus}
                    onChange={(e) =>
                      setPointsConfig({ ...pointsConfig, clean_session_bonus: Number(e.target.value) })
                    }
                    className={`w-full p-2 ${NEO_BORDER_SM} bg-white text-xs font-mono font-bold focus:outline-none`}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Proctoring Rules configuration */}
          <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-5 rounded-[2px] space-y-4`}>
            <div className="flex items-center gap-2 border-b-2 border-[#291509] pb-2">
              <ShieldAlert className="w-5 h-5 text-[#DC2626]" />
              <h3 className="text-sm font-black uppercase text-[#291509] font-display">
                Proctoring & Integrity Rules
              </h3>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-black uppercase mb-1 text-[#291509]">
                  Max Violation Threshold Before Action
                </label>
                <input
                  type="number"
                  value={proctorPolicy.max_violation_threshold}
                  onChange={(e) =>
                    setProctorPolicy({
                      ...proctorPolicy,
                      max_violation_threshold: Number(e.target.value),
                    })
                  }
                  className={`w-full p-2 ${NEO_BORDER_SM} bg-white text-xs font-mono font-bold focus:outline-none`}
                />
                <span className="text-[10px] text-[#78350F] font-semibold">
                  Number of repeated high-severity violations allowed before penalty triggers.
                </span>
              </div>

              <div>
                <label className="block font-black uppercase mb-1 text-[#291509]">
                  Action on Violation Threshold
                </label>
                <select
                  value={proctorPolicy.action_on_threshold}
                  onChange={(e) =>
                    setProctorPolicy({ ...proctorPolicy, action_on_threshold: e.target.value })
                  }
                  className={`w-full p-2 ${NEO_BORDER_SM} bg-white text-xs font-bold focus:outline-none`}
                >
                  <option value="restart">Restart Video From Beginning (Strict)</option>
                  <option value="pause">Pause Video Until Re-verified</option>
                  <option value="warn">Warn Only (Audit Log Dispatched)</option>
                </select>
              </div>

              <div className="space-y-2 pt-2">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-[#291509]">
                  <input
                    type="checkbox"
                    checked={proctorPolicy.allow_pause}
                    onChange={(e) =>
                      setProctorPolicy({ ...proctorPolicy, allow_pause: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#291509]"
                  />
                  <span>Allow Student to Pause Video Session</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-bold text-[#291509]">
                  <input
                    type="checkbox"
                    checked={proctorPolicy.phone_detection_enabled}
                    onChange={(e) =>
                      setProctorPolicy({
                        ...proctorPolicy,
                        phone_detection_enabled: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[#291509]"
                  />
                  <span>Enable Observable Phone Signal Detection</span>
                </label>
              </div>

              <div>
                <label className="block font-black uppercase mb-1 text-[#291509]">
                  Minimum CV Confidence Threshold ({(proctorPolicy.min_confidence * 100).toFixed(0)}%)
                </label>
                <input
                  type="range"
                  min="0.5"
                  max="0.95"
                  step="0.05"
                  value={proctorPolicy.min_confidence}
                  onChange={(e) =>
                    setProctorPolicy({
                      ...proctorPolicy,
                      min_confidence: parseFloat(e.target.value),
                    })
                  }
                  className="w-full accent-[#291509]"
                />
              </div>

              <div className="pt-4">
                <NeoButton
                  variant="amber"
                  size="md"
                  fullWidth
                  onClick={handleSavePolicy}
                >
                  <Save className="w-4 h-4" />
                  Save Rules & Scoring Policy
                </NeoButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Review Submission Modal */}
      {selectedSubmission && (
        <div className="fixed inset-0 z-50 bg-[#291509]/60 flex items-center justify-center p-4">
          <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-6 max-w-lg w-full rounded-[2px] space-y-4`}>
            <div className="flex items-center justify-between border-b-2 border-[#291509] pb-2">
              <h3 className="text-base font-black uppercase text-[#291509] font-display">
                Grade Deliverable: {selectedSubmission.taskTitle}
              </h3>
              <button
                onClick={() => setSelectedSubmission(null)}
                className="font-mono font-black text-sm px-2 py-0.5 border border-[#291509] hover:bg-[#291509] hover:text-[#FEF9C3]"
              >
                ✕
              </button>
            </div>

            <div className="text-xs space-y-2 bg-[#FEF9C3] p-3 border border-[#291509]/40">
              <p>Student: <strong>{selectedSubmission.user_name}</strong></p>
              <p>
                Link:{' '}
                <a
                  href={selectedSubmission.submission_url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-blue-700 underline"
                >
                  {selectedSubmission.submission_url}
                </a>
              </p>
              {selectedSubmission.notes && <p>Notes: {selectedSubmission.notes}</p>}
            </div>

            <form onSubmit={handleReviewSubmission} className="space-y-3 text-xs">
              <div>
                <label className="block font-black uppercase mb-1 text-[#291509]">
                  Decision
                </label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                    <input
                      type="radio"
                      name="status"
                      value="approved"
                      checked={reviewGrade.status === 'approved'}
                      onChange={() => setReviewGrade({ ...reviewGrade, status: 'approved' })}
                      className="accent-[#291509]"
                    />
                    <span>Approve & Award Points</span>
                  </label>

                  <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                    <input
                      type="radio"
                      name="status"
                      value="rejected"
                      checked={reviewGrade.status === 'rejected'}
                      onChange={() => setReviewGrade({ ...reviewGrade, status: 'rejected' })}
                      className="accent-[#291509]"
                    />
                    <span>Reject / Request Revision</span>
                  </label>
                </div>
              </div>

              {reviewGrade.status === 'approved' && (
                <div>
                  <label className="block font-black uppercase mb-1 text-[#291509]">
                    Points to Award
                  </label>
                  <input
                    type="number"
                    value={reviewGrade.points_awarded}
                    onChange={(e) =>
                      setReviewGrade({ ...reviewGrade, points_awarded: Number(e.target.value) })
                    }
                    className={`w-full p-2 ${NEO_BORDER_SM} bg-white text-xs font-mono font-bold focus:outline-none`}
                  />
                </div>
              )}

              <div>
                <label className="block font-black uppercase mb-1 text-[#291509]">
                  Feedback to Student
                </label>
                <textarea
                  rows={3}
                  value={reviewGrade.feedback}
                  onChange={(e) =>
                    setReviewGrade({ ...reviewGrade, feedback: e.target.value })
                  }
                  className={`w-full p-2 ${NEO_BORDER_SM} bg-white text-xs font-medium focus:outline-none`}
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <NeoButton
                  variant="secondary"
                  size="sm"
                  type="button"
                  onClick={() => setSelectedSubmission(null)}
                >
                  Cancel
                </NeoButton>
                <NeoButton variant="amber" size="sm" type="submit">
                  Submit Review
                </NeoButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Task Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-[#291509]/60 flex items-center justify-center p-4">
          <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-6 max-w-md w-full rounded-[2px] space-y-4`}>
            <div className="flex items-center justify-between border-b-2 border-[#291509] pb-2">
              <h3 className="text-base font-black uppercase text-[#291509] font-display">
                Create Hands-On Task
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="font-mono font-black text-sm px-2 py-0.5 border border-[#291509] hover:bg-[#291509] hover:text-[#FEF9C3]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-3 text-xs">
              <div>
                <label className="block font-black uppercase mb-1 text-[#291509]">
                  Task Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Implement Vertex Shader Buffer"
                  value={newTask.title}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                  className={`w-full p-2.5 ${NEO_BORDER_SM} bg-white text-xs font-medium focus:outline-none`}
                />
              </div>

              <div>
                <label className="block font-black uppercase mb-1 text-[#291509]">
                  Task Description & Requirements
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Provide repository link or branch with your working code."
                  value={newTask.description}
                  onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                  className={`w-full p-2.5 ${NEO_BORDER_SM} bg-white text-xs font-medium focus:outline-none`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-black uppercase mb-1 text-[#291509]">
                    Points
                  </label>
                  <input
                    type="number"
                    value={newTask.points}
                    onChange={(e) => setNewTask({ ...newTask, points: Number(e.target.value) })}
                    className={`w-full p-2.5 ${NEO_BORDER_SM} bg-white text-xs font-mono font-bold focus:outline-none`}
                  />
                </div>
                <div>
                  <label className="block font-black uppercase mb-1 text-[#291509]">
                    Deadline Date
                  </label>
                  <input
                    type="date"
                    required
                    value={newTask.deadline_at}
                    onChange={(e) => setNewTask({ ...newTask, deadline_at: e.target.value })}
                    className={`w-full p-2.5 ${NEO_BORDER_SM} bg-white text-xs font-medium focus:outline-none`}
                  />
                </div>
              </div>

              <div>
                <label className="block font-black uppercase mb-1 text-[#291509]">
                  Assign to Batch (Optional)
                </label>
                <select
                  value={newTask.batch_id}
                  onChange={(e) => setNewTask({ ...newTask, batch_id: e.target.value })}
                  className={`w-full p-2.5 ${NEO_BORDER_SM} bg-white text-xs font-medium focus:outline-none`}
                >
                  <option value="">All Batches</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} - {b.name}
                    </option>
                  ))}
                </select>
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
                <NeoButton variant="amber" size="sm" type="submit">
                  Publish Task
                </NeoButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
