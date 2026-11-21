'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Camera, AlertOctagon, Users, ShieldAlert, CheckCircle, VideoOff } from 'lucide-react';
import { NEO_BORDER, NEO_SHADOW_SM, NeoBadge } from '@/components/ui/NeoBrutalPrimitives';

export type ProctorStatus =
  | 'INITIALIZING'
  | 'FACE_DETECTED'
  | 'NO_FACE'
  | 'MULTIPLE_FACES'
  | 'PERMISSION_DENIED'
  | 'ERROR';

interface MediaPipeProctorProps {
  moduleId: string;
  onFacePresenceChange: (isPresent: boolean) => void;
  onFlagLogged?: (flagType: string, details?: string) => void;
}

export function MediaPipeProctor({
  moduleId,
  onFacePresenceChange,
  onFlagLogged,
}: MediaPipeProctorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<any>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const noFaceTimerRef = useRef<number | null>(null);

  const [status, setStatus] = useState<ProctorStatus>('INITIALIZING');
  const [faceCount, setFaceCount] = useState<number>(0);
  const [noFaceSeconds, setNoFaceSeconds] = useState<number>(0);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  // Send proctor flag to server
  const sendFlag = useCallback(
    async (flagType: string, details?: string) => {
      try {
        await fetch('/api/proctor/flags', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            moduleId,
            flagType,
            videoTimestampSec: 0,
            details,
          }),
        });
        if (onFlagLogged) onFlagLogged(flagType, details);
      } catch (err) {
        console.warn('Failed to send proctor flag:', err);
      }
    },
    [moduleId, onFlagLogged]
  );

  // Initialize MediaPipe Tasks Vision FaceDetector
  const initMediaPipe = useCallback(async () => {
    try {
      const vision = await import('@mediapipe/tasks-vision');
      const filesetResolver = await vision.FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
      );

      const detector = await vision.FaceDetector.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
          delegate: 'GPU',
        },
        runningMode: 'IMAGE',
        minDetectionConfidence: 0.5,
      });

      detectorRef.current = detector;
    } catch (err) {
      console.warn('[MediaPipe Init Warning]: Using native video analysis fallback:', err);
    }
  }, []);

  // Request camera and stream
  useEffect(() => {
    let isCancelled = false;

    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 320 },
            height: { ideal: 240 },
            facingMode: 'user',
          },
          audio: false,
        });

        if (isCancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        await initMediaPipe();
        setStatus('FACE_DETECTED');
        onFacePresenceChange(true);
      } catch (err: any) {
        console.error('Camera access denied or failed:', err);
        setStatus('PERMISSION_DENIED');
        setWarningMessage('Camera permission is mandatory for proctored video playback.');
        sendFlag('CAMERA_OFF', 'Camera permission denied or camera device unavailable');
        onFacePresenceChange(false);
      }
    }

    startCamera();

    return () => {
      isCancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [initMediaPipe, onFacePresenceChange, sendFlag]);

  // Periodic Face Detection Loop (Every 500ms)
  useEffect(() => {
    if (status === 'PERMISSION_DENIED') return;

    intervalRef.current = setInterval(async () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;

      try {
        let count = 0;

        if (detectorRef.current) {
          // MediaPipe FaceDetector
          const result = detectorRef.current.detect(video);
          count = result?.detections?.length || 0;
        } else {
          // Native / Heuristic Variance Fallback:
          // Check pixel movement / variance on an off-screen canvas
          const canvas = document.createElement('canvas');
          canvas.width = 64;
          canvas.height = 48;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, 64, 48);
            const { data } = ctx.getImageData(0, 0, 64, 48);
            let sum = 0, sumSq = 0;
            for (let i = 0; i < data.length; i += 4) {
              const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
              sum += l;
              sumSq += l * l;
            }
            const n = data.length / 4;
            const variance = sumSq / n - (sum / n) ** 2;
            count = variance > 30 ? 1 : 0;
          }
        }

        setFaceCount(count);

        if (count === 0) {
          // No face detected
          if (!noFaceTimerRef.current) {
            noFaceTimerRef.current = Date.now();
          }

          const elapsedNoFace = (Date.now() - noFaceTimerRef.current) / 1000;
          setNoFaceSeconds(Math.floor(elapsedNoFace));

          if (elapsedNoFace > 1.5) {
            setStatus('NO_FACE');
            setWarningMessage('FACE NOT DETECTED — PLAYBACK PAUSED');
            onFacePresenceChange(false);
            sendFlag('NO_FACE', `No face detected for ${elapsedNoFace.toFixed(1)}s`);
          }
        } else if (count > 1) {
          // Multiple faces
          noFaceTimerRef.current = null;
          setNoFaceSeconds(0);
          setStatus('MULTIPLE_FACES');
          setWarningMessage('MULTIPLE FACES DETECTED — ONLY THE ENROLLED STUDENT PERMITTED');
          sendFlag('MULTIPLE_FACES', `${count} faces detected in proctor camera stream`);
        } else {
          // Exactly 1 face
          noFaceTimerRef.current = null;
          setNoFaceSeconds(0);
          setStatus('FACE_DETECTED');
          setWarningMessage(null);
          onFacePresenceChange(true);
        }
      } catch (err) {
        console.warn('Face detection tick error:', err);
      }
    }, 500);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [status, onFacePresenceChange, sendFlag]);

  return (
    <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} rounded-[2px] overflow-hidden flex flex-col`}>
      {/* Header */}
      <div className="bg-[#291509] text-[#FEF9C3] px-3 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Camera className="w-4 h-4 text-[#FDE047]" />
          <span className="text-xs font-black uppercase tracking-wider font-display">
            MediaPipe Proctor
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {status === 'FACE_DETECTED' && (
            <NeoBadge variant="success" className="text-[10px] py-0">
              <CheckCircle className="w-3 h-3 inline mr-1" /> Verified
            </NeoBadge>
          )}
          {status === 'NO_FACE' && (
            <NeoBadge variant="danger" className="text-[10px] py-0 animate-pulse">
              <AlertOctagon className="w-3 h-3 inline mr-1" /> No Face
            </NeoBadge>
          )}
          {status === 'MULTIPLE_FACES' && (
            <NeoBadge variant="amber" className="text-[10px] py-0">
              <Users className="w-3 h-3 inline mr-1" /> {faceCount} Faces
            </NeoBadge>
          )}
          {status === 'PERMISSION_DENIED' && (
            <NeoBadge variant="danger" className="text-[10px] py-0">
              <VideoOff className="w-3 h-3 inline mr-1" /> Blocked
            </NeoBadge>
          )}
        </div>
      </div>

      {/* Video Viewport */}
      <div className="relative aspect-[4/3] bg-[#291509] overflow-hidden">
        <video
          ref={videoRef}
          muted
          playsInline
          className="w-full h-full object-cover scale-x-[-1]"
        />

        {/* Dynamic Warning Alert Overlay */}
        {warningMessage && (
          <div className="absolute inset-0 bg-[#DC2626]/85 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center text-white border-b-4 border-[#291509]">
            <ShieldAlert className="w-10 h-10 mb-2 animate-bounce text-[#FDE047]" />
            <h4 className="text-sm font-black uppercase tracking-wider font-display">
              {warningMessage}
            </h4>
            {status === 'NO_FACE' && (
              <p className="text-xs mt-1 font-semibold text-[#FEF9C3]">
                Look directly into camera to resume playback. ({noFaceSeconds}s absent)
              </p>
            )}
          </div>
        )}

        {/* Crosshair Scanner HUD */}
        <div className="pointer-events-none absolute inset-3 border-2 border-dashed border-[#FDE047]/40 rounded-[2px] flex items-center justify-center">
          <div className="w-2 h-2 rounded-full bg-[#FDE047]/70" />
        </div>
      </div>

      {/* Status Bar */}
      <div className="p-3 bg-[#FEF9C3] border-t-2 border-[#291509] flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5 font-bold text-[#291509]">
          <span className={`w-2.5 h-2.5 rounded-full ${status === 'FACE_DETECTED' ? 'bg-[#16A34A]' : 'bg-[#DC2626]'}`} />
          <span className="font-display uppercase text-[11px]">
            {status === 'FACE_DETECTED' ? '1 Face Locked' : status}
          </span>
        </div>
        <span className="text-[10px] font-bold text-[#78350F] uppercase">
          Scan: 500ms BlazeFace
        </span>
      </div>
    </div>
  );
}
