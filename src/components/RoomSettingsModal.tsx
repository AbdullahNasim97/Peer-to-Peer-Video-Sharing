import type { ReactNode } from 'react';
import { Settings, Mic, Link as LinkIcon } from 'lucide-react';
import type { RoomSettings } from '../types';
import { Dialog } from './Dialog';

interface RoomSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: RoomSettings;
  onUpdate: (settings: Partial<RoomSettings>) => void;
}

function SettingRow({ icon, title, desc, checked, onChange }: {
  icon: ReactNode; title: string; desc: string; checked: boolean; onChange: () => void;
}) {
  return (
    <label className="setting-row">
      <span className={`setting-icon ${checked ? 'is-on' : ''}`}>{icon}</span>
      <span className="setting-text">
        <span className="setting-title">{title}</span>
        <span className="setting-desc">{desc}</span>
      </span>
      <span className="switch">
        <input type="checkbox" checked={checked} onChange={onChange} />
        <span className="slider round" />
      </span>
    </label>
  );
}

export function RoomSettingsModal({ isOpen, onClose, settings, onUpdate }: RoomSettingsModalProps) {
  if (!isOpen) return null;
  return (
    <Dialog
      title="Room permissions"
      icon={<Settings size={18} aria-hidden="true" />}
      onClose={onClose}
      footer={(
        <>
          <span className="dialog-note">Changes apply to everyone right away.</span>
          <button className="btn btn-primary" onClick={onClose}>Done</button>
        </>
      )}
    >
      <SettingRow
        icon={<Mic size={18} />}
        title="Microphones"
        desc="Viewers can use their mic"
        checked={settings.allowMic}
        onChange={() => onUpdate({ allowMic: !settings.allowMic })}
      />
      <SettingRow
        icon={<LinkIcon size={18} />}
        title="Links in chat"
        desc="Links are clickable and show a preview"
        checked={settings.allowChatLinks}
        onChange={() => onUpdate({ allowChatLinks: !settings.allowChatLinks })}
      />
    </Dialog>
  );
}
