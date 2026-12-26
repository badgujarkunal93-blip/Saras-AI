// components/player/LockedProctorPlayer.tsx
'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Lock,
  AlertTriangle,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { NEO_BORDER, NEO_SHADOW_SM, NeoButton, NeoBadge } from '@/components/ui/NeoBrutalPrimitives';

export interface SegmentMarker {
  id: string;
  segment_index: number;
  title: string;
  start_sec: number;
  end_sec: number;
  isCompleted?: boolean;
}

interface LockedProctorPlayerProps {
  videoUrl: string;
  segments: SegmentMarker[];
  activeSegmentIndex: number;
  maxWatchedSec: number;
  isFacePresent: boolean;
  sessionId?: string;
  rewindSignal?: { sec: number; nonce: number } | null;
  onHeartbeatSync?: (data: { maxWatchedSec?: number; focusIntegrityScore?: number }) => void;
  onSegmentBoundaryReached: (segment: SegmentMarker) => void;
  onSeekAttempt: (attemptedSec: number, maxAllowedSec: number) => void;
  onSpeedTamper: (attemptedRate: number) => void;
  onTimeUpdate?: (currentTime: number) => void;
  onRestartPlayback?: () => void;
}

export function LockedProctorPlayer({
  videoUrl,
  segments,
  activeSegmentIndex,
  maxWatchedSec,
  isFacePresent,
  sessionId,
  rewindSignal,
  onHeartbeatSync,
  onSegmentBoundaryReached,
  onSeekAttempt,
  onSpeedTamper,
  onTimeUpdate,
  onRestartPlayback,
}: LockedProctorPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [seekLockNotice, setSeekLockNotice] = useState<string | null>(null);

  const lastValidTimeRef = useRef<number>(0);
  const boundaryTriggeredRef = useRef<string | null>(null);
  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-pause if face is lost
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!isFacePresent && isPlaying) {
      video.pause();
      setIsPlaying(false);
    }
  }, [isFacePresent, isPlaying]);

  // Jump to active segment start when segment index changes
  useEffect(() => {
    const video = videoRef.current;
    const activeSeg = segments[activeSegmentIndex];
    if (video && activeSeg) {
      if (video.currentTime < activeSeg.start_sec || video.currentTime > activeSeg.end_sec) {
        video.currentTime = activeSeg.start_sec;
        lastValidTimeRef.current = activeSeg.start_sec;
      }
      boundaryTriggeredRef.current = null;
    }
  }, [activeSegmentIndex, segments]);

  // Apply explicit rewind from checkpoint failure so the student can replay cleanly
  useEffect(() => {
    if (!rewindSignal) return;
    const video = videoRef.current;
    if (!video) return;
    const targetSec = Math.max(0, rewindSignal.sec);
    lastValidTimeRef.current = targetSec;
    video.currentTime = targetSec;
    setCurrentTime(targetSec);
    boundaryTriggeredRef.current = null;
    setSeekLockNotice(`Rewound to ${Math.floor(targetSec / 60)}:${Math.floor(targetSec % 60).toString().padStart(2, '0')} — review and retry checkpoint.`);
    setTimeout(() => setSeekLockNotice(null), 4000);
  }, [rewindSignal]);

  // Handle Play/Pause
  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!isFacePresent) {
      setSeekLockNotice('Position your face in front of the camera to unlock playback.');
      setTimeout(() => setSeekLockNotice(null), 3500);
      return;
    }

    if (video.paused) {
      video.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      video.pause();
      setIsPlaying(false);
    }
  }, [isFacePresent]);

  // Strict Seek Interception & Boundary Locking
  const handleSeeking = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    const currentActiveSeg = segments[activeSegmentIndex];
    const allowedLimit = Math.max(maxWatchedSec, currentActiveSeg ? currentActiveSeg.start_sec : 0);

    // If student attempts to seek forward past what they've verified
    if (video.currentTime > allowedLimit + 1.5) {
      const attempted = video.currentTime;
      video.currentTime = lastValidTimeRef.current;
      setSeekLockNotice(
        `SEEKING LOCKED — You cannot fast-forward past ${Math.floor(allowedLimit / 60)}:${(allowedLimit % 60).toString().padStart(2, '0')}`
      );
      setTimeout(() => setSeekLockNotice(null), 3000);
      onSeekAttempt(attempted, allowedLimit);
    } else {
      lastValidTimeRef.current = video.currentTime;
    }
  }, [maxWatchedSec, activeSegmentIndex, segments, onSeekAttempt]);

  // Rate change lock (Enforces strictly 1.0x playback speed)
  const handleRateChange = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    if (Math.abs(video.playbackRate - 1.0) > 0.05) {
      const badRate = video.playbackRate;
      video.playbackRate = 1.0;
      setSeekLockNotice(`PLAYBACK SPEED LOCKED — 1.0x speed required for proctored evaluation.`);
      setTimeout(() => setSeekLockNotice(null), 3000);
      onSpeedTamper(badRate);
    }
  }, [onSpeedTamper]);

  // Keyboard Seeking Lockdown: block ArrowRight, ArrowLeft, j, l, 0-9, Home, End
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check if user is typing in an input or textarea
      const target = e.target as HTMLElement;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;

      const seekKeys = new Set([
        'ArrowLeft',
        'ArrowRight',
        'j',
        'l',
        'Home',
        'End',
        'PageUp',
        'PageDown',
        '0',
        '1',
        '2',
        '3',
        '4',
        '5',
        '6',
        '7',
        '8',
        '9',
      ]);

      if (seekKeys.has(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        setSeekLockNotice('KEYBOARD SEEKING LOCKED — Fast-forward shortcuts are disabled.');
        setTimeout(() => setSeekLockNotice(null), 3000);
        if (videoRef.current) {
          onSeekAttempt(videoRef.current.currentTime + 10, lastValidTimeRef.current);
        }
      } else if (e.key === ' ' || e.key === 'k') {
        // Space or k: toggle play
        e.preventDefault();
        togglePlay();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [togglePlay, onSeekAttempt]);

  // Server-Authoritative Heartbeat Sync Loop (Every 3 seconds)
  useEffect(() => {
    if (!sessionId) return;

    heartbeatIntervalRef.current = setInterval(async () => {
      const video = videoRef.current;
      if (!video) return;

      try {
        const res = await fetch('/api/proctor/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            currentTimestampSec: video.currentTime,
            playbackState: isPlaying ? 'playing' : 'paused',
            faceDetected: isFacePresent,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          onHeartbeatSync?.({
            maxWatchedSec: data.max_watched_sec,
            focusIntegrityScore: data.focus_integrity_score,
          });
          // Check if server enforced a restart consequence
          if (data.actionTaken === 'restart') {
            video.currentTime = 0;
            lastValidTimeRef.current = 0;
            boundaryTriggeredRef.current = null;
            video.pause();
            setIsPlaying(false);
            setSeekLockNotice('VIOLATION THRESHOLD REACHED — Video restarted from 00:00.');
            if (onRestartPlayback) onRestartPlayback();
          } else if (data.actionTaken === 'pause') {
            video.pause();
            setIsPlaying(false);
            setSeekLockNotice(data.warningMessage || 'Playback paused by proctor policy.');
          }
        }
      } catch (err) {
        console.warn('Heartbeat error:', err);
      }
    }, 3000);

    return () => {
      if (heartbeatIntervalRef.current) clearInterval(heartbeatIntervalRef.current);
    };
  }, [sessionId, isPlaying, isFacePresent, onRestartPlayback, onHeartbeatSync]);

  // Time update and segment boundary enforcement
  const handleTimeUpdate = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    const now = video.currentTime;
    setCurrentTime(now);
    lastValidTimeRef.current = now;
    if (onTimeUpdate) onTimeUpdate(now);

    const activeSeg = segments[activeSegmentIndex];
    if (activeSeg) {
      // Reached or crossed segment end
      const end = Math.min(activeSeg.end_sec, video.duration);
      if (now >= end || video.ended) {
        if (boundaryTriggeredRef.current !== activeSeg.id) {
          boundaryTriggeredRef.current = activeSeg.id;
          video.pause();
          setIsPlaying(false);
          if(now>end) video.currentTime = end;
          onSegmentBoundaryReached(activeSeg);
        }
      }
    }
  }, [activeSegmentIndex, segments, onSegmentBoundaryReached, onTimeUpdate]);

  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const activeSeg = segments[activeSegmentIndex];

  return (
    <div
      ref={containerRef}
      className={`relative ${NEO_BORDER} bg-[#291509] shadow-[5px_5px_0px_#291509] rounded-[2px] overflow-hidden flex flex-col group select-none`}
    >
      {/* Video Viewport */}
      <div className="relative aspect-video w-full bg-black flex items-center justify-center">
        <video
          ref={videoRef}
          src={videoUrl}
          playsInline
          controls={false} // Native controls strictly stripped
          onSeeking={handleSeeking}
          onSeeked={handleSeeking}
          onRateChange={handleRateChange}
          onTimeUpdate={handleTimeUpdate}
          onEnded={handleTimeUpdate}
          onLoadedMetadata={() => videoRef.current && setDuration(videoRef.current.duration)}
          onContextMenu={(e) => e.preventDefault()}
          onClick={togglePlay}
          className="w-full h-full object-contain cursor-pointer"
        />

        {/* Seek Lock & Speed Alert Banner */}
        {seekLockNotice && (
          <div className="absolute top-4 left-4 right-4 bg-[#FDE047] text-[#291509] border-[3px] border-[#291509] shadow-[4px_4px_0px_#291509] px-4 py-3 flex items-center gap-3 z-30 animate-pulse">
            <Lock className="w-5 h-5 text-[#291509] shrink-0" />
            <span className="text-xs font-black uppercase tracking-wider font-display">
              {seekLockNotice}
            </span>
          </div>
        )}

        {/* Paused & Face Absent Overlay */}
        {!isFacePresent && (
          <div className="absolute inset-0 bg-[#291509]/90 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center z-20">
            <div className="bg-[#DC2626] text-white p-3 border-[3px] border-[#291509] shadow-[4px_4px_0px_#291509] mb-3">
              <AlertTriangle className="w-8 h-8 animate-bounce" />
            </div>
            <h3 className="text-lg font-black uppercase text-[#FEF9C3] font-display">
              FACE NOT DETECTED — PLAYBACK PAUSED
            </h3>
            <p className="text-xs text-[#FFFBEB]/80 max-w-md mt-1 font-medium">
              You must remain visible to the proctoring camera. Playback automatically unlocks when your face is re-detected.
            </p>
          </div>
        )}

        {/* Center Play Button Overlay if Paused and Face Present */}
        {!isPlaying && isFacePresent && (
          <button
            onClick={togglePlay}
            className="absolute w-16 h-16 rounded-full bg-[#FDE047] text-[#291509] border-[3px] border-[#291509] shadow-[4px_4px_0px_#291509] flex items-center justify-center active:scale-95 transition-transform z-10"
          >
            <Play className="w-8 h-8 ml-1 fill-[#291509]" />
          </button>
        )}
      </div>

      {/* Segmented Timeline Bar (Non-interactive seeking disabled) */}
      <div className="relative h-4 bg-[#78350F] border-t-[3px] border-b-[3px] border-[#291509] flex">
        {segments.map((seg, idx) => {
          const segDuration = seg.end_sec - seg.start_sec;
          const segWidthPct = (segDuration / duration) * 100;
          const isDone = seg.isCompleted || idx < activeSegmentIndex;
          const isCurrent = idx === activeSegmentIndex;

          return (
            <div
              key={seg.id || idx}
              style={{ width: `${segWidthPct}%` }}
              className={`relative h-full border-r-[2px] border-[#291509] ${
                isDone ? 'bg-[#16A34A]' : isCurrent ? 'bg-[#F59E0B]' : 'bg-[#FEF9C3]/40'
              }`}
              title={`${seg.title} (${formatSeconds(seg.start_sec)} - ${formatSeconds(seg.end_sec)})`}
            >
              {isCurrent && (
                <div
                  className="absolute top-0 bottom-0 left-0 bg-[#FDE047]"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(0, ((currentTime - seg.start_sec) / segDuration) * 100)
                    )}%`,
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Custom Control Bar */}
      <div className="bg-[#FFFBEB] px-4 py-3 flex items-center justify-between gap-4">
        {/* Left: Play/Pause, Volume, Timer */}
        <div className="flex items-center gap-3">
          <button
            onClick={togglePlay}
            disabled={!isFacePresent}
            className={`
              w-10 h-10 border-[2px] border-[#291509] shadow-[2px_2px_0px_#291509] rounded-[2px] flex items-center justify-center active:translate-x-[1px] active:translate-y-[1px]
              ${isFacePresent ? 'bg-[#FDE047] text-[#291509]' : 'bg-[#EAE6DB] text-gray-400 cursor-not-allowed'}
            `}
          >
            {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 ml-0.5 fill-current" />}
          </button>

          <button
            onClick={() => {
              if (videoRef.current) {
                videoRef.current.muted = !isMuted;
                setIsMuted(!isMuted);
              }
            }}
            className="p-2 border-[2px] border-[#291509] bg-[#FEF9C3] shadow-[2px_2px_0px_#291509] rounded-[2px]"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-[#291509]" /> : <Volume2 className="w-4 h-4 text-[#291509]" />}
          </button>

          <div className="text-xs font-black font-display text-[#291509] tracking-wider">
            <span>{formatSeconds(currentTime)}</span>
            <span className="text-[#78350F]/60"> / {formatSeconds(duration)}</span>
          </div>
        </div>

        {/* Center: Current Segment Indicator */}
        <div className="hidden sm:flex items-center gap-2">
          <NeoBadge variant="amber">
            Part {activeSegmentIndex + 1}/{segments.length}
          </NeoBadge>
          <span className="text-xs font-black uppercase text-[#291509] max-w-[220px] truncate">
            {activeSeg?.title || 'Segment'}
          </span>
        </div>

        {/* Right: Anti-Cheat Badges & Fullscreen */}
        <div className="flex items-center gap-2.5">
          <NeoBadge variant="dark" className="hidden md:inline-flex">
            <Lock className="w-3 h-3 mr-1" /> 1.0x Seek-Locked
          </NeoBadge>

          <button
            onClick={toggleFullscreen}
            className="p-2 border-[2px] border-[#291509] bg-[#FDE047] shadow-[2px_2px_0px_#291509] rounded-[2px] active:translate-x-[1px] active:translate-y-[1px]"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4 text-[#291509]" /> : <Maximize2 className="w-4 h-4 text-[#291509]" />}
          </button>
        </div>
      </div>
    </div>
  );
}
