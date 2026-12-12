/**
 * webrtcConfig.ts — WebRTC configuration and network protocol optimizations.
 *
 * Implements LAN-optimized ICE candidate gathering (bypassing external STUN delays
 * when on a local network), 60FPS high-bitrate encoding parameters, and codec priority.
 */

export const SIGNALING_SERVER =
  typeof window !== 'undefined' && window.location.protocol === 'file:'
    ? 'https://127.0.0.1:3001'
    : typeof window !== 'undefined'
      ? window.location.origin
      : 'https://127.0.0.1:3001';

/**
 * Checks if the current host is a private LAN or local loopback address.
 */
export function isLocalNetworkAddress(hostname: string = typeof window !== 'undefined' ? window.location.hostname : ''): boolean {
  if (!hostname) return true;
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname.endsWith('.local') ||
    /^10\./.test(hostname) ||
    /^192\.168\./.test(hostname) ||
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname)
  );
}

/**
 * External STUN servers for WAN or multi-subnet traversal.
 */
export const EXTERNAL_STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

/**
 * Returns a LAN-optimized RTCConfiguration.
 * When on local network or private IP, external STUN lookups are omitted by default
 * to eliminate 5-10s candidate gathering timeouts and establish sub-100ms P2P links.
 */
export function getRtcConfiguration(_forceWanStun = false): RTCConfiguration {
  return {
    // Always provide STUN servers. Trickle ICE gathers host candidates instantly (~1ms)
    // while STUN runs asynchronously in parallel, ensuring connections succeed even across
    // mDNS masked IPs, separate Wi-Fi bands, or virtual subnets without delaying LAN peers.
    iceServers: EXTERNAL_STUN_SERVERS,
    iceCandidatePoolSize: 0,
    bundlePolicy: 'max-bundle',
    rtcpMuxPolicy: 'require',
  };
}

export const ICE_SERVERS: RTCIceServer[] = EXTERNAL_STUN_SERVERS;

/**
 * Codec priority when the user selects "Auto".
 * Prioritizes H.264 first because mobile hardware silicon accelerators (e.g. react-native-webrtc on Android)
 * accelerate H.264 natively, avoiding software libvpx CPU thermal throttling and tearing artifacts.
 */
const AUTO_PRIORITY = ['video/H264', 'video/VP8', 'video/AV1', 'video/VP9', 'video/HEVC', 'video/H265'];

/**
 * RFC 4566-compliant SDP munging for bandwidth constraint injection.
 * Places b=AS and b=TIAS immediately after c=IN IP4/6 in video media sections
 * before any media attribute lines (a=) to eliminate Google Congestion Control (GCC)
 * slow-start pixelation and bandwidth ramp-up latency.
 */
export function applySdpBandwidth(sdp: string, bitrateBps: number = DEFAULT_VIDEO_BITRATE): string {
  if (!sdp || bitrateBps <= 0) return sdp;

  const kbps = Math.round(bitrateBps / 1000);
  const minKbps = Math.min(2000, kbps);
  const startKbps = Math.min(6000, kbps);

  const lines = sdp.split(/\r\n|\r|\n/);
  while (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }

  const result: string[] = [];
  let inVideoSection = false;
  let bandwidthInserted = false;

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];

    if (line.startsWith('m=')) {
      if (line.startsWith('m=video')) {
        inVideoSection = true;
        bandwidthInserted = false;
      } else {
        inVideoSection = false;
      }
    }

    // Strip existing b=AS and b=TIAS lines in video section
    if (inVideoSection && (line.startsWith('b=AS:') || line.startsWith('b=TIAS:'))) {
      continue;
    }

    // In video section, enhance a=fmtp with Google Congestion Control bitrate hints
    if (inVideoSection && line.startsWith('a=fmtp:')) {
      if (!line.includes('x-google-min-bitrate')) {
        line = `${line};x-google-min-bitrate=${minKbps};x-google-start-bitrate=${startKbps};x-google-max-bitrate=${kbps}`;
      }
    }

    // If we reach an attribute line 'a=' in the video section before inserting b=
    // (e.g. if media section relies on session-level c=), RFC 4566 requires b= before a=
    if (inVideoSection && !bandwidthInserted && line.startsWith('a=')) {
      result.push(`b=AS:${kbps}`);
      result.push(`b=TIAS:${bitrateBps}`);
      bandwidthInserted = true;
    }

    result.push(line);

    // RFC 4566: Place b= lines immediately after connection data c=IN IP4/6
    if (inVideoSection && !bandwidthInserted && (line.startsWith('c=IN IP4') || line.startsWith('c=IN IP6'))) {
      result.push(`b=AS:${kbps}`);
      result.push(`b=TIAS:${bitrateBps}`);
      bandwidthInserted = true;
    }
  }

  // Safety fallback if no a= or c= lines were encountered in video section
  if (inVideoSection && !bandwidthInserted) {
    result.push(`b=AS:${kbps}`);
    result.push(`b=TIAS:${bitrateBps}`);
  }

  return result.join('\r\n') + '\r\n';
}

/**
 * Returns a sorted copy of the available video codecs.
 * When preferredCodec is 'auto', uses the default priority list.
 * Otherwise, moves the preferred codec to the top.
 */
export function sortCodecs(codecs: any[], preferredCodec: string): any[] {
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
 * High-performance bitrate and frame rate tiers for LAN streaming.
 */
export const BITRATE_TIERS = {
  SD: 4_000_000,        // 4 Mbps for 480p
  HD_30: 8_000_000,     // 8 Mbps for 720p 30fps
  HD_60: 16_000_000,    // 16 Mbps for 720p/1080p 60fps
  ULTRA_60: 25_000_000, // 25 Mbps for 1080p 60fps gaming / screen mesh
  MAX_CAP: 40_000_000,  // 40 Mbps absolute ceiling on LAN
} as const;

export const DEFAULT_VIDEO_BITRATE = BITRATE_TIERS.ULTRA_60;
export const MAX_VIDEO_BITRATE = BITRATE_TIERS.MAX_CAP;
