import { ChatPanel } from './ChatPanel';
import { LiveGraph } from './LiveGraph';
import { formatBitrate } from '../utils/format';
import type { ChatMessage } from './ChatPanel';
import type { StatsHistory } from '../types';

interface StreamSidebarProps {
  chatMessages: ChatMessage[];
  senderName: string;
  statsHistory: StatsHistory;
  showStats: boolean;
  onSend: (text: string) => void;
  allowLinks?: boolean;
}

/**
 * Right-hand sidebar shared by both host and viewer layouts.
 * Contains the live performance graphs (when stats are enabled) and the chat panel.
 */
export function StreamSidebar({ chatMessages, senderName, statsHistory, showStats, onSend, allowLinks }: StreamSidebarProps) {
  const hasGraphData = statsHistory.bitrate.length > 1;

  return (
    <div className="sidebar-panel">
      {/* Performance Graphs — only rendered when stats mode is on */}
      {showStats && hasGraphData && (
        <div className="glass-panel dashboard-card graph-card">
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
      )}

      {/* Chat */}
      <div className="glass-panel dashboard-card chat-card">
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
