import { Monitor, AppWindow } from 'lucide-react';
import type { CaptureSources } from '../hooks/useLocalMedia';
import { Dialog } from './Dialog';

interface SourcePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  sources: CaptureSources['sources'];
  onSelect: (sourceId: string) => void;
}

/** Desktop app only: choose the screen or window to share. */
export function SourcePickerModal({ isOpen, onClose, sources, onSelect }: SourcePickerModalProps) {
  if (!isOpen) return null;
  return (
    <Dialog title="Select a screen or window" icon={<Monitor size={18} aria-hidden="true" />} size="lg" onClose={onClose}>
      <div className="source-grid">
        {sources.map((source) => (
          <button type="button" key={source.id} className="source-card" onClick={() => onSelect(source.id)}>
            <span className="source-thumb"><img src={source.thumbnail} alt="" /></span>
            <span className="source-name">
              {source.id.startsWith('screen') ? <Monitor size={14} /> : <AppWindow size={14} />}
              <span>{source.name}</span>
            </span>
          </button>
        ))}
      </div>
      {sources.length === 0 && <p className="dialog-empty">No screens or windows found.</p>}
    </Dialog>
  );
}
