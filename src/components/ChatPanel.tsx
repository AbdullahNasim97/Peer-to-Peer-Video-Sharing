import { useState, useRef, useEffect } from 'react';
import { Send, ExternalLink } from 'lucide-react';

export interface ChatMessage {
  from: string;
  text: string;
  timestamp: number;
  fromId?: string;
  isSelf?: boolean;
}

interface ChatPanelProps {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  senderName: string;
  allowLinks?: boolean;
  /** Label for the panel header; pass null to hide the header (e.g. inside a titled drawer). */
  heading?: string | null;
}

function LinkPreview({ url }: { url: string }) {
  try {
    const domain = new URL(url).hostname;
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="link-preview-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '24px', height: '24px', background: 'rgba(255,255,255,0.08)', borderRadius: '6px', flexShrink: 0 }}>
          <ExternalLink size={13} color="var(--accent-color)" />
        </div>
        <div className="link-preview-info">
          <span className="link-preview-domain">{domain}</span>
          <span className="link-preview-url">{url}</span>
        </div>
      </a>
    );
  } catch (e) {
    return <a href={url} target="_blank" rel="noopener noreferrer">{url}</a>;
  }
}

export function ChatPanel({ messages, onSend, allowLinks = true, heading = 'Room Chat' }: ChatPanelProps) {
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

  const decodeEntities = (str: string) => {
    return str
      .replace(/&amp;/g, '&')
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
  };

  const renderTextWithLinks = (rawText: string) => {
    const text = decodeEntities(rawText);
    const urlPattern = /(https?:\/\/[^\s]+)/gi;
    
    if (!allowLinks) {
      return <p className="chat-text">{text}</p>;
    }

    const parts = text.split(urlPattern);
    const urlsFound: string[] = text.match(urlPattern) || [];

    return (
      <>
        <p className="chat-text">
          {parts.map((part, i) => 
            /^https?:\/\//i.test(part) ? <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part}</a> : part
          )}
        </p>
        {urlsFound.length > 0 && (
          <div className="link-previews">
            {Array.from(new Set(urlsFound)).map((url, i) => <LinkPreview key={i} url={url} />)}
          </div>
        )}
      </>
    );
  };

  return (
    <div className="chat-panel">
      {heading && (
        <div className="chat-header">
          <span style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-secondary)', fontWeight: 600 }}>
            {heading}
          </span>
        </div>
      )}

      <div className="chat-messages" ref={listRef}>
        {messages.length === 0 && (
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', textAlign: 'center', marginTop: '2rem' }}>
            No messages yet. Say hi!
          </p>
        )}
        {messages.map((msg, i) => (
          <div key={`${msg.timestamp}-${msg.fromId || msg.from}-${i}`} className={`chat-bubble ${msg.isSelf ? 'self' : 'other'}`}>
            <div className="chat-bubble-header">
              <span className="chat-sender">{msg.isSelf ? 'You' : msg.from}</span>
              <span className="chat-time">{formatTime(msg.timestamp)}</span>
            </div>
            {renderTextWithLinks(msg.text)}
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
          aria-label="Message"
        />
        <button className="btn btn-primary chat-send-btn" onClick={handleSend} disabled={!input.trim()} aria-label="Send message">
          <Send size={14} />
        </button>
      </div>
    </div>
  );
}
