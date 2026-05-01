import { X, Shield, Zap, Monitor, Users, Lock, Sliders } from 'lucide-react';

interface FeaturesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function FeaturesModal({ isOpen, onClose }: FeaturesModalProps) {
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
      <div className="glass-panel modal-content" style={{ maxWidth: '700px', width: '90%' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: 0, fontSize: '1.8rem' }}>
            <Zap size={28} className="text-gradient" /> Bridgelet Features
          </h2>
          <button className="btn btn-icon" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="features-grid" style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', 
          gap: '1.5rem' 
        }}>
          {features.map((f, i) => (
            <div key={i} className="feature-card" style={{ 
              padding: '1.5rem', 
              background: 'rgba(255,255,255,0.03)', 
              borderRadius: '16px',
              border: '1px solid var(--glass-border)',
              transition: 'transform 0.3s ease'
            }}>
              <div style={{ color: 'var(--accent-color)', marginBottom: '1rem' }}>
                {f.icon}
              </div>
              <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem' }}>{f.title}</h4>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {f.desc}
              </p>
            </div>
          ))}
        </div>

        <div style={{ marginTop: '2.5rem', textAlign: 'center' }}>
           <button className="btn btn-primary" style={{ padding: '12px 32px' }} onClick={onClose}>
             Got it
           </button>
        </div>
      </div>
    </div>
  );
}
