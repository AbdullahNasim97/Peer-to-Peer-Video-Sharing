import { useState, useCallback, useEffect } from 'react';

export interface LocalMediaOptions {
  onStopBroadcast?: () => void;
}

export function useLocalMedia({ onStopBroadcast }: LocalMediaOptions = {}) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [micStream, setMicStream] = useState<MediaStream | null>(null);
  const [micEnabled, setMicEnabled] = useState(true);

  // Capture Mic
  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      console.warn('[Media] MediaDevices API not available');
      return;
    }

    navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: false,
        autoGainControl: false,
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
    setLocalStream(prev => {
      prev?.getTracks().forEach(t => t.stop());
      return null;
    });
  }, []);

  const startScreenCapture = useCallback(async (resolution = 720, fps = 30) => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { 
          height: { ideal: resolution }, 
          frameRate: { ideal: fps },
          displaySurface: 'monitor' // Hint for best performance
        },
        audio: { echoCancellation: false, sampleRate: 48000 }
      });
      
      setLocalStream(stream);
      
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.contentHint = 'motion';
        videoTrack.onended = () => {
          stopScreenCapture();
          onStopBroadcast?.();
        };
      }
      
      return stream;
    } catch (e) {
      console.error('[Media] getDisplayMedia error:', e);
      return null;
    }
  }, [onStopBroadcast, stopScreenCapture]);

  return {
    localStream,
    micStream,
    micEnabled,
    setMicEnabled,
    startScreenCapture,
    stopScreenCapture
  };
}
