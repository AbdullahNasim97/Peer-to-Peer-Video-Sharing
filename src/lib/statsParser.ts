import type { StreamStats } from '../types';

interface PrevEntry {
  timestamp: number;
  bytesSent?: number;
  bytesReceived?: number;
}

interface StatsEntry {
  id: string;
  type: string;
  kind?: string;
  timestamp: number;
  bytesSent?: number;
  bytesReceived?: number;
  framesPerSecond?: number;
  frameWidth?: number;
  frameHeight?: number;
  packetsLost?: number;
  jitter?: number;
  codecId?: string;
  encoderImplementation?: string;
  decoderImplementation?: string;
  mimeType?: string;
}

/**
 * Parses a raw RTCStatsReport into a clean StreamStats object.
 *
 * @param report  The RTCStatsReport from pc.getStats()
 * @param peerId  Peer ID used to look up / store previous bitrate samples
 * @param isHost  True if this is the sending side (outbound-rtp), false for viewer (inbound-rtp)
 * @param prevRef Ref holding the previous sample per peer, needed for bitrate delta calculation
 */
export function parseStats(
  report: RTCStatsReport,
  peerId: string,
  isHost: boolean,
  prevRef: { current: Record<string, PrevEntry> },
): StreamStats {
  const result: StreamStats = {
    timestamp: Date.now(),
    bitrate: 0,
    fps: 0,
    res: '0x0',
    packetLoss: 0,
    jitter: 0,
    codec: 'N/A',
    encoder: '',
    decoder: '',
    hwTag: '',
  };

  const codecMap: Record<string, string> = {};
  let activeCodecId = '';

  report.forEach((entry: StatsEntry) => {
    // ── Outbound (host sends) ──────────────────────────────────────────────
    if (isHost && entry.type === 'outbound-rtp' && entry.kind === 'video') {
      const prev = prevRef.current[peerId];
      if (prev) {
        const dt = (entry.timestamp - prev.timestamp) / 1000;
        if (dt > 0) {
          const bytesSent = entry.bytesSent ?? 0;
          const prevBytesSent = prev.bytesSent ?? 0;
          const deltaBytes = Math.max(0, bytesSent - prevBytesSent);
          result.bitrate = Math.round((deltaBytes * 8) / dt);
        }
      }
      result.fps = Math.round(entry.framesPerSecond ?? 0);
      result.res = `${entry.frameWidth ?? 0}x${entry.frameHeight ?? 0}`;
      prevRef.current[peerId] = entry;
      if (entry.codecId) activeCodecId = entry.codecId;
      if (entry.encoderImplementation) result.encoder = entry.encoderImplementation;
    }

    // ── Inbound (viewer receives) ──────────────────────────────────────────
    if (!isHost && entry.type === 'inbound-rtp' && entry.kind === 'video') {
      const prev = prevRef.current[peerId];
      if (prev) {
        const dt = (entry.timestamp - prev.timestamp) / 1000;
        if (dt > 0) {
          const bytesReceived = entry.bytesReceived ?? 0;
          const prevBytesReceived = prev.bytesReceived ?? 0;
          const deltaBytes = Math.max(0, bytesReceived - prevBytesReceived);
          result.bitrate = Math.round((deltaBytes * 8) / dt);
        }
      }
      result.fps = Math.round(entry.framesPerSecond ?? 0);
      result.res = `${entry.frameWidth ?? 0}x${entry.frameHeight ?? 0}`;
      result.packetLoss = entry.packetsLost ?? 0;
      result.jitter = Math.round((entry.jitter ?? 0) * 1000);
      prevRef.current[peerId] = entry;
      if (entry.codecId) activeCodecId = entry.codecId;
      if (entry.decoderImplementation) result.decoder = entry.decoderImplementation;
    }

    // ── Codec map ──────────────────────────────────────────────────────────
    if (entry.type === 'codec') {
      codecMap[entry.id] = (entry.mimeType as string).replace('video/', '');
    }
  });

  // Resolve active codec name
  if (activeCodecId && codecMap[activeCodecId]) {
    result.codec = codecMap[activeCodecId];
  }

  // Detect hardware acceleration tag
  result.hwTag = detectHwTag(result.encoder, result.decoder);

  return result;
}

/**
 * Classifies the encoder/decoder implementation string into a display tag.
 */
function detectHwTag(encoder: string, decoder: string): StreamStats['hwTag'] {
  const enc = encoder.toLowerCase();
  const dec = decoder.toLowerCase();

  if (enc.includes('nvenc') || enc.includes('nvidia')) return 'NVENC';
  if (enc.includes('externalencoder') || enc.includes('hardware') || enc.includes('mediacodec')) return 'HW';
  if (dec.includes('externaldecoder') || dec.includes('hardware') || dec.includes('mediacodec')) return 'HW';
  if (enc.includes('openh264') || enc.includes('libvpx') || dec.includes('libvpx') || dec.includes('ffmpeg')) return 'SW';
  return '';
}
