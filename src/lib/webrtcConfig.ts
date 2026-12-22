/**
 * webrtcConfig.ts — WebRTC connection settings, codec order and bitrate targets.
 */

export const SIGNALING_SERVER =
  typeof window !== 'undefined' && window.location.protocol === 'file:'
    ? 'https://127.0.0.1:3001'
    : typeof window !== 'undefined'
      ? window.location.origin
      : 'https://127.0.0.1:3001';

/**
 * STUN servers. On a plain LAN, peers connect with host candidates in a few
 * milliseconds and these are never needed; they help only when devices sit on
 * different subnets. Offline networks simply get no answer from them, which
 * does not delay host candidates (ICE gathers both in parallel).
 */
const STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
];

export function getRtcConfiguration(): RTCConfiguration {
  return {
    iceServers: STUN_SERVERS,
    bundlePolicy: 'max-bundle',
    rtcpMuxPolicy: 'require',
  };
}

/**
 * Codec priority when the user selects "Auto".
 * Prioritizes H.264 first because mobile hardware silicon accelerators (e.g. react-native-webrtc on Android)
 * accelerate H.264 natively, avoiding software libvpx CPU thermal throttling and tearing artifacts.
 */
const AUTO_PRIORITY = ['video/H264', 'video/VP8', 'video/AV1', 'video/VP9', 'video/HEVC', 'video/H265'];

/**
 * Returns a sorted copy of the available video codecs.
 * When preferredCodec is 'auto', uses the default priority list.
 * Otherwise, moves the preferred codec to the top.
 */
export function sortCodecs(codecs: RTCRtpCodec[], preferredCodec: string): RTCRtpCodec[] {
  if (preferredCodec !== 'auto') {
    return [...codecs].sort((a, b) => {
      const pref = preferredCodec.toLowerCase();
      const aMatch = a.mimeType.toLowerCase().includes(pref);
      const bMatch = b.mimeType.toLowerCase().includes(pref);
      if (aMatch && !bMatch) return -1;
      if (!aMatch && bMatch) return 1;
      return 0;
    });
  }

  return [...codecs].sort((a, b) => {
    const ia = AUTO_PRIORITY.indexOf(a.mimeType);
    const ib = AUTO_PRIORITY.indexOf(b.mimeType);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return 0;
  });
}

/**
 * Target video bitrate for a capture setting, in bits per second.
 *
 * Applied per viewer with RTCRtpSender.setParameters as a ceiling only: the
 * browser's congestion control can still go lower when Wi-Fi is busy, which
 * is what keeps the stream smooth instead of dropping packets.
 */
export function bitrateFor(resolution: number, fps: number): number {
  const base = resolution >= 1080 ? 8_000_000 : resolution >= 720 ? 5_000_000 : 2_500_000;
  const fpsFactor = fps >= 60 ? 1.5 : fps <= 15 ? 0.6 : 1;
  return Math.round(base * fpsFactor);
}

export const DEFAULT_VIDEO_BITRATE = bitrateFor(720, 30);

/**
 * Upload the host may spend on video in total. Every viewer gets their own
 * copy of the stream, so without a shared limit a few viewers can fill the
 * host's Wi-Fi and make the picture worse for everybody.
 */
export const UPLOAD_BUDGET = 40_000_000;
const MIN_VIEWER_BITRATE = 1_000_000;

/** The ceiling for one viewer: the target, or a fair share of the upload budget. */
export function viewerBitrate(target: number, viewers: number): number {
  const share = Math.floor(UPLOAD_BUDGET / Math.max(1, viewers));
  return Math.min(target, Math.max(MIN_VIEWER_BITRATE, share));
}

/**
 * What is being shared. Decides what the encoder gives up first when the
 * network is busy: sharpness (video) or smoothness (text).
 */
export type ContentMode = 'video' | 'text';
export const CONTENT_SETTINGS = {
  video: { contentHint: 'motion', degradationPreference: 'maintain-framerate' },
  text: { contentHint: 'detail', degradationPreference: 'maintain-resolution' },
} as const;

/**
 * How long the viewer's browser buffers before playing, in milliseconds.
 * `null` leaves the choice to the browser. (Not supported in Safari.)
 */
export type LatencyMode = 'low' | 'auto' | 'smooth';
export const LATENCY_TARGET_MS: Record<LatencyMode, number | null> = { low: 0, auto: null, smooth: 200 };
