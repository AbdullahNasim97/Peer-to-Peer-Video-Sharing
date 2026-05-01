/**
 * WebRTC configuration constants and codec sorting logic.
 * Pure functions — no side effects, no React, no DOM.
 */

/**
 * Signaling server URL.
 * We now use a Vite Proxy to route requests through port 5173.
 * This allows us to bypass SSL certificate warnings for the signaling server.
 */
export const SIGNALING_SERVER = window.location.origin;

export const ICE_SERVERS: RTCIceServer[] = [
  // Multiple Google STUN servers for resilience
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];

/** Codec priority when the user selects "Auto". */
const AUTO_PRIORITY = ['video/H264', 'video/HEVC', 'video/H265', 'video/AV1'];

/**
 * Returns a sorted copy of the available video codecs.
 * When preferredCodec is 'auto', uses the default priority list.
 * Otherwise, moves the preferred codec to the top.
 */
export function sortCodecs(
  codecs: any[],
  preferredCodec: string,
): any[] {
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
 * Max video bitrate (bits/s).
 * 8 Mbps is the sweet spot for 1080p on LAN — it saturates a ~100Mbps WiFi
 * link between a few devices without causing packet loss that causes lag.
 * The user can push higher via quality controls; this is just the default cap.
 */
export const MAX_VIDEO_BITRATE = 8_000_000; // 8 Mbps
