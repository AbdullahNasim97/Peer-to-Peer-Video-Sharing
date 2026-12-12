import { useState } from 'react';
import { 
  Users, 
  Radio, 
  MonitorPlay, 
  QrCode, 
  Lock, 
  ArrowRight
} from 'lucide-react';
import { useRoom } from '../context/RoomContext';
import { useNotification } from '../context/NotificationContext';
import { QRCodeModal } from '../components/QRCodeModal';

interface LobbyRoom {
  id: string;
  participantsCount: number;
  isLocked: boolean;
  isBroadcasting: boolean;
}

interface LobbyProps {
  rooms: LobbyRoom[];
}

export function Lobby({ rooms }: LobbyProps) {
  const { createRoom, joinRoom } = useRoom();
  const { notify } = useNotification();
  
  const [newRoomId, setNewRoomId] = useState('');
  const [newRoomPass, setNewRoomPass] = useState('');
  const [joinRoomId, setJoinRoomId] = useState('');
  const [joinRoomPass, setJoinRoomPass] = useState('');
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [roomListPass, setRoomListPass] = useState<{ [key: string]: string }>({});

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const finalRoomName = newRoomId.trim() || `stream-${Math.floor(1000 + Math.random() * 9000)}`;
    createRoom(finalRoomName, newRoomPass.trim());
  };

  const handleManualJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinRoomId.trim()) return;
    joinRoom(joinRoomId.trim(), joinRoomPass.trim());
    notify(`Connecting to ${joinRoomId.trim()}...`, 'info');
  };

  return (
    <>
      <div className="lobby-clean-container">
        {/* Main Two-Column Layout */}
        <div className="lobby-clean-grid">
          {/* ── Left Column: Host a Stream ── */}
          <div className="lobby-clean-col">
            <div className="clean-panel">
              <div className="panel-header">
                <div className="panel-title-group">
                  <div className="panel-icon-wrap">
                    <Radio size={16} />
                  </div>
                  <div>
                    <h3 className="panel-title">Host a Broadcast</h3>
                    <p className="panel-desc">Share your screen or application window across your LAN</p>
                  </div>
                </div>
              </div>

              <form className="clean-form" onSubmit={handleCreate}>
                <div className="form-group">
                  <label className="form-label" htmlFor="host-room-name">Room Name</label>
                  <input
                    id="host-room-name"
                    type="text"
                    className="clean-input"
                    placeholder="e.g. Design Sync (or leave blank to auto-generate)"
                    value={newRoomId}
                    onChange={(e) => setNewRoomId(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="host-room-pass">Password (Optional)</label>
                  <div className="input-with-icon">
                    <input
                      id="host-room-pass"
                      type="password"
                      className="clean-input"
                      placeholder="Require password to watch"
                      value={newRoomPass}
                      onChange={(e) => setNewRoomPass(e.target.value)}
                    />
                    <Lock size={14} className="input-icon-right" />
                  </div>
                </div>

                <button type="submit" className="btn btn-primary clean-action-btn">
                  <Radio size={15} />
                  <span>Start Broadcasting</span>
                </button>
              </form>

              {/* Mobile Pairing Quick Action */}
              <div className="pairing-callout">
                <div className="pairing-callout-text">
                  <span className="pairing-title">Mobile Pairing</span>
                  <span className="pairing-desc">Scan a QR code to watch on your phone or tablet</span>
                </div>
                <button 
                  type="button" 
                  className="btn btn-secondary pairing-btn"
                  onClick={() => setIsQrOpen(true)}
                >
                  <QrCode size={14} />
                  <span>Show QR</span>
                </button>
              </div>
            </div>

            {/* Quick Direct Join Panel */}
            <div className="clean-panel">
              <div className="panel-header">
                <div className="panel-title-group">
                  <div className="panel-icon-wrap">
                    <ArrowRight size={16} />
                  </div>
                  <div>
                    <h3 className="panel-title">Direct Join</h3>
                    <p className="panel-desc">Connect directly to an existing room name</p>
                  </div>
                </div>
              </div>

              <form className="direct-join-clean-form" onSubmit={handleManualJoin}>
                <input
                  type="text"
                  className="clean-input"
                  placeholder="Room name..."
                  value={joinRoomId}
                  onChange={(e) => setJoinRoomId(e.target.value)}
                />
                <input
                  type="password"
                  className="clean-input pass-input"
                  placeholder="Pass"
                  value={joinRoomPass}
                  onChange={(e) => setJoinRoomPass(e.target.value)}
                />
                <button type="submit" className="btn btn-secondary" disabled={!joinRoomId.trim()}>
                  <span>Join</span>
                </button>
              </form>
            </div>
          </div>

          {/* ── Right Column: Active Streams on LAN ── */}
          <div className="lobby-clean-col">
            <div className="clean-panel flex-1">
              <div className="panel-header">
                <div className="panel-title-group">
                  <div className="panel-icon-wrap">
                    <MonitorPlay size={16} />
                  </div>
                  <div>
                    <h3 className="panel-title">Active Broadcasts</h3>
                    <p className="panel-desc">Discovered sessions on your local subnet</p>
                  </div>
                </div>
                <span className="clean-count-badge">
                  {rooms.length} {rooms.length === 1 ? 'room' : 'rooms'} online
                </span>
              </div>

              <div className="clean-room-list">
                {rooms.length === 0 ? (
                  <div className="clean-empty-state">
                    <div className="empty-icon-circle">
                      <MonitorPlay size={24} />
                    </div>
                    <p className="empty-title">No active broadcast sessions found</p>
                    <p className="empty-desc">
                      Start a broadcast using the form on the left, or wait for another peer to begin streaming.
                    </p>
                  </div>
                ) : (
                  rooms.map((room) => (
                    <div key={room.id} className="clean-room-card">
                      <div className="room-card-info">
                        <div className="room-card-title-row">
                          <h4 className="room-card-name">{room.id}</h4>
                          {room.isLocked && (
                            <span className="room-lock-tag" title="Password Protected">
                              <Lock size={12} />
                            </span>
                          )}
                          <span className={room.isBroadcasting ? "badge badge-live" : "badge"}>
                            {room.isBroadcasting ? 'LIVE' : 'LOBBY'}
                          </span>
                        </div>
                        <div className="room-card-meta">
                          <Users size={12} />
                          <span>{room.participantsCount} {room.participantsCount === 1 ? 'viewer' : 'viewers'}</span>
                        </div>
                      </div>

                      <div className="room-card-actions">
                        {room.isLocked && (
                          <input
                            type="password"
                            placeholder="Password"
                            className="clean-input room-pass-input"
                            value={roomListPass[room.id] || ''}
                            onChange={(e) => setRoomListPass(prev => ({ ...prev, [room.id]: e.target.value }))}
                          />
                        )}
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => {
                            joinRoom(room.id, roomListPass[room.id]);
                            notify(`Connecting to ${room.id}...`, 'info');
                          }}
                        >
                          <span>Connect</span>
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Clean, Honest Bottom Status Bar */}
        <footer className="clean-footer-bar">
          <div className="footer-left">
            <span className="status-dot green" />
            <span className="footer-text">Local Signaling Online</span>
            <span className="footer-sep">•</span>
            <span className="footer-muted">Direct Peer-to-Peer Mesh</span>
          </div>
          <div className="footer-right">
            <span className="footer-muted">Zero Cloud Relay • End-to-End Local</span>
          </div>
        </footer>
      </div>

      <QRCodeModal isOpen={isQrOpen} onClose={() => setIsQrOpen(false)} />
    </>
  );
}
