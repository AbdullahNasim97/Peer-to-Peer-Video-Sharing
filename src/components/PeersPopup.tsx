import { Users } from 'lucide-react';
import type { LobbyUser } from '../context/SignalingContext';
import { displayName } from '../utils/format';
import { Dialog } from './Dialog';

interface PeersPopupProps {
  onClose: () => void;
  peers: LobbyUser[];
  selfId: string | null;
}

export function PeersPopup({ onClose, peers, selfId }: PeersPopupProps) {
  return (
    <Dialog
      title="Connected Peers"
      icon={<Users size={18} aria-hidden="true" />}
      onClose={onClose}
      footer={<span className="dialog-note">{peers.length} online</span>}
    >
      {peers.length === 0 ? (
        <p className="dialog-empty">Nobody is online yet.</p>
      ) : (
        <ul className="peer-list">
          {peers.map((peer) => (
            <li key={peer.id} className="peer-row">
              <span className="peer-icon"><Users size={15} aria-hidden="true" /></span>
              <span className="peer-name">{displayName(peer)}{peer.id === selfId ? ' (You)' : ''}</span>
              <span className={peer.inRoom ? 'badge badge-live' : 'badge'}>{peer.inRoom ? 'IN ROOM' : 'LOBBY'}</span>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
