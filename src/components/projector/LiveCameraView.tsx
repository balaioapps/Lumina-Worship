import { useEffect, useRef, useState } from 'react';
import { startCameraViewer } from '../../lib/liveCameraRtc';

interface LiveCameraViewProps {
  sessionId?: number | string;
  source?: 'remote' | 'remote-1' | 'remote-2' | 'local';
  fit?: 'cover' | 'contain';
  mirror?: boolean;
  localCameraStream?: MediaStream | null;
  alt?: string;
  className?: string;
}

/**
 * High-FPS Live Camera renderer used across Projector, Operator Preview, and Camera Modal.
 * Priority:
 *  1) Direct local MediaStream (native 60 FPS, 0ms latency) when source === 'local' in same window
 *  2) Direct LAN WebRTC video stream (30-60 FPS hardware-decoded, <50ms latency)
 *  3) Optimized low-latency MJPEG fallback (shown instantaneously while WebRTC negotiates or if blocked)
 */
export function LiveCameraView({
  sessionId = 0,
  source = 'remote',
  fit = 'cover',
  mirror = false,
  localCameraStream = null,
  alt = 'Câmera ao Vivo',
  className = '',
}: LiveCameraViewProps) {
  const [rtcStream, setRtcStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const directLocalStream = source === 'local' && localCameraStream ? localCameraStream : null;
  const activeStream = directLocalStream ?? rtcStream;

  // Connect WebRTC viewer whenever we don't have a direct same-window local MediaStream
  useEffect(() => {
    if (directLocalStream) {
      setRtcStream(null);
      return;
    }
    const handle = startCameraViewer({
      slot: source,
      onStream: (stream) => setRtcStream(stream),
    });
    return () => {
      handle.stop();
      setRtcStream(null);
    };
  }, [directLocalStream, sessionId, source]);

  // Attach MediaStream to <video> whenever available and release on unmount
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (activeStream) {
      el.srcObject = activeStream;
      void el.play().catch(() => {
        // Muted playsInline playback auto-starts cleanly
      });
    } else {
      el.srcObject = null;
    }
    return () => {
      el.srcObject = null;
    };
  }, [activeStream]);

  const mediaClass = `h-full w-full ${fit === 'contain' ? 'object-contain' : 'object-cover'} ${
    mirror ? '-scale-x-100' : ''
  } ${className}`;

  if (activeStream) {
    return (
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        aria-label={alt}
        className={mediaClass}
      />
    );
  }

  return (
    <img
      key={`live-cam-mjpeg-${source}-${sessionId}`}
      src={`/api/camera/stream?slot=${encodeURIComponent(source)}&s=${encodeURIComponent(String(sessionId))}`}
      alt={alt}
      className={mediaClass}
    />
  );
}
