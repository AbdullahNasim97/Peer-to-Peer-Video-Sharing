/**
 * WebRTC configuration constants and codec sorting logic.
 * Pure functions — no side effects, no React, no DOM.
 */

export const SIGNALING_SERVER = `http://${window.location.hostname}:3001`;

export const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
];

/** Codec priority when the user selects "Auto". */
const AUTO_PRIORITY = ['video/H264', 'video/HEVC', 'video/H265', 'video/AV1'];

/**
 * Returns a sorted copy of the available video codecs.
 * When preferredCodec is 'auto', uses the default priority list.
 * Otherwise, moves the preferred codec to the top.
 */
export function sortCodecs(
  codecs: RTCRtpCodecCapability[],
  preferredCodec: string,
): RTCRtpCodecCapability[] {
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

/** Max video bitrate (bits/s) applied to every outbound sender. */
export const MAX_VIDEO_BITRATE = 12_000_000; // 12 Mbps
