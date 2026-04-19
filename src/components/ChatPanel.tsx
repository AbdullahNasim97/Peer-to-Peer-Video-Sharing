import { useState, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';

export interface ChatMessage {
  from: string;
  text: string;
  timestamp: number;
  isSelf?: boolean;
}

interface ChatPanelProps {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  senderName: string;
}

export function ChatPanel({ messages, onSend, senderName }: ChatPanelProps) {
  const [input, setInput] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new message
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="chat-panel">
      <div className="chat-header">
        <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', fontWeight: 600 }}>
          💬 Chat
        </span>
      </div>

      <div className="chat-messages" ref={listRef}>
        {messages.length === 0 && (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textAlign: 'center', marginTop: '2rem', fontStyle: 'italic' }}>
            No messages yet. Say hi!
          </p>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`chat-bubble ${msg.isSelf ? 'self' : 'other'}`}>
            <div className="chat-bubble-header">
              <span className="chat-sender">{msg.isSelf ? 'You' : msg.from}</span>
              <span className="chat-time">{formatTime(msg.timestamp)}</span>
            </div>
            <p className="chat-text">{msg.text}</p>
          </div>
        ))}
      </div>

      <div className="chat-input-bar">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message…"
          className="chat-input"
        />
        <button className="btn btn-primary chat-send-btn" onClick={handleSend} disabled={!input.trim()}>
          <Send size={14} />
        </button>
      </div>
    </div>
  );
}
