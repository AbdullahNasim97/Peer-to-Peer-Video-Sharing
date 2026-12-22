import { useState, useCallback, useEffect, useRef } from 'react';

export interface LocalMediaOptions {
  onStopBroadcast?: () => void;
}

export interface CaptureSources {
  sources: { id: string; name: string; thumbnail: string }[];
}

interface ElectronBridge {
  getSources?: () => Promise<CaptureSources['sources']>;
  selectSource?: (id: string) => void;
}
export const getElectron = () => (window as unknown as { electron?: ElectronBridge }).electron;

const MIC_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  sampleRate: 48000,
};

/**
 * Options for getDisplayMedia. Browsers ignore the ones they do not know.
 * Voice processing is off because it ruins music and film sound, and our own
 * page's sound (other people's voices) is left out so nobody hears an echo.
 */
export function captureOptions(resolution: number, fps: number, withAudio = true): DisplayMediaStreamOptions {
  return {
    video: { height: { ideal: resolution }, frameRate: { ideal: fps, max: fps } },
    audio: withAudio && {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      restrictOwnAudio: true,
    } as MediaTrackConstraints,
    systemAudio: 'include',
    windowAudio: 'window',
    surfaceSwitching: 'include',
    selfBrowserSurface: 'exclude',
  } as DisplayMediaStreamOptions;
}

/**
 * Local capture: the microphone and the shared screen.
 *
 * The microphone is opened only when the user turns it on inside a room
 * (never on page load), starts muted, and is released by releaseMic().
 */
export function useLocalMedia({ onStopBroadcast }: LocalMediaOptions = {}) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [micStream, setMicStream] = useState<MediaStream | null>(null);
  const [micEnabled, setMicEnabledState] = useState(false);

  const micStreamRef = useRef<MediaStream | null>(null);
  const micRequestRef = useRef<Promise<MediaStream | null> | null>(null);
  const isCapturingRef = useRef(false);
  const activeVideoTrackRef = useRef<MediaStreamTrack | null>(null);

  const acquireMic = useCallback(async (): Promise<MediaStream | null> => {
    if (micStreamRef.current) return micStreamRef.current;
    if (micRequestRef.current) return micRequestRef.current;
    if (!navigator.mediaDevices?.getUserMedia) return null;
    micRequestRef.current = navigator.mediaDevices
      .getUserMedia({ audio: MIC_CONSTRAINTS })
      .then((stream) => {
        micStreamRef.current = stream;
        setMicStream(stream);
        return stream;
      })
      .catch((err) => {
        console.warn('[Media] Mic capture failed', err);
        return null;
      })
      .finally(() => {
        micRequestRef.current = null;
      });
    return micRequestRef.current;
  }, []);

  /**
   * Turns the mic on or off. Turning it on opens the device the first time.
   * Resolves to the resulting state (false when no mic could be opened).
   */
  const setMicEnabled = useCallback(async (enabled: boolean): Promise<boolean> => {
    if (!enabled) {
      micStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = false));
      setMicEnabledState(false);
      return false;
    }
    const stream = await acquireMic();
    if (!stream) {
      setMicEnabledState(false);
      return false;
    }
    stream.getAudioTracks().forEach((t) => (t.enabled = true));
    setMicEnabledState(true);
    return true;
  }, [acquireMic]);

  /** Stops the mic device entirely (on leaving a room). */
  const releaseMic = useCallback(() => {
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    setMicStream(null);
    setMicEnabledState(false);
  }, []);

  useEffect(() => () => micStreamRef.current?.getTracks().forEach((t) => t.stop()), []);

  const stopScreenCapture = useCallback(() => {
    activeVideoTrackRef.current = null;
    setLocalStream((prev) => {
      prev?.getTracks().forEach((t) => t.stop());
      return null;
    });
  }, []);

  /** Wires up a captured screen stream, including the browser's own "Stop sharing" button. */
  const adoptScreenStream = useCallback((stream: MediaStream) => {
    setLocalStream(stream);
    const videoTrack = stream.getVideoTracks()[0];
    if (videoTrack) {
      activeVideoTrackRef.current = videoTrack;
      videoTrack.onended = () => {
        if (activeVideoTrackRef.current !== videoTrack) return;
        activeVideoTrackRef.current = null;
        stopScreenCapture();
        onStopBroadcast?.();
      };
    }
  }, [onStopBroadcast, stopScreenCapture]);

  const startScreenCapture = useCallback(async (
    resolution = 720,
    fps = 30,
  ): Promise<MediaStream | CaptureSources | null> => {
    if (isCapturingRef.current) return null;
    isCapturingRef.current = true;

    try {
      // Electron: show our own source picker first.
      const electron = getElectron();
      if (electron?.getSources) {
        return { sources: await electron.getSources() };
      }
      if (!navigator.mediaDevices?.getDisplayMedia) {
        console.warn('[Media] Screen sharing is not supported in this browser');
        return null;
      }

      const stream = await navigator.mediaDevices.getDisplayMedia(captureOptions(resolution, fps));
      adoptScreenStream(stream);
      return stream;
    } catch (err) {
      const name = (err as DOMException)?.name;
      if (name !== 'NotAllowedError' && name !== 'AbortError') {
        console.error('[Media] getDisplayMedia error:', err);
      }
      return null;
    } finally {
      isCapturingRef.current = false;
    }
  }, [adoptScreenStream]);

  /** Applies a new resolution/FPS to the stream being shared, without restarting it. */
  const applyCaptureQuality = useCallback(async (resolution: number, fps: number) => {
    const track = activeVideoTrackRef.current;
    if (!track) return;
    try {
      await track.applyConstraints({ height: { ideal: resolution }, frameRate: { ideal: fps, max: fps } });
    } catch (err) {
      console.warn('[Media] Could not change capture quality', err);
    }
  }, []);

  return {
    localStream,
    micStream,
    micEnabled,
    setMicEnabled,
    releaseMic,
    adoptScreenStream,
    startScreenCapture,
    stopScreenCapture,
    applyCaptureQuality,
  };
}
