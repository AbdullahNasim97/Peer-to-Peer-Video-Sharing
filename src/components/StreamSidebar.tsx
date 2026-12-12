import { ChatPanel } from './ChatPanel';
import { LiveGraph } from './LiveGraph';
import { formatBitrate } from '../utils/format';
import type { ChatMessage } from './ChatPanel';
import type { StatsHistory } from '../types';
import { useStreamStats } from '../lib/statsStore';

interface StreamSidebarProps {
  chatMessages: ChatMessage[];
  senderName: string;
  statsHistory?: StatsHistory;
  showStats: boolean;
  onSend: (text: string) => void;
  allowLinks?: boolean;
}

function PerformanceGraphCard({ propHistory }: { propHistory?: StatsHistory }) {
  const { history: storeHistory } = useStreamStats();
  const statsHistory = propHistory !== undefined ? propHistory : storeHistory;
  const hasGraphData = statsHistory.bitrate.length > 1;

  if (!hasGraphData) return null;

  return (
    <div className="dashboard-card graph-card">
      <LiveGraph
        data={statsHistory.bitrate}
        label="BITRATE"
        color="#818cf8"
        height={55}
        formatValue={formatBitrate}
      />
      <LiveGraph
        data={statsHistory.fps}
        label="FRAMERATE"
        unit=" fps"
        color="#10b981"
        height={55}
      />
    </div>
  );
}

/**
 * Right-hand sidebar shared by both host and viewer layouts.
 * Decoupled from 1Hz telemetry updates so chat components never re-render on stats ticks.
 */
export function StreamSidebar({
  chatMessages,
  senderName,
  statsHistory,
  showStats,
  onSend,
  allowLinks,
}: StreamSidebarProps) {
  return (
    <div className="sidebar-panel">
      {/* Performance Graphs — isolated in child component so Chat never re-renders on ticks */}
      {showStats && <PerformanceGraphCard propHistory={statsHistory} />}

      {/* Chat */}
      <div className="dashboard-card chat-card">
        <ChatPanel
          messages={chatMessages}
          onSend={onSend}
          senderName={senderName}
          allowLinks={allowLinks}
        />
      </div>
    </div>
  );
}
