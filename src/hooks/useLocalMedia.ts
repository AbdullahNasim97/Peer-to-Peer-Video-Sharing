import { useState, useCallback, useEffect, useRef } from 'react';

export interface LocalMediaOptions {
  onStopBroadcast?: () => void;
}

export function useLocalMedia({ onStopBroadcast }: LocalMediaOptions = {}) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [micStream, setMicStream] = useState<MediaStream | null>(null);
  const [micEnabled, setMicEnabled] = useState(true);

  // Concurrency and active track guards
  const isCapturingRef = useRef(false);
  const activeVideoTrackRef = useRef<MediaStreamTrack | null>(null);

  // Capture Mic
  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      console.warn('[Media] MediaDevices API not available');
      return;
    }

    navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        sampleRate: 48000
      }
    }).then(stream => {
      setMicStream(stream);
      stream.getAudioTracks().forEach(t => t.enabled = micEnabled);
      console.log('[Media] Mic captured');
    }).catch(err => {
      console.warn('[Media] Mic capture failed', err);
    });

    return () => {
      setMicStream(prev => {
        prev?.getTracks().forEach(t => t.stop());
        return null;
      });
    };
  }, []);

  // Sync mic track state
  useEffect(() => {
    if (micStream) {
      micStream.getAudioTracks().forEach(t => t.enabled = micEnabled);
    }
  }, [micEnabled, micStream]);

  const stopScreenCapture = useCallback(() => {
    activeVideoTrackRef.current = null;
    setLocalStream(prev => {
      prev?.getTracks().forEach(t => t.stop());
      return null;
    });
  }, []);

  const startScreenCapture = useCallback(async (resolution = 720, fps = 30) => {
    if (isCapturingRef.current) {
      console.warn('[Media] Screen capture already initiating, skipping duplicate invocation');
      return null;
    }
    isCapturingRef.current = true;

    try {
      // Check if we are in Electron and have the native picker bridge
      const electron = (window as any).electron;
      if (electron?.getSources) {
        const sources = await electron.getSources();
        return { sources };
      }

      let stream: MediaStream | null = null;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: { 
            height: { ideal: resolution }, 
            frameRate: { ideal: fps }
          },
          audio: true
        });
      } catch (err: any) {
        if (err.name === 'NotAllowedError' || err.name === 'AbortError') {
          console.log('[Media] User dismissed or cancelled screen share dialog');
          return null;
        }
        console.error('[Media] getDisplayMedia error:', err);
        return null;
      }

      if (!stream) return null;

      setLocalStream(stream);

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.contentHint = 'motion';
        activeVideoTrackRef.current = videoTrack;
        videoTrack.onended = () => {
          // Strictly verify this is still the active track to prevent stale cleanup
          if (activeVideoTrackRef.current === videoTrack) {
            activeVideoTrackRef.current = null;
            stopScreenCapture();
            onStopBroadcast?.();
          }
        };
      }

      return stream;
    } catch (e) {
      console.error('[Media] startScreenCapture error:', e);
      return null;
    } finally {
      isCapturingRef.current = false;
    }
  }, [onStopBroadcast, stopScreenCapture]);

  return {
    localStream,
    micStream,
    micEnabled,
    setMicEnabled,
    setLocalStream,
    startScreenCapture,
    stopScreenCapture
  };
}
