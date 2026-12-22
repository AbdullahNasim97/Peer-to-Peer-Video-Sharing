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
import { useSignaling } from '../context/SignalingContext';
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
  const { isConnected } = useSignaling();
  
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
                    placeholder="e.g. Design Sync"
                    maxLength={40}
                    value={newRoomId}
                    onChange={(e) => setNewRoomId(e.target.value)}
                    aria-describedby="host-room-hint"
                  />
                  <span id="host-room-hint" className="form-hint">Leave blank for a random name.</span>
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
                  placeholder="Room name"
                  aria-label="Room name"
                  value={joinRoomId}
                  onChange={(e) => setJoinRoomId(e.target.value)}
                />
                <input
                  type="password"
                  className="clean-input pass-input"
                  placeholder="Password"
                  aria-label="Room password (optional)"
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
                {!isConnected ? (
                  <>
                    <div className="skeleton-card" aria-hidden="true" />
                    <div className="skeleton-card" aria-hidden="true" style={{ opacity: 0.7 }} />
                    <div className="skeleton-card" aria-hidden="true" style={{ opacity: 0.4 }} />
                    <span className="sr-only" role="status">Connecting to the signaling server…</span>
                  </>
                ) : rooms.length === 0 ? (
                  <div className="clean-empty-state">
                    <div className="empty-icon-circle">
                      <MonitorPlay size={22} />
                    </div>
                    <p className="empty-title">No broadcasts on your network yet</p>
                    <p className="empty-desc">
                      New rooms appear here automatically. Nothing to refresh.
                    </p>
                    <ol className="empty-steps">
                      <li><span className="step-num">1</span><span>Someone on the same Wi-Fi starts a broadcast</span></li>
                      <li><span className="step-num">2</span><span>It shows up in this list within a second</span></li>
                      <li><span className="step-num">3</span><span>Press Connect to watch and chat</span></li>
                    </ol>
                    <span className="empty-listening">
                      <span className="listening-dot" />
                      Listening for broadcasts
                    </span>
                  </div>
                ) : (
                  rooms.map((room, i) => (
                    <div
                      key={room.id}
                      className={`clean-room-card ${room.isBroadcasting ? 'is-live' : ''}`}
                      style={{ animationDelay: `${Math.min(i, 6) * 40}ms` }}
                    >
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
                          <span>{room.participantsCount} {room.participantsCount === 1 ? 'person' : 'people'}</span>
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
            <span className={`status-dot ${isConnected ? 'green' : 'red'}`} />
            <span className="footer-text">{isConnected ? 'Signaling server online' : 'Signaling server offline, reconnecting…'}</span>
            <span className="footer-sep" aria-hidden="true">•</span>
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
