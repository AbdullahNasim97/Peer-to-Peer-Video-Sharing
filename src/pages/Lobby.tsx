import { useState } from 'react';
import { Users, Plus, Shield, MonitorPlay, QrCode } from 'lucide-react';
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
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [joinPass, setJoinPass] = useState<{ [key: string]: string }>({});

  return (
    <>
      <div className="lobby-container" style={{ maxWidth: '800px', margin: '0 auto', padding: '2rem', display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
        <header style={{ textAlign: 'center' }}>
          <h2 className="text-gradient" style={{ fontSize: '2.8rem', marginBottom: '0.5rem', fontWeight: 800 }}>Bridgelet Rooms</h2>
          <p className="subtitle">Launch a new session or join an existing broadcast on your network.</p>

          {/* QR Code Button */}
          <button
            className="btn btn-primary"
            style={{ marginTop: '1rem', gap: '8px' }}
            onClick={() => setIsQrOpen(true)}
          >
            <QrCode size={16} /> Join from Phone
          </button>
        </header>

        {/* Hosting Section */}
        <div className="create-room-box glass-panel" style={{ padding: '2rem', textAlign: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '1.5rem' }}>
            <div style={{ padding: '10px', background: 'rgba(129, 140, 248, 0.1)', borderRadius: '12px' }}>
               <Plus size={24} color="var(--accent-color)" />
            </div>
            <h3 style={{ margin: 0, fontSize: '1.4rem' }}>Start a New Broadcast</h3>
          </div>
          
          <div className="create-room-form">
            <input 
              id="room-name-input"
              type="text" 
              placeholder="Room Name (Leave blank for random)" 
              className="text-input"
              value={newRoomId}
              onChange={(e) => setNewRoomId(e.target.value)}
            />
            <input 
              type="password" 
              placeholder="Password (Optional)" 
              className="text-input"
              value={newRoomPass}
              onChange={(e) => setNewRoomPass(e.target.value)}
            />
            <button 
              className="btn btn-primary btn-large" 
              style={{ padding: '0 25px' }} 
              onClick={() => {
                createRoom(newRoomId, newRoomPass);
                notify('Creating room...', 'info');
              }}
            >
              Host Now
            </button>
          </div>
        </div>

        {/* Rooms Section */}
        <div className="rooms-section" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: 0, fontSize: '1.2rem' }}>
              <MonitorPlay size={20} className="text-gradient" /> Live on Network 
            </h3>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{rooms.length} active sessions</span>
          </div>

          <div className="room-list" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {rooms.length === 0 ? (
              <div className="empty-state glass-panel" style={{ padding: '5rem 2rem', textAlign: 'center', borderStyle: 'dashed' }}>
                <Users size={48} style={{ opacity: 0.1, marginBottom: '1.5rem' }} />
                <p style={{ opacity: 0.6, fontSize: '1rem' }}>The network is quiet. Be the first to start a broadcast!</p>
              </div>
            ) : (
              rooms.map(room => (
                <div key={room.id} className="room-card glass-panel" style={{ 
                  padding: '1.5rem', 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center',
                  transition: 'transform 0.2s ease'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                    <div style={{ width: '48px', height: '48px', background: 'rgba(255,255,255,0.05)', borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <MonitorPlay size={24} color={room.isBroadcasting ? 'var(--success-color)' : 'var(--text-muted)'} />
                    </div>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {room.id}
                        {room.isLocked && <span title="Password Protected"><Shield size={14} color="var(--warning-color)" /></span>}
                        {room.isBroadcasting && <span className="badge badge-live" style={{ fontSize: '0.6rem' }}>LIVE</span>}
                      </h4>
                      <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Users size={14} /> {room.participantsCount} participants
                      </p>
                    </div>
                  </div>
                  
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    {room.isLocked && (
                      <input 
                        type="password" 
                        placeholder="Key" 
                        className="text-input" 
                        style={{ width: '100px', padding: '8px 12px' }}
                        value={joinPass[room.id] || ''}
                        onChange={(e) => setJoinPass(prev => ({ ...prev, [room.id]: e.target.value }))}
                      />
                    )}
                    <button 
                      className="btn btn-primary" 
                      style={{ padding: '10px 25px' }} 
                      onClick={() => {
                        joinRoom(room.id, joinPass[room.id]);
                        notify('Joining room...', 'info');
                      }}
                    >
                      Join Room
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <QRCodeModal isOpen={isQrOpen} onClose={() => setIsQrOpen(false)} />
    </>
  );
}
