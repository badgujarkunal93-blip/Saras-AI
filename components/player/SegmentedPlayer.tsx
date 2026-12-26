'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import NextLink from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Lock,
  Unlock,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Sparkles,
  Award,
  ChevronRight,
  BookOpen,
  AlertCircle,
  RotateCw,
  Check,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { formatTime } from '@/lib/utils';
import { QuizModal, QuizQuestionItem } from './QuizModal';
import { Transcript } from './Transcript';
import { StrictModeDetector } from './StrictModeDetector';

export interface SegmentItem {
  id: string;
  order_index: number;
  title: string;
  summary?: string | null;
  start_seconds: number;
  end_seconds: number;
  quiz_questions: QuizQuestionItem[];
}

export interface NextVideoInfo {
  id: string;
  title: string;
  chapter_number: number;
}

export interface TrimRangeInfo {
  start: number;
  end: number;
  tokensUsed?: number;
  domain?: string;
}

interface SegmentedPlayerProps {
  onChapterChange?:(index:number)=>void;
  mediaSource?:string;
  browserSpace?:string;
  onCompletedCount?:(count:number)=>void;
  notebookSource?: boolean;
  videoId: string;
  youtubeVideoId: string;
  title: string;
  channel: string;
  durationSeconds?: number;
  segments: SegmentItem[];
  initialSegmentIndex?: number;
  initialSeekSeconds?: number;
  initialCompletedSegmentIds?: string[];
  nextVideo?: NextVideoInfo | null;
  prevVideo?: NextVideoInfo | null;
  onNavigateVideo?: (videoId: string) => void;
  onTimeTick?: (seconds: number) => void;
  trimRange?: TrimRangeInfo | null;
}

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady: () => void;
  }
}

