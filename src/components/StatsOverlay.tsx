import { formatBitrate } from '../utils/format';
import type { StreamStats } from '../types';
import { useStreamStats } from '../lib/statsStore';

interface StatsOverlayProps {
  stats?: StreamStats | null;
  isHost: boolean;
}

/**
 * HUD overlay showing real-time stream metrics and hardware acceleration status.
 * Consumes telemetry directly from statsStore to isolate re-renders from the parent video player.
 */
export function StatsOverlay({ stats: propStats, isHost }: StatsOverlayProps) {
  const { stats: storeStats } = useStreamStats();
  const stats = propStats !== undefined ? propStats : storeStats;

  if (!stats) return null;

  const hwClass = stats.hwTag === 'NVENC' ? 'nvenc' : stats.hwTag === 'SW' ? 'sw' : 'hw';

  return (
    <div className="stats-overlay">
      <h4>Telemetry HUD</h4>
      <div className="stats-row"><span>Res:</span>     <span>{stats.res}</span></div>
      <div className="stats-row"><span>FPS:</span>     <span>{stats.fps}</span></div>
      <div className="stats-row"><span>Bitrate:</span> <span>{formatBitrate(stats.bitrate)}</span></div>

      {!isHost && (
        <>
          <div className="stats-row"><span>Loss:</span>   <span>{stats.packetLoss} pkts</span></div>
          <div className="stats-row"><span>Jitter:</span> <span>{stats.jitter} ms</span></div>
        </>
      )}

      <div className="stats-row">
        <span>Codec:</span>
        <span>
          {stats.codec}
          {stats.hwTag && <span className={`hw-tag ${hwClass}`}>{stats.hwTag}</span>}
        </span>
      </div>

      {stats.encoder && (
        <div className="stats-row"><span>Enc:</span> <span style={{ fontSize: '10px' }}>{stats.encoder}</span></div>
      )}
      {stats.decoder && (
        <div className="stats-row"><span>Dec:</span> <span style={{ fontSize: '10px' }}>{stats.decoder}</span></div>
      )}
    </div>
  );
}
