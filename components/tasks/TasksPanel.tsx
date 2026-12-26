'use client';

import React, { useState, useEffect } from 'react';
import { StudyTaskCheck } from './StudyTaskCheck';
import Shredder from '../bits/Shredder';
import { Button } from '../ui/button';
import { useRouter } from 'next/navigation';
import NextLink from 'next/link';
import {
  Plus,
  Trash2,
  ExternalLink,
  Loader2,
  ListTodo,
  X,
} from 'lucide-react';

export interface TaskItem {
  id: string;
  label: string;
  done: boolean;
  linked_video_id?: string | null;
  linked_video?: {
    id: string;
    title: string;
    thumbnail_url?: string | null;
  } | null;
  created_at: string;
}

interface TasksPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TasksPanel({ isOpen, onClose }: TasksPanelProps) {
  const router = useRouter();
  const dialog = React.useRef<HTMLDialogElement>(null);
  const [shredding,setShredding]=useState(false);
  const [error,setError]=useState('');
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newLabel, setNewLabel] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  // Closing normally refreshes the workspace. A late write needs another read.
  function refreshIfClosed() {
    if (!dialog.current?.open) router.refresh();
  }

  const fetchTasks = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/tasks');
      if (res.ok) {
        const data = await res.json();
        setTasks(data.tasks || []);
      }
    } catch (e) {
      console.warn('Failed to load tasks:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      const panel = dialog.current;
      panel?.showModal();
      setShredding(false);
      setError('');
      fetchTasks();
      return () => panel?.close();
    }
  }, [isOpen]);

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;

    setIsAdding(true);
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: newLabel.trim() }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.task) {
          setTasks((prev) => [data.task, ...prev]);
          setNewLabel('');
          refreshIfClosed();
        }
      }
    } catch (e) {
      console.error('Failed to add task:', e);
    } finally {
      setIsAdding(false);
    }
  };

  const handleDeleteTask = async (taskId: string, completedOnly=false) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    try {
      const res=await fetch(`/api/tasks?id=${encodeURIComponent(taskId)}${completedOnly?'&completed=true':''}`, { method: 'DELETE' });
      if(!res.ok) throw new Error('Delete failed');
      refreshIfClosed();
    } catch (e) {
      setError('Could not delete task. Please try again.');
      console.error('Failed to delete task:', e);
      fetchTasks();
    }
  };

  if (!isOpen) return null;

  const completedCount = tasks.filter((t) => t.done).length;

  return (
    <dialog
      ref={dialog}
      aria-label="Study goals and tasks"
      onCancel={onClose}
      className="m-auto w-full max-w-[34rem] bg-transparent p-4 backdrop:bg-[#111218]/70 backdrop:backdrop-blur-sm"
    >
      <div className="max-w-lg max-h-[90vh] overflow-auto w-full bg-[#FFFDF7] border-2 border-[#111218] rounded-3xl p-6 shadow-neo-xl space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b-2 border-[#111218]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#B8FF3D] border-2 border-[#111218] flex items-center justify-center text-[#111218] shadow-neo-sm">
              <ListTodo className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#111218] font-display uppercase tracking-tight flex items-center gap-2">
                Study Goals & Tasks
                <span className="badge-lime px-2 py-0.2 text-[10px] font-mono font-bold">
                  {completedCount}/{tasks.length} done
                </span>
              </h3>
              <p className="text-xs text-[#636573] font-medium">Keep track of your active study milestones</p>
            </div>
          </div>

          <button
            aria-label="Close study tasks"
            onClick={() => { dialog.current?.close(); onClose(); }}
            className="p-1.5 rounded-lg text-[#111218] hover:bg-[#F5F3EC] border border-transparent hover:border-[#111218] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && <p role="alert" className="text-red-700">{error}</p>}
        {(completedCount>0 || shredding) && <Button className="text-[#111218]" onClick={()=>setShredding(!shredding)}>{shredding?'Back to tasks':'Shred completed tasks'}</Button>}
        {shredding ? <div className="text-[#111218]">
          <p className="text-sm">{completedCount?'Drag a card to the slit or press Delete on it to permanently remove it.':'All completed tasks cleared.'}</p>
          {completedCount>0 && <Shredder width={440} height={288} fallHeight={90}
            items={tasks.filter(t=>t.done).slice(0,3)}
            onShred={(t:TaskItem)=>handleDeleteTask(t.id,true)}
            renderItem={(t:TaskItem)=><div className="truncate rounded-xl border border-zinc-300 bg-[#efffcf] px-4 py-3 text-sm">✓ {t.label}</div>}/>}
        </div> : <>
        {/* Add Task Input */}
        <form onSubmit={handleAddTask} className="flex items-center gap-2">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            aria-label="New study task"
            placeholder="Add a new study goal or task..."
            className="min-w-0 flex-1 bg-[#F5F3EC] border-2 border-[#111218] rounded-xl px-3.5 py-2 text-xs font-medium text-[#111218] placeholder-slate-600 focus:outline-2 focus:bg-[#FFFDF7]"
          />
          <button
            type="submit"
            disabled={loading || isAdding || !newLabel.trim()}
            className="neo-btn-lime px-4 py-2 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40"
          >
            {isAdding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>Add</span>
          </button>
        </form>

        {/* Tasks List */}
        <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1 no-scrollbar">
          {loading ? (
            <div className="py-8 text-center text-xs text-[#636573] flex items-center justify-center gap-2 font-medium">
              <Loader2 className="w-4 h-4 animate-spin text-[#111218]" />
              <span>Loading your study tasks...</span>
            </div>
          ) : tasks.length === 0 ? (
            <div className="py-8 text-center space-y-1.5 bg-[#F5F3EC] rounded-2xl border-2 border-dashed border-[#111218]/30 p-4">
              <p className="text-xs font-bold text-[#111218] uppercase">No active study goals yet.</p>
              <p className="text-[11px] text-[#636573]">Add milestones above to track your daily progress.</p>
            </div>
          ) : (
            tasks.map((task) => (
              <div
                key={task.id}
                className={`p-3.5 rounded-xl border-2 border-[#111218] flex items-center justify-between gap-3 motion-safe:transition-colors ${
                  task.done
                    ? 'bg-[#EAE6DB] text-[#636573] shadow-none'
                    : 'bg-[#FFFDF7] text-[#111218] shadow-neo-sm'
                }`}
              >
                <div className="min-w-0 flex-1 text-sm text-[#111218]">
                  <StudyTaskCheck
                    task={task}
                    onSaved={done => {
                      setTasks(rows => rows.map(row =>
                        row.id === task.id ? { ...row, done } : row
                      ));
                      refreshIfClosed();
                    }}
                  />
                  {task.linked_video && (
                    <NextLink
                      href={`/video/${task.linked_video.id}`}
                      onClick={onClose}
                      className="text-[10px] font-bold text-[#111218] hover:underline flex items-center gap-1 mt-0.5 truncate"
                    >
                      <span className="badge-lime px-1.5 py-0.2 text-[9px]">Lesson</span>
                      <span>{task.linked_video.title}</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </NextLink>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteTask(task.id)}
                  className="p-2 text-[#636573] hover:text-rose-600 transition-colors flex-shrink-0"
                  aria-label={`Delete task: ${task.label}`}
                  title="Delete task"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div></> }
      </div>
    </dialog>
  );
}
