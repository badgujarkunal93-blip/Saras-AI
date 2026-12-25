// components/ui/NotificationDropdown.tsx
'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Check, CheckCheck, Megaphone, HelpCircle, AlertTriangle, Info } from 'lucide-react';
import { NEO_BORDER, NEO_SHADOW_SM } from './NeoBrutalPrimitives';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  link_url?: string | null;
  is_read: boolean;
  created_at: string;
}

export function NotificationDropdown() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const fetchNotifications = async () => {
    try {
      const res = await fetch('/api/notifications');
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  const markAllRead = async () => {
    try {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // Ignore
    }
  };

  const handleItemClick = async (item: NotificationItem) => {
    if (!item.is_read) {
      try {
        await fetch('/api/notifications', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: item.id }),
        });
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore
      }
    }
    setOpen(false);
    if (item.link_url) {
      router.push(item.link_url);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'announcement':
        return <Megaphone className="w-4 h-4 text-[#D97706]" />;
      case 'doubt_reply':
        return <HelpCircle className="w-4 h-4 text-[#16A34A]" />;
      case 'proctor_flag':
        return <AlertTriangle className="w-4 h-4 text-[#DC2626]" />;
      default:
        return <Info className="w-4 h-4 text-[#291509]" />;
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        onClick={() => setOpen(!open)}
        className={`relative p-2 bg-[#FFFBEB] ${NEO_BORDER} rounded-[2px] hover:bg-[#FEF9C3] active:translate-x-[2px] active:translate-y-[2px] transition-all`}
        title="Notifications"
      >
        <Bell className="w-5 h-5 text-[#291509]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 bg-[#DC2626] text-white text-[10px] font-black px-1.5 py-0.2 rounded-full border border-[#291509] animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`absolute right-0 mt-2 w-80 sm:w-96 bg-[#FFFBEB] ${NEO_BORDER} ${NEO_SHADOW_SM} rounded-[2px] z-50 overflow-hidden flex flex-col`}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-3 py-2.5 bg-[#FEF9C3] border-b-[2px] border-[#291509]">
            <div className="flex items-center gap-2">
              <span className="font-black text-xs uppercase tracking-wider text-[#291509]">
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#FDE047] border border-[#291509] rounded">
                  {unreadCount} unread
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="text-[11px] font-bold text-[#78350F] hover:text-[#291509] flex items-center gap-1 hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-[#291509]/10">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-xs font-bold text-[#78350F]">
                No notifications yet. You are all caught up!
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => handleItemClick(n)}
                  className={`p-3 cursor-pointer transition-colors flex items-start gap-3 ${
                    !n.is_read ? 'bg-[#FEF9C3]/70 font-semibold' : 'hover:bg-[#FEF9C3]/30'
                  }`}
                >
                  <div className="p-1.5 bg-[#FFFBEB] border border-[#291509] rounded shrink-0 mt-0.5">
                    {getIcon(n.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-xs text-[#291509] truncate">{n.title}</span>
                      {!n.is_read && (
                        <span className="w-2 h-2 rounded-full bg-[#F59E0B] shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-[#78350F] line-clamp-2 mt-0.5">{n.message}</p>
                    <span className="text-[10px] text-[#78350F]/70 mt-1 block">
                      {new Date(n.created_at).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
