import { X, Monitor, AppWindow } from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';

interface DesktopSource {
  id: string;
  name: string;
  thumbnail: string;
}

interface SourcePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  sources: DesktopSource[];
  onSelect: (sourceId: string) => void;
}

export function SourcePickerModal({ isOpen, onClose, sources, onSelect }: SourcePickerModalProps) {
  useEscapeKey(onClose, isOpen);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" style={{ zIndex: 11000 }} onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '800px', width: '92%' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontSize: '1.15rem' }}>
            <Monitor size={18} color="var(--brand-light)" /> Select Screen or Window
          </h2>
          <button className="btn btn-icon" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', 
          gap: '1rem', 
          maxHeight: '60vh', 
          overflowY: 'auto',
          padding: '4px'
        }}>
          {sources.map(source => (
            <div 
              key={source.id} 
              className="source-card"
              onClick={() => onSelect(source.id)}
              style={{
                cursor: 'pointer',
                borderRadius: 'var(--radius-md)',
                overflow: 'hidden',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              <div style={{ aspectRatio: '16/10', overflow: 'hidden', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <img src={source.thumbnail} alt={source.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              </div>
              <div style={{ padding: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                {source.id.startsWith('screen') ? <Monitor size={14} /> : <AppWindow size={14} />}
                <span style={{ fontSize: '0.8rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 500 }}>
                  {source.name}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
