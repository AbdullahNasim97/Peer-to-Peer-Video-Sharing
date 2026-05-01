import { Settings, X, Mic, Link as LinkIcon } from 'lucide-react';
import type { RoomSettings } from '../types';

interface RoomSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: RoomSettings;
  onUpdate: (settings: Partial<RoomSettings>) => void;
}

export function RoomSettingsModal({ isOpen, onClose, settings, onUpdate }: RoomSettingsModalProps) {
  if (!isOpen) return null;

  const toggleMic = () => onUpdate({ allowMic: !settings.allowMic });
  const toggleLinks = () => onUpdate({ allowChatLinks: !settings.allowChatLinks });

  return (
    <div className="modal-overlay" style={{ zIndex: 10000 }}>
      <div className="glass-panel modal-content" style={{ maxWidth: '400px', width: '90%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: 0, fontSize: '1.4rem' }}>
            <Settings size={24} className="text-gradient" /> Host Controls
          </h2>
          <button className="btn btn-icon" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="setting-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ padding: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '10px' }}>
                <Mic size={20} color={settings.allowMic ? 'var(--success-color)' : 'var(--text-muted)'} />
              </div>
              <div>
                <p style={{ fontWeight: 600, margin: 0 }}>Microphone</p>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>Allow viewers to use their mic</p>
              </div>
            </div>
            <label className="switch">
              <input type="checkbox" checked={settings.allowMic} onChange={toggleMic} />
              <span className="slider round" />
            </label>
          </div>

          <div className="setting-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ padding: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '10px' }}>
                <LinkIcon size={20} color={settings.allowChatLinks ? 'var(--accent-color)' : 'var(--text-muted)'} />
              </div>
              <div>
                <p style={{ fontWeight: 600, margin: 0 }}>Link Previews</p>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>Allow clickable links and previews</p>
              </div>
            </div>
            <label className="switch">
              <input type="checkbox" checked={settings.allowChatLinks} onChange={toggleLinks} />
              <span className="slider round" />
            </label>
          </div>
        </div>

        <div style={{ marginTop: '2.5rem', textAlign: 'center' }}>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', padding: '12px', background: 'rgba(255,255,255,0.03)', borderRadius: '8px' }}>
            Settings are applied instantly to all participants in this room.
          </p>
          <button className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }} onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