export function SegmentedPlayer({
  mediaSource,onChapterChange,browserSpace,onCompletedCount,notebookSource=false,
  videoId,
  youtubeVideoId,
  title,
  channel,
  durationSeconds,
  segments,
  initialSegmentIndex = 0,
  initialSeekSeconds,
  initialCompletedSegmentIds = [],
  nextVideo,
  prevVideo,
  onNavigateVideo,
  onTimeTick,
  trimRange,
}: SegmentedPlayerProps) {
  const router = useRouter();
  const [player, setPlayer] = useState<any>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(100);
  const [currentTime, setCurrentTime] = useState(0);
  const [currentSegmentIdx, setCurrentSegmentIdx] = useState(initialSegmentIndex);
  useEffect(()=>{onChapterChange?.(currentSegmentIdx)},[onChapterChange,currentSegmentIdx]);
  const [completedSegmentIds, setCompletedSegmentIds] = useState<string[]>(
    initialCompletedSegmentIds
  );
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [isPausedDueToAttention, setIsPausedDueToAttention] = useState(false);
  const cleared=useRef(completedSegmentIds)
  cleared.current=completedSegmentIds
  const [allCompleted, setAllCompleted] = useState(false);
  const [started,setStarted]=useState(false);
  const youtubeHost = useRef<HTMLDivElement>(null);
  const playWhenReady = useRef(false);
  const [starting, setStarting] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [retry, setRetry] = useState(0);
  const [embedError,setEmbedError]=useState(false);
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [autoAdvanceTimer, setAutoAdvanceTimer] = useState<number | null>(null);
  const autoAdvanceIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const nativeVideo=useRef<HTMLVideoElement>(null);
  const playerRef = useRef<any>(null);
  const timeTrackerRef = useRef<NodeJS.Timeout | null>(null);
  const lastValidTimeRef = useRef<number>(0);
  const lockedNoticeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const onTimeTickRef = useRef(onTimeTick);
  onTimeTickRef.current = onTimeTick;

  useEffect(() => {
    setCurrentSegmentIdx(initialSegmentIndex);
    setCompletedSegmentIds(initialCompletedSegmentIds);
    setAllCompleted(false);
    setShowQuizModal(false);
    const startSec = segments[initialSegmentIndex]?.start_seconds ?? segments[0]?.start_seconds ?? 0;
    lastValidTimeRef.current = startSec;
    if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
      playerRef.current.seekTo(startSec, true);
    }
  }, [videoId, segments]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeSegment = segments[currentSegmentIdx] || segments[0];

  const cancelAutoAdvance = useCallback(() => {
    if (autoAdvanceIntervalRef.current) {
      clearInterval(autoAdvanceIntervalRef.current);
      autoAdvanceIntervalRef.current = null;
    }
    setAutoAdvanceTimer(null);
  }, []);

  const startAutoAdvance = useCallback(() => {
    if (!nextVideo) return;
    setAutoAdvanceTimer(5);
    if (autoAdvanceIntervalRef.current) clearInterval(autoAdvanceIntervalRef.current);

    autoAdvanceIntervalRef.current = setInterval(() => {
      setAutoAdvanceTimer((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          if (autoAdvanceIntervalRef.current) {
            clearInterval(autoAdvanceIntervalRef.current);
            autoAdvanceIntervalRef.current = null;
          }
          if (onNavigateVideo) {
            onNavigateVideo(nextVideo.id);
          } else {
            router.push(`/video/${nextVideo.id}`);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [nextVideo, onNavigateVideo, router]);

  useEffect(() => {
    return () => {
      if (autoAdvanceIntervalRef.current) {
        clearInterval(autoAdvanceIntervalRef.current);
      }
    };
  }, []);

  // Helper to show locked notice
  const triggerLockedNotice = (msg: string) => {
    setLockedNotice(msg);
    if (lockedNoticeTimeoutRef.current) clearTimeout(lockedNoticeTimeoutRef.current);
    lockedNoticeTimeoutRef.current = setTimeout(() => {
      setLockedNotice(null);
    }, 3500);
  };

  // Register or touch video progress on load so it appears in Learning History with latest last_watched_at
  useEffect(() => {
    const touchProgress = async () => {
      try {
        await fetch('/api/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            videoId,
            currentSegmentIndex: initialSegmentIndex,
          }),
        });
      } catch (e) {
        console.warn('Failed to register initial progress:', e);
      }
    };
    if(!notebookSource) touchProgress();
  }, [videoId, initialSegmentIndex, notebookSource]);

  // 1. Initialize YouTube IFrame Player with Controls & Native Seeking Disabled
  useEffect(() => {
    setStarted(false);
    setPlayer(null);
    setIsPlaying(false);
    setEmbedError(false);
    setBlocked(false);
    setStarting(false);
    playWhenReady.current = false;
    const file=nativeVideo.current;
    if(mediaSource&&file){
      const adapter={
        getCurrentTime:()=>file.currentTime,
        seekTo:(time:number)=>{file.currentTime=time},
        playVideo:()=>file.play().catch(()=>{setIsPlaying(false);setEmbedError(true)}),
        pauseVideo:()=>file.pause(),
        mute:()=>{file.muted=true},unMute:()=>{file.muted=false},
        setVolume:(v:number)=>{file.volume=v/100},
        getPlayerState:()=>file.paused?2:1,
      };
      playerRef.current=adapter;
      setPlayer(adapter);
      file.currentTime=initialSeekSeconds??activeSegment.start_seconds;
      return ()=>{file.pause();playerRef.current=null};
    }
    const host = youtubeHost.current;
    if (!host) return;
    // The iframe API replaces its target. Keep React's host intact on remount.
    const target = document.createElement('div');
    target.className = 'w-full h-full';
    host.replaceChildren(target);
    let disposed = false;
    let instance: any;
    const fail = () => {
      if (disposed) return;
      playWhenReady.current = false;
      setStarting(false);
      setIsPlaying(false);
      setEmbedError(true);
    };
    const readyTimer = window.setTimeout(() => {
      if (!playerRef.current) fail();
    }, 25000);
    const initPlayer = () => {
      if (disposed || instance || !window.YT?.Player || !/^[a-zA-Z0-9_-]{11}$/.test(youtubeVideoId)) return;

      const resume = retry ? lastValidTimeRef.current : initialSeekSeconds;
      const safeStartTime = resume !== undefined && resume >= activeSegment.start_seconds &&
        resume < activeSegment.end_seconds ? Math.floor(resume) : activeSegment.start_seconds;

      instance = new window.YT.Player(target, {
        videoId: youtubeVideoId,
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          rel: 0,
          fs: 0,
          iv_load_policy: 3,
          playsinline: 1,
          enablejsapi: 1,
          origin: typeof window !== 'undefined' ? window.location.origin : '',
          start: safeStartTime,
        },
        events: {
          onError: (event: { data: number }) => {
            if (disposed) return;
            console.warn("YouTube player error", event.data);
            playerRef.current = null;
            setPlayer(null);
            fail();
          },
          onAutoplayBlocked: () => {
            if (disposed) return;
            setStarting(false);
            setIsPlaying(false);
            setBlocked(true);
          },
          onReady: (event: any) => {
            if (disposed) return;
            window.clearTimeout(readyTimer);
            setEmbedError(false);
            setPlayer(event.target);
            playerRef.current = event.target;
            lastValidTimeRef.current = safeStartTime;
            if (safeStartTime > 0 && typeof event.target.seekTo === 'function' && !event.target.getPlayerState) {
              event.target.seekTo(safeStartTime, true);
            }
            if (playWhenReady.current) {
              playWhenReady.current = false;
              event.target.playVideo();
            }
          },
          onStateChange: (event: any) => {
            if (disposed) return;
            if (event.data === 1 || event.data === 2 || event.data === 0) setStarting(false);
            if(event.data===1){
              setBlocked(false);
              setStarted(true);
              setEmbedError(false);
            }
            setIsPlaying(event.data === 1);
            if(event.data===0 && segments.some(s=>s.quiz_questions.length&&!cleared.current.includes(s.id))){
              setShowQuizModal(true)
            } else if (event.data === 0) {
              setAllCompleted(true);
              if (nextVideo) {
                startAutoAdvance();
              }
            }
          },
        },
      });
    };

    let script = document.querySelector<HTMLScriptElement>('script[src="https://www.youtube.com/iframe_api"]');
    const failedScript = () => {
      script?.remove();
      fail();
    };
    if (window.YT?.Player) {
      initPlayer();
    } else {
      window.onYouTubeIframeAPIReady = initPlayer;
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(script);
      }
      script.addEventListener('error', failedScript);
    }

    return () => {
      disposed = true;
      window.clearTimeout(readyTimer);
      script?.removeEventListener('error', failedScript);
      if (window.onYouTubeIframeAPIReady === initPlayer) window.onYouTubeIframeAPIReady = () => {};
      playerRef.current = null;
      instance?.destroy?.();
      host.replaceChildren();
    };
  }, [youtubeVideoId, mediaSource, retry]);

  // Listen for external seek requests (e.g. from Smart Notes timestamp links)
  useEffect(() => {
    const handleSeekEvent = (e: any) => {
      const targetSeconds = e.detail?.seconds;
      if (
        typeof targetSeconds === 'number' &&
        playerRef.current &&
        typeof playerRef.current.seekTo === 'function'
      ) {
        // Find which segment this timestamp belongs to
        const segIdx = segments.findIndex(
          (s) => targetSeconds >= s.start_seconds && targetSeconds <= s.end_seconds
        );

        if (segIdx !== -1) {
          const targetSeg = segments[segIdx];
          const isCompleted = completedSegmentIds.includes(targetSeg.id);
          const isCurrent = segIdx === currentSegmentIdx;

          if (isCompleted || isCurrent || segIdx <= currentSegmentIdx) {
            setCurrentSegmentIdx(segIdx);
            lastValidTimeRef.current = targetSeconds;
            playerRef.current.seekTo(targetSeconds, true);
            playerRef.current.playVideo();
            setIsPlaying(true);
            containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          } else {
            triggerLockedNotice(`🔒 Chapter ${segIdx + 1} is locked! Complete current quiz to unlock.`);
          }
        } else {
          lastValidTimeRef.current = targetSeconds;
          playerRef.current.seekTo(targetSeconds, true);
          playerRef.current.playVideo();
          setIsPlaying(true);
          containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    };

    window.addEventListener('seek-video-player', handleSeekEvent);
    return () => window.removeEventListener('seek-video-player', handleSeekEvent);
  }, [segments, completedSegmentIds, currentSegmentIdx]);

  // 2. Programmatic Enforcement & Boundary Monitoring Loop
  useEffect(() => {
    if (timeTrackerRef.current) clearInterval(timeTrackerRef.current);

    timeTrackerRef.current = setInterval(() => {
      if (!playerRef.current || typeof playerRef.current.getCurrentTime !== 'function') return;

      const time = playerRef.current.getCurrentTime();
      setCurrentTime(time);
      onTimeTickRef.current?.(time);

      if (!activeSegment) return;

      const isSegmentAlreadyDone = completedSegmentIds.includes(activeSegment.id);

      // A delayed timer can skip past the boundary in a background tab.
      if (notebookSource && !isSegmentAlreadyDone && time>=activeSegment.end_seconds-0.15){
        playerRef.current.pauseVideo();
        if(!showQuizModal)playerRef.current.seekTo(Math.max(activeSegment.start_seconds,activeSegment.end_seconds-0.3),true);
        setIsPlaying(false);
        setShowQuizModal(true);
        return;
      }
      // A. Check if user illegally scrubbed forward into locked territory
      if (time > activeSegment.end_seconds + 0.5) {
        if (!isSegmentAlreadyDone) {
          console.warn(`[SEEK_LOCK] Blocked illegal seek to ${time}s (max allowed: ${activeSegment.end_seconds}s)`);
          playerRef.current.pauseVideo();
          playerRef.current.seekTo(activeSegment.start_seconds, true);
          setIsPlaying(false);
          triggerLockedNotice(`🔒 Complete the checkpoint for Part ${currentSegmentIdx + 1} first to unlock future chapters.`);
          return;
        }
      }

      // B. Check if playback reached current segment boundary
      if (time >= activeSegment.end_seconds - (notebookSource?0.15:0.4)) {
        if (!isSegmentAlreadyDone && activeSegment.quiz_questions?.length > 0) {
          playerRef.current.pauseVideo();
          playerRef.current.seekTo(activeSegment.end_seconds - 0.1, true);
          setIsPlaying(false);

          if (!showQuizModal) {
            setShowQuizModal(true);
          }
          return;
        } else if (isSegmentAlreadyDone) {
          if (currentSegmentIdx < segments.length - 1) {
            const nextIdx = currentSegmentIdx + 1;
            const nextSeg = segments[nextIdx];
            const isNextUnlocked =
              completedSegmentIds.includes(activeSegment.id) ||
              completedSegmentIds.includes(nextSeg.id);

            if (isNextUnlocked) {
              setCurrentSegmentIdx(nextIdx);
            }
          }
        }
      }

      // C. Update last safe valid time
      if (time >= activeSegment.start_seconds && time <= activeSegment.end_seconds) {
        lastValidTimeRef.current = time;
      }
    }, 200);

    return () => {
      if (timeTrackerRef.current) clearInterval(timeTrackerRef.current);
    };
  }, [activeSegment, completedSegmentIds, currentSegmentIdx, segments, showQuizModal,notebookSource]);

  // 3. Custom Playback Controls
  const togglePlayPause = () => {
    if (showQuizModal) return;
    if (!playerRef.current) {
      // A click can arrive before the API script or the iframe is ready.
      if (!mediaSource && !embedError) {
        playWhenReady.current = true;
        setStarting(true);
      }
      return;
    }
    if (isPlaying) {
      playerRef.current.pauseVideo();
      setIsPlaying(false);
      return;
    }
    if (currentTime >= activeSegment.end_seconds - 0.5 && !completedSegmentIds.includes(activeSegment.id)) {
      setShowQuizModal(true);
      return;
    }
    setBlocked(false);
    if (!mediaSource) setStarting(true);
    // YouTube confirms playback via onStateChange. Buffering is not a failure.
    playerRef.current.playVideo();
  };

  const handleMuteToggle = () => {
    if (!playerRef.current) return;
    if (isMuted) {
      playerRef.current.unMute();
      setIsMuted(false);
    } else {
      playerRef.current.mute();
      setIsMuted(true);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value, 10);
    setVolume(val);
    if (playerRef.current) {
      playerRef.current.setVolume(val);
      if (val === 0) {
        setIsMuted(true);
      } else if (isMuted) {
        playerRef.current.unMute();
        setIsMuted(false);
      }
    }
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().catch((err) => {
        console.warn('Fullscreen error:', err);
      });
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  // 4. Custom Seeking within Current Segment
  const handleSeekWithinSegment = (targetTime: number) => {
    if (!playerRef.current || !activeSegment) return;

    const isCompleted = completedSegmentIds.includes(activeSegment.id);
    const maxTime = isCompleted ? activeSegment.end_seconds : activeSegment.end_seconds - 0.2;
    const clampedTime = Math.max(activeSegment.start_seconds, Math.min(targetTime, maxTime));

    playerRef.current.seekTo(clampedTime, true);
    setCurrentTime(clampedTime);
    lastValidTimeRef.current = clampedTime;
  };

  // 5. Jump to Completed / Unlocked Segment
  const handleSelectSegment = (index: number) => {
    const targetSegment = segments[index];
    if (!targetSegment) return;

    const isUnlocked =
      index === 0 ||
      completedSegmentIds.includes(segments[index - 1]?.id) ||
      completedSegmentIds.includes(targetSegment.id);

    if (!isUnlocked) {
      triggerLockedNotice(
        `🔒 Part ${index + 1} is locked. Complete the checkpoint for Part ${index} to unlock this section.`
      );
      return;
    }

    setCurrentSegmentIdx(index);
    if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
      playerRef.current.seekTo(targetSegment.start_seconds, true);
      playerRef.current.playVideo();
      setIsPlaying(true);
      setCurrentTime(targetSegment.start_seconds);
      lastValidTimeRef.current = targetSegment.start_seconds;
    }
  };

  // 6. Checkpoint Quiz Completion Handler
  const grade = async (answers:Record<string,string>)=>{
    if(browserSpace)return (await (await import('../notebook/browserLessons')).browserApi('/'+browserSpace+'/grade',{id:videoId,segment:activeSegment.id,answers},'PATCH')).passed===true;
    if(notebookSource){
      const result=await fetch('/api/study-spaces/video',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:videoId,segment:activeSegment.id,answers})});
      if(!result.ok)throw Error();
      return (await result.json()).passed===true;
    }
    const res=await fetch('/api/progress',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({videoId,completedSegmentId:activeSegment.id,answers})})
    if(!res.ok)throw new Error()
    return (await res.json()).passed === true
  }
  const handleQuizComplete = () => {
    setShowQuizModal(false);

    const updatedCompleted = Array.from(
      new Set([...completedSegmentIds, activeSegment.id])
    );
    setCompletedSegmentIds(updatedCompleted);
    onCompletedCount?.(updatedCompleted.length);

    const nextIndex = currentSegmentIdx + 1;
    const isLessonFinished = nextIndex >= segments.length;

    if (isLessonFinished) {
      setAllCompleted(true);
      if (playerRef.current) playerRef.current.pauseVideo();
      if (nextVideo) {
        startAutoAdvance();
      }
    } else {
      setCurrentSegmentIdx(nextIndex);
      const nextSegment = segments[nextIndex];
      if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
        playerRef.current.seekTo(nextSegment.start_seconds, true);
        playerRef.current.playVideo();
        setIsPlaying(true);
        setCurrentTime(nextSegment.start_seconds);
        lastValidTimeRef.current = nextSegment.start_seconds;
      }
    }
  };

  const handleRetrySegment = () => {
    setShowQuizModal(false);
    if (playerRef.current && typeof playerRef.current.seekTo === 'function') {
      playerRef.current.seekTo(activeSegment.start_seconds, true);
      playerRef.current.playVideo();
      setIsPlaying(true);
      setCurrentTime(activeSegment.start_seconds);
      lastValidTimeRef.current = activeSegment.start_seconds;
    }
  };

  const handleAutoPause = () => {
    if (playerRef.current && typeof playerRef.current.pauseVideo === 'function') {
      playerRef.current.pauseVideo();
      setIsPlaying(false);
    }
  };

  const handleUserResume = () => {
    if (playerRef.current && typeof playerRef.current.playVideo === 'function' && !showQuizModal) {
      playerRef.current.playVideo();
      setIsPlaying(true);
    }
  };

  const segmentDuration = activeSegment ? activeSegment.end_seconds - activeSegment.start_seconds : 1;
  const segmentElapsed = Math.max(0, currentTime - (activeSegment?.start_seconds || 0));
  const activeSegmentFraction = Math.min(1, Math.max(0, segmentElapsed / (segmentDuration || 1)));

  return (
    <div className="space-y-6" ref={containerRef}>
      {embedError&&<aside role="alert" className="book-card">
       {mediaSource?<p>Video playback failed. Check the file permissions and browser format support.</p>:<><p>YouTube could not play this video here. Check access on YouTube or use the chapter notes.</p>
       <a className="s-chip" target="_blank" rel="noopener noreferrer" href={'https://www.youtube.com/watch?v='+youtubeVideoId+'&t='+activeSegment.start_seconds}>Open chapter on YouTube ↗</a></>}
       {!mediaSource && <button className="s-btn" onClick={() => setRetry(n => n + 1)}>Retry player</button>}
       {notebookSource&&!completedSegmentIds.includes(activeSegment.id)&&<button className="s-btn lime" onClick={()=>setShowQuizModal(true)}>Take chapter quiz</button>}
      </aside>}
      {/* ─────────────────────────────────────────────────────────────
          1. VIDEO PLAYER CONTAINER WITH NEO-BRUTALIST FRAME
      ───────────────────────────────────────────────────────────── */}
      <div className="relative rounded-3xl overflow-hidden bg-black border-2 border-[#111218] shadow-neo-lg group">
        {/* YouTube IFrame Embed */}
        <div className="relative aspect-video w-full">
          {mediaSource?<video ref={nativeVideo} playsInline preload="metadata" src={mediaSource} className="w-full h-full" aria-label={title}
           onPlaying={()=>{setStarted(true);setEmbedError(false);setIsPlaying(true)}} onPause={()=>setIsPlaying(false)}
           onEnded={()=>{if(!completedSegmentIds.includes(activeSegment.id))setShowQuizModal(true);else setAllCompleted(true)}}
           onError={()=>setEmbedError(true)}/>:<div
            ref={youtubeHost}
            className="w-full h-full object-cover pointer-events-none"
          />}
        </div>

        {notebookSource&&!started&&!embedError&&!isPlaying&&(
          <div className="absolute inset-0 grid place-items-center bg-cover bg-center" style={{backgroundImage:mediaSource?"none":`linear-gradient(#11121833,#11121888),url("https://i.ytimg.com/vi/${youtubeVideoId}/hqdefault.jpg")`}}>
            <span className="inline-flex items-center gap-2 rounded-full bg-[#b8ff3d] px-5 py-3 font-bold text-[#111218]">
              <Play size={18} fill="currentColor"/>{blocked ? 'Press play to start' : starting ? 'Starting lecture…' : player ? 'Play lecture' : 'Loading lecture…'}
            </span>
          </div>
        )}
        {/* Click-to-Play/Pause Invisible Overlay Layer */}
        <button
          type="button"
          aria-label={isPlaying ? 'Pause lecture' : 'Play lecture'}
          onClick={togglePlayPause}
          className="absolute inset-0 z-10 cursor-pointer bg-transparent"
        />

        {/* Locked Notice Notification Toast */}
        {lockedNotice && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-[var(--surface)] border-2 border-[#111218] text-[var(--text)] text-xs font-bold flex items-center gap-2 shadow-neo animate-in fade-in">
            <Lock className="w-4 h-4 text-[#b8ff3d] flex-shrink-0" />
            <span>{lockedNotice}</span>
          </div>
        )}

        {/* Lesson Finished Full Overlay */}
        {allCompleted && (
          <div className="absolute inset-0 z-30 bg-[var(--surface)]/95 backdrop-blur-sm flex items-center justify-center p-6 text-center animate-in fade-in">
            <div className="max-w-md w-full space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#B8FF3D] border-2 border-[#111218] flex items-center justify-center mx-auto text-[#111218] shadow-neo-sm">
                <Award className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-2xl font-extrabold text-[var(--text)] font-display uppercase">
                  Chapter Completed!
                </h3>
                <p className="text-xs text-[var(--muted)] font-medium leading-relaxed">
                  You successfully cleared all {segments.length} checkpoint quizzes for this chapter!
                </p>
              </div>

              {nextVideo ? (
                <div className="p-3.5 bg-[#E9DFFF] border-2 border-[#111218] rounded-2xl text-left space-y-2 shadow-neo-sm">
                  <div className="flex items-center justify-between">
                    <span className="badge-lime px-2 py-0.5 text-[9px] font-extrabold uppercase font-display">
                      Up Next: Chapter {nextVideo.chapter_number}
                    </span>
                    {autoAdvanceTimer !== null && (
                      <span className="text-[10px] font-mono font-bold text-[#111218] bg-white px-2 py-0.5 rounded border border-[#111218]">
                        Auto-advance: {autoAdvanceTimer}s
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold text-[#111218] font-display line-clamp-1">
                    {nextVideo.title}
                  </p>
                  {autoAdvanceTimer !== null && (
                    <div className="w-full bg-white/70 border border-[#111218] rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-[#B8FF3D] h-full transition-all duration-1000 ease-linear"
                        style={{ width: `${(autoAdvanceTimer / 5) * 100}%` }}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3 bg-[#DDF6BD] border-2 border-[#111218] rounded-xl text-center space-y-1">
                  <span className="text-xs font-extrabold font-display uppercase text-[#111218]">
                    Entire Module Completed!
                  </span>
                  <p className="text-[11px] text-[#21232C] font-medium">
                    You have mastered all 10 chapters of this curriculum specialization!
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {nextVideo ? (
                  <>
                    <button
                      onClick={() => {
                        cancelAutoAdvance();
                        if (onNavigateVideo) {
                          onNavigateVideo(nextVideo.id);
                        } else {
                          router.push(`/video/${nextVideo.id}`);
                        }
                      }}
                      className="neo-btn-lime px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 shadow-neo-sm"
                    >
                      <span>Next Chapter Now</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#111218]" />
                    </button>
                    {autoAdvanceTimer !== null && (
                      <button
                        onClick={cancelAutoAdvance}
                        className="neo-btn-outline px-3 py-2 text-xs font-bold"
                      >
                        Cancel Auto
                      </button>
                    )}
                  </>
                ) : (
                  <NextLink
                    href="/course/vertex-gdna"
                    className="neo-btn-lime px-4 py-2 text-xs font-bold"
                  >
                    Curriculum Overview →
                  </NextLink>
                )}
                <button
                  onClick={() => {
                    cancelAutoAdvance();
                    setAllCompleted(false);
                    handleSelectSegment(0);
                  }}
                  className="neo-btn-outline px-3 py-2 text-xs font-bold"
                >
                  Replay Chapter
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ─────────────────────────────────────────────────────────────
            2. CUSTOM CONTROLS BAR
        ───────────────────────────────────────────────────────────── */}
        <div className="absolute bottom-0 left-0 right-0 z-20 p-4 bg-gradient-to-t from-black/95 via-black/75 to-transparent flex flex-col gap-3">
          {notebookSource && (
            <input
              type="range"
              aria-label="Seek within current chapter"
              aria-valuetext={formatTime(Math.max(currentTime, activeSegment.start_seconds))}
              min={activeSegment.start_seconds}
              max={activeSegment.end_seconds - 1}
              value={Math.max(activeSegment.start_seconds, Math.min(Math.floor(currentTime), activeSegment.end_seconds - 1))}
              disabled={!player || showQuizModal || embedError}
              onChange={event => handleSeekWithinSegment(event.currentTarget.valueAsNumber)}
              className="w-full cursor-pointer accent-[#B8FF3D]"
              style={{padding:0, height:16}}
            />
          )}
          {/* Custom Segmented Timeline */}
          <div className={notebookSource ? "hidden" : "flex items-center gap-1.5 w-full"}>
            {segments.map((seg, idx) => {
              const isSegActive = idx === currentSegmentIdx;
              const isSegDone = completedSegmentIds.includes(seg.id);
              const isUnlocked =
                idx === 0 ||
                completedSegmentIds.includes(segments[idx - 1]?.id) ||
                isSegDone;

              let fillPercent = 0;
              if (isSegDone && !isSegActive) {
                fillPercent = 100;
              } else if (isSegActive) {
                fillPercent = activeSegmentFraction * 100;
              }

              return (
                <div
                  key={seg.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isUnlocked) {
                      handleSelectSegment(idx);
                    } else {
                      triggerLockedNotice(
                        `🔒 Complete Part ${idx} checkpoint first to unlock Part ${idx + 1}.`
                      );
                    }
                  }}
                  className={`relative flex-1 h-2 rounded-full overflow-hidden transition-all cursor-pointer border border-[#111218] ${
                    isUnlocked
                      ? 'bg-white/20 hover:bg-white/40'
                      : 'bg-white/10 cursor-not-allowed opacity-50'
                  }`}
                  title={
                    isUnlocked
                      ? `${seg.title} (${formatTime(seg.start_seconds)} – ${formatTime(seg.end_seconds)})`
                      : `Locked: Complete prior checkpoints to unlock`
                  }
                >
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${
                      isSegDone
                        ? 'bg-[#B8FF3D]'
                        : isSegActive
                        ? 'bg-[#B8FF3D]'
                        : 'bg-transparent'
                    }`}
                    style={{ width: `${fillPercent}%` }}
                  />

                  {!isUnlocked && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <Lock className="w-2 h-2 text-slate-400" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bottom Controls Row */}
          <div className="flex items-center justify-between text-xs text-white">
            <div className="flex items-center gap-3">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlayPause();
                }}
                className="p-2 rounded-xl bg-[#B8FF3D] hover:bg-[#C6FF57] text-[#111218] border border-[#111218] transition-colors shadow-sm"
                title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-[#111218]" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-[#111218] ml-0.5" />
                )}
              </button>

              <div className="font-mono text-xs text-white font-bold flex items-center gap-1.5">
                <span>{formatTime(currentTime)}</span>
                <span className="text-slate-400">/</span>
                <span className="text-slate-300">
                  {formatTime(activeSegment?.end_seconds || durationSeconds || 0)}
                </span>
                <span className="badge-lime px-2 py-0.2 text-[9px] font-display ml-1">
                  Part {currentSegmentIdx + 1}
                </span>
                {trimRange && (
                  <span className="px-2 py-0.5 rounded bg-[#E9DFFF] text-[#111218] border border-[#111218] text-[9px] font-mono font-bold">
                    TRIM {formatTime(trimRange.start)}–{formatTime(trimRange.end)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleMuteToggle();
                  }}
                  className="text-slate-300 hover:text-white transition-colors"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  onClick={(e) => e.stopPropagation()}
                  className="w-16 h-1 accent-[#B8FF3D] bg-white/20 rounded-lg cursor-pointer"
                />
              </div>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFullscreen();
                }}
                className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                title="Fullscreen"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          3. STRICT FOCUS ATTENTION MONITOR INTEGRATION
      ───────────────────────────────────────────────────────────── */}
      {!notebookSource && <><Transcript id={youtubeVideoId} time={currentTime} player={player}/>
      <StrictModeDetector
        videoId={videoId}
        currentSegmentId={activeSegment?.id}
        onAutoPause={handleAutoPause}
        onUserResume={handleUserResume}
        isPausedDueToAttention={isPausedDueToAttention}
        setIsPausedDueToAttention={setIsPausedDueToAttention}
      /></>}

      {/* ─────────────────────────────────────────────────────────────
          4. TOPIC CHECKPOINTS TIMELINE GRID
      ───────────────────────────────────────────────────────────── */}
      <div className="bg-[var(--surface)] border border-[var(--line)] p-5 rounded-2xl space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-[var(--line)]">
          <div className="flex items-center gap-2">
            <span className="badge-lime px-2 py-0.5 text-[10px] uppercase font-bold">
              Roadmap
            </span>
            <h3 className="text-xs font-extrabold text-[var(--text)] uppercase tracking-wider font-display m-0">
              Topic Checkpoints
            </h3>
          </div>
          <span className="text-xs font-bold text-[var(--muted)] font-mono">
            {completedSegmentIds.length}/{segments.length} Cleared
          </span>
        </div>

        {/* Checkpoint Part Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {segments.map((seg, idx) => {
            const isActive = idx === currentSegmentIdx;
            const isCompleted = completedSegmentIds.includes(seg.id);
            const isUnlocked =
              idx === 0 ||
              completedSegmentIds.includes(segments[idx - 1]?.id) ||
              isCompleted;

            return (
              <button
                key={seg.id}
                onClick={() => handleSelectSegment(idx)}
                className={`p-3.5 rounded-2xl border text-left transition-all relative flex flex-col justify-between min-h-[90px] ${
                  isActive
                    ? 'bg-[#B8FF3D] text-[#111218] border-[#111218] shadow-[3px_3px_0_#111218] font-bold'
                    : isCompleted
                    ? 'bg-[#DDF6BD] text-[#111218] border-[#111218]'
                    : isUnlocked
                    ? 'bg-[var(--paper)] text-[var(--text)] border-[var(--line)] hover:border-[#b8ff3d]'
                    : 'bg-[var(--paper)] text-[var(--muted)] border-[var(--line)] opacity-55 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider font-display">
                    Part {idx + 1}
                  </span>

                  {isCompleted ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#111218]" />
                  ) : !isUnlocked ? (
                    <Lock className="w-3 h-3 opacity-70" />
                  ) : isActive ? (
                    <span className="w-2 h-2 rounded-full bg-[#111218] animate-pulse" />
                  ) : null}
                </div>

                <p className="text-xs font-bold line-clamp-1 my-1 font-display m-0">
                  {seg.title}
                </p>

                <span className="text-[10px] opacity-75 font-mono font-semibold">
                  {formatTime(seg.start_seconds)} – {formatTime(seg.end_seconds)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Current Segment Overview */}
        {activeSegment && (
          <div className="p-4 rounded-2xl bg-[var(--paper)] border border-[var(--line)] flex items-start gap-3">
            <div className="p-1.5 rounded-lg bg-[#B8FF3D] border border-[#111218] text-[#111218] flex-shrink-0 mt-0.5">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <div className="space-y-0.5">
              <h4 className="text-xs font-extrabold text-[var(--text)] font-display m-0">
                Active Topic: {activeSegment.title}
              </h4>
              <p className="text-xs text-[var(--muted)] font-medium leading-relaxed m-0">
                {activeSegment.summary ||
                  'Watch through this chapter to unlock the verification quiz.'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          5. CHECKPOINT QUIZ MODAL
      ───────────────────────────────────────────────────────────── */}
      {activeSegment && (
        <QuizModal key={activeSegment.id+String(showQuizModal)} onGrade={grade}
          segmentTitle={activeSegment.title}
          segmentIndex={currentSegmentIdx}
          totalSegments={segments.length}
          questions={activeSegment.quiz_questions}
          isOpen={showQuizModal}
          onComplete={handleQuizComplete}
          onRetrySegment={handleRetrySegment}
        />
      )}
    </div>
  );
}
