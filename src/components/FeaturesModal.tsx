import { Shield, Zap, Monitor, Users, Lock, Sliders } from 'lucide-react';
import { Dialog } from './Dialog';

const FEATURES = [
  { Icon: Monitor, title: 'Low-latency streaming', desc: 'Your screen goes straight to each viewer over the local network, with no server in between.' },
  { Icon: Users, title: 'Network chat', desc: 'Talk to everyone on the network before joining or starting a session.' },
  { Icon: Shield, title: 'Host controls', desc: 'Mute, remove or ban people from your room with one click.' },
  { Icon: Lock, title: 'Private rooms', desc: 'Add a password so only the people you choose can join.' },
  { Icon: Sliders, title: 'Quality settings', desc: 'Choose the resolution, frame rate and whether motion or small text matters more.' },
  { Icon: Zap, title: 'Works offline', desc: 'No internet needed: a router or a phone hotspot is enough.' },
];

export function FeaturesModal({ onClose }: { onClose: () => void }) {
  return (
    <Dialog
      title="What Nearcast can do"
      icon={<Zap size={18} aria-hidden="true" />}
      size="lg"
      onClose={onClose}
      footer={<button className="btn btn-primary" onClick={onClose}>Close</button>}
    >
      <div className="features-grid">
        {FEATURES.map(({ Icon, title, desc }) => (
          <div key={title} className="feature-card">
            <Icon size={22} aria-hidden="true" />
            <h3>{title}</h3>
            <p>{desc}</p>
          </div>
        ))}
      </div>
    </Dialog>
  );
}
