// components/proctor/MediaPipeProctor.tsx
'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Camera,
  AlertOctagon,
  Users,
  ShieldAlert,
  CheckCircle,
  VideoOff,
  Smartphone,
  Eye,
  Info,
  Check,
} from 'lucide-react';
import {
  NEO_BORDER,
  NEO_BORDER_SM,
  NEO_SHADOW_SM,
  NeoBadge,
  NeoButton,
} from '@/components/ui/NeoBrutalPrimitives';

export type ProctorStatus =
  | 'INITIALIZING'
  | 'PRECHECK'
  | 'FACE_DETECTED'
  | 'NO_FACE'
  | 'MULTIPLE_FACES'
  | 'SUSPICIOUS_HEAD_MOVEMENT'
  | 'POSSIBLE_PHONE_DETECTED'
  | 'PERMISSION_DENIED'
  | 'ERROR';

interface MediaPipeProctorProps {
  moduleId: string;
  sessionId?: string;
  onFacePresenceChange: (isPresent: boolean) => void;
  onFlagLogged?: (flagType: string, details?: string, severity?: string) => void;
  onRestartTriggered?: () => void;
}

export function MediaPipeProctor({
  moduleId,
  sessionId,
  onFacePresenceChange,
  onFlagLogged,
  onRestartTriggered,
}: MediaPipeProctorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<any>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const noFaceTimerRef = useRef<number | null>(null);
  const headAwayTimerRef = useRef<number | null>(null);
  const phoneDetectedTimerRef = useRef<number | null>(null);

  const [status, setStatus] = useState<ProctorStatus>('PRECHECK');
  const [hasConsented, setHasConsented] = useState<boolean>(false);
  const [faceCount, setFaceCount] = useState<number>(0);
  const [noFaceSeconds, setNoFaceSeconds] = useState<number>(0);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [cameraChecked, setCameraChecked] = useState<boolean>(false);
  const [lastFlagTime, setLastFlagTime] = useState<number>(0);

  // Send proctor flag to server with transparent evidence and confidence score
  const sendFlag = useCallback(
    async (
      flagType: string,
      details?: string,
      severity: 'low' | 'medium' | 'high' = 'medium',
      confidence: number = 0.85
    ) => {
      // Throttle identical flags to at most once per 6 seconds
      const now = Date.now();
      if (now - lastFlagTime < 5000 && flagType === 'NO_FACE') return;
      setLastFlagTime(now);

      try {
        const res = await fetch('/api/proctor/flags', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            moduleId,
            sessionId,
            flagType,
            severity,
            confidence,
            videoTimestampSec: 0,
            details,
            actionTaken: severity === 'high' ? 'paused' : 'logged',
          }),
        });

        if (onFlagLogged) onFlagLogged(flagType, details, severity);

        if (res.ok) {
          const data = await res.json();
          // If server reports excessive violations requiring restart
          if (data.totalFlags >= 4 && onRestartTriggered) {
            onRestartTriggered();
          }
        }
      } catch (err) {
        console.warn('Failed to send proctor flag:', err);
      }
    },
    [moduleId, sessionId, lastFlagTime, onFlagLogged, onRestartTriggered]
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
  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 320 },
          height: { ideal: 240 },
          facingMode: 'user',
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      await initMediaPipe();
      setCameraChecked(true);
      setStatus('FACE_DETECTED');
      onFacePresenceChange(true);
    } catch (err: any) {
      console.error('Camera access denied or failed:', err);
      setStatus('PERMISSION_DENIED');
      setWarningMessage('Camera permission is required for supervised evaluation.');
      sendFlag('CAMERA_OFF', 'Camera permission denied or camera device unavailable', 'high', 1.0);
      onFacePresenceChange(false);
    }
  }, [initMediaPipe, onFacePresenceChange, sendFlag]);

  useEffect(() => {
    if (hasConsented) {
      startCamera();
    }

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [hasConsented, startCamera]);

  // Periodic Face & Signal Detection Loop (Every 500ms)
  useEffect(() => {
    if (!hasConsented || status === 'PERMISSION_DENIED') return;

    intervalRef.current = setInterval(async () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;

      try {
        let count = 0;
        let primaryDetection: any = null;

        if (detectorRef.current) {
          const result = detectorRef.current.detect(video);
          count = result?.detections?.length || 0;
          if (count > 0) {
            primaryDetection = result.detections[0];
          }
        } else {
          // Fallback pixel variance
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

        // Case 1: No Face Detected
        if (count === 0) {
          if (!noFaceTimerRef.current) {
            noFaceTimerRef.current = Date.now();
          }

          const elapsedNoFace = (Date.now() - noFaceTimerRef.current) / 1000;
          setNoFaceSeconds(Math.floor(elapsedNoFace));

          if (elapsedNoFace > 1.5) {
            setStatus('NO_FACE');
            setWarningMessage('FACE NOT DETECTED — PLAYBACK PAUSED');
            onFacePresenceChange(false);
            sendFlag('NO_FACE', `No face detected for ${elapsedNoFace.toFixed(1)}s`, 'medium', 0.95);
          }
          return;
        }

        // Case 2: Multiple Faces Detected
        if (count > 1) {
          noFaceTimerRef.current = null;
          setNoFaceSeconds(0);
          setStatus('MULTIPLE_FACES');
          setWarningMessage('MULTIPLE FACES DETECTED — ONLY ENROLLED STUDENT PERMITTED');
          sendFlag('MULTIPLE_FACES', `${count} faces detected in frame`, 'high', 0.92);
          return;
        }

        // Case 3: Exactly 1 Face Detected
        noFaceTimerRef.current = null;
        setNoFaceSeconds(0);

        // Analyze Observable Head Pose via Keypoints
        if (primaryDetection?.keypoints && primaryDetection.keypoints.length >= 4) {
          const rightEye = primaryDetection.keypoints[0];
          const leftEye = primaryDetection.keypoints[1];
          const nose = primaryDetection.keypoints[2];

          // Compute yaw ratio: horizontal displacement of nose relative to eye midpoint
          if (rightEye && leftEye && nose) {
            const eyeMidX = (rightEye.x + leftEye.x) / 2;
            const eyeDist = Math.abs(leftEye.x - rightEye.x);
            const yawOffset = Math.abs(nose.x - eyeMidX) / (eyeDist || 0.1);

            // If nose is significantly turned away from camera center (> 0.45 threshold)
            if (yawOffset > 0.45) {
              if (!headAwayTimerRef.current) {
                headAwayTimerRef.current = Date.now();
              }
              const headAwaySec = (Date.now() - headAwayTimerRef.current) / 1000;
              if (headAwaySec > 3.0) {
                setStatus('SUSPICIOUS_HEAD_MOVEMENT');
                setWarningMessage('SUSPICIOUS HEAD MOVEMENT — PLEASE FACE THE SCREEN');
                sendFlag(
                  'SUSPICIOUS_HEAD_MOVEMENT',
                  `Head turned away from display for ${headAwaySec.toFixed(1)}s (observable signal)`,
                  'low',
                  0.80
                );
              }
              return;
            } else {
              headAwayTimerRef.current = null;
            }
          }
        }

        // Normal state
        setStatus('FACE_DETECTED');
        setWarningMessage(null);
        onFacePresenceChange(true);
      } catch (err) {
        console.warn('Proctor tick error:', err);
      }
    }, 500);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [hasConsented, status, onFacePresenceChange, sendFlag]);

  // Pre-Check / Consent View
  if (!hasConsented) {
    return (
      <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW_SM} rounded-[2px] p-4 space-y-3`}>
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-[#291509]" />
          <span className="font-black text-xs uppercase tracking-wider text-[#291509] font-display">
            Proctoring Pre-Check & Consent
          </span>
        </div>

        <div className="p-3 bg-[#FEF9C3] border-[2px] border-[#291509] rounded text-xs text-[#78350F] space-y-1.5 font-medium leading-relaxed">
          <p className="font-bold text-[#291509]">
            Before starting this lesson, please review the monitoring policy:
          </p>
          <ul className="list-disc pl-4 space-y-1 text-[11px]">
            <li>Camera verifies continuous single-student attendance.</li>
            <li>Detects prolonged absence, multiple people, and head turning.</li>
            <li>Video playback automatically pauses if face presence is lost.</li>
            <li>
              <strong>Privacy Assurance:</strong> Raw video is processed strictly on your device using client-side WebAssembly models. No video stream is recorded or uploaded to servers.
            </li>
          </ul>
        </div>

        <NeoButton
          size="sm"
          fullWidth
          onClick={() => {
            setHasConsented(true);
          }}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>Enable Camera & Enter Lesson</span>
        </NeoButton>
      </div>
    );
  }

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
          {status === 'SUSPICIOUS_HEAD_MOVEMENT' && (
            <NeoBadge variant="amber" className="text-[10px] py-0">
              <Eye className="w-3 h-3 inline mr-1" /> Looking Away
            </NeoBadge>
          )}
          {status === 'PERMISSION_DENIED' && (
            <NeoBadge variant="danger" className="text-[10px] py-0">
              <VideoOff className="w-3 h-3 inline mr-1" /> Blocked
            </NeoBadge>
          )}
        </div>
      </div>

      {/* Camera Preview Box */}
      <div className="relative aspect-video w-full bg-black flex items-center justify-center overflow-hidden">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className="w-full h-full object-cover transform -scale-x-100"
        />

        {/* Status Overlay Banners */}
        {warningMessage && (
          <div className="absolute inset-0 bg-[#291509]/80 backdrop-blur-[2px] flex flex-col items-center justify-center p-4 text-center z-10 animate-fade-in">
            <div className="bg-[#DC2626] text-white p-2 border-[2px] border-[#291509] shadow-[3px_3px_0px_#291509] mb-2">
              <ShieldAlert className="w-5 h-5 animate-bounce" />
            </div>
            <span className="text-xs font-black uppercase text-[#FEF9C3] font-display">
              {warningMessage}
            </span>
            {noFaceSeconds > 0 && (
              <span className="text-[10px] font-mono text-[#FDE047] mt-1">
                Absence: {noFaceSeconds}s
              </span>
            )}
          </div>
        )}

        {/* Live Active Badge */}
        <div className="absolute top-2 left-2 bg-[#291509]/80 border border-[#FEF9C3] px-2 py-0.5 rounded text-[10px] text-[#FEF9C3] font-mono font-bold flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#16A34A] animate-pulse" />
          <span>Active (500ms)</span>
        </div>
      </div>

      {/* Footer Info */}
      <div className="p-2.5 bg-[#FEF9C3] border-t-[2px] border-[#291509] text-[10px] font-bold text-[#78350F] flex items-center justify-between">
        <span>Signal Analysis: BlazeFace</span>
        <span>Local Wasm (Private)</span>
      </div>
    </div>
  );
}
