import { X, Shield, Zap, Monitor, Users, Lock, Sliders } from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';

interface FeaturesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function FeaturesModal({ isOpen, onClose }: FeaturesModalProps) {
  useEscapeKey(onClose, isOpen);

  if (!isOpen) return null;

  const features = [
    {
      icon: <Monitor size={24} />,
      title: "Ultra-Low Latency Streaming",
      desc: "Peer-to-peer screen sharing optimized for real-time collaboration with minimum delay."
    },
    {
      icon: <Users size={24} />,
      title: "Universal Lobby Chat",
      desc: "Communicate with everyone on the network before joining or starting a session."
    },
    {
      icon: <Shield size={24} />,
      title: "Host Controls",
      desc: "Advanced moderation tools: kick, ban, and mute participants with a single click."
    },
    {
      icon: <Lock size={24} />,
      title: "Private Rooms",
      desc: "Secure your sessions with custom passwords to ensure only invited guests can join."
    },
    {
      icon: <Sliders size={24} />,
      title: "Quality Orchestration",
      desc: "Fine-tune your stream with configurable resolution, FPS, and codec selections."
    },
    {
      icon: <Zap size={24} />,
      title: "Mesh Networking",
      desc: "Direct connections between all participants for maximum stability and speed."
    }
  ];

  return (
    <div className="modal-overlay" style={{ zIndex: 10000 }} onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '680px', width: '92%' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontSize: '1.25rem' }}>
            <Zap size={20} color="var(--brand-light)" /> Nearcast Capabilities
          </h2>
          <button className="btn btn-icon" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="features-grid" style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', 
          gap: '1rem',
          maxHeight: '65vh',
          overflowY: 'auto',
          paddingRight: '4px'
        }}>
          {features.map((f, i) => (
            <div key={i} className="feature-card" style={{ 
              padding: '1.25rem', 
              background: 'var(--bg-elevated)', 
              borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--border-subtle)',
            }}>
              <div style={{ color: 'var(--brand-light)', marginBottom: '0.75rem' }}>
                {f.icon}
              </div>
              <h4 style={{ margin: '0 0 0.35rem 0', fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)' }}>{f.title}</h4>
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                {f.desc}
              </p>
            </div>
          ))}
        </div>

        <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
           <button className="btn btn-primary" style={{ padding: '8px 28px' }} onClick={onClose}>
             Close
           </button>
        </div>
      </div>
    </div>
  );
}
