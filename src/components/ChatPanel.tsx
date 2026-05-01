import { useState, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';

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
}

function LinkPreview({ url }: { url: string }) {
  try {
    const domain = new URL(url).hostname;
    const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
    
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="link-preview-card">
        <img src={faviconUrl} alt="" className="link-preview-icon" />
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

export function ChatPanel({ messages, onSend, senderName, allowLinks = true }: ChatPanelProps) {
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

  const renderTextWithLinks = (text: string) => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    
    if (!allowLinks) {
      return <p className="chat-text">{text}</p>;
    }

    const parts = text.split(urlRegex);
    const urlsFound: string[] = text.match(urlRegex) || [];

    return (
      <>
        <p className="chat-text">
          {parts.map((part, i) => 
            urlRegex.test(part) ? <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part}</a> : part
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
      <div className="chat-header">
        <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', fontWeight: 600 }}>
          💬 {senderName === 'Lobby' ? 'Lobby Chat' : 'Chat'}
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
        />
        <button className="btn btn-primary chat-send-btn" onClick={handleSend} disabled={!input.trim()}>
          <Send size={14} />
        </button>
      </div>
    </div>
  );
}
