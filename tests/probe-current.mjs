// One-off probes against the running (pre-fix) server on http://127.0.0.1:3002.
import { io } from 'socket.io-client';

const URL = process.env.URL || 'http://127.0.0.1:3002';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function client(name, fp) {
  const s = io(URL, { transports: ['websocket'], forceNew: true, reconnection: false });
  s.log = [];
  s.onAny((ev, ...args) => s.log.push([ev, args[0]]));
  s.on('connect', () => s.emit('set-name', { name, fingerprint: fp }));
  return s;
}
const last = (s, ev) => [...s.log].reverse().find(([e]) => e === ev)?.[1];
const out = (k, v) => console.log(`${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);

// 1. Same fingerprint in two tabs (same browser shares localStorage)
{
  const a = client('HostTab', 'fp-shared'); await wait(300);
  a.emit('create-room', { roomId: 'probe1' }); await wait(300);
  const b = client('ViewerTab', 'fp-shared'); await wait(400);
  const rs = last(a, 'room-state-update') || last(a, 'room-joined')?.roomState;
  out('1 tab B auto-pulled into room', !!last(b, 'room-joined'));
  out('1 tab B told it is host', last(b, 'room-joined')?.isHost);
  out('1 room hostId now', (last(b, 'room-state-update')?.hostId || '') === b.id ? 'tab B' : 'tab A');
  a.close(); b.close(); await wait(200);
}

// 2. Host of room X kicks a user who is in room Y
{
  const h1 = client('H1', 'fp-h1'), h2 = client('H2', 'fp-h2'), v = client('V', 'fp-v'); await wait(300);
  h1.emit('create-room', { roomId: 'roomX' }); h2.emit('create-room', { roomId: 'roomY' }); await wait(200);
  v.emit('join-room', { roomId: 'roomY' }); await wait(200);
  h1.emit('kick-user', v.id); await wait(300);
  out('2 cross-room kick worked', !!last(v, 'kicked'));
  // 3. Ban with bad duration
  v.emit('join-room', { roomId: 'roomX' }); await wait(200);
  h1.emit('ban-user', { targetId: v.id, durationMinutes: 'forever' }); await wait(200);
  v.log = []; v.emit('join-room', { roomId: 'roomX' }); await wait(300);
  out('3 banned user rejoined (ban ignored)', !!last(v, 'room-joined'));
  // 4. Chat sender spoofing
  v.emit('chat-message', { text: 'hi', from: 'H1 (host)' }); await wait(200);
  out('4 chat shows spoofed sender', last(h1, 'chat-message')?.from);
  // 7. Non-host flips broadcast state
  v.emit('broadcast-state', true); await wait(200);
  out('7 viewer set broadcaster', last(h1, 'room-state-update')?.broadcasterId === v.id);
  // 8. Arbitrary settings keys
  h1.emit('update-room-settings', { allowMic: 'yes', evil: { x: 1 } }); await wait(200);
  out('8 settings after junk', last(h1, 'room-state-update')?.settings);
  // 6. Join a second room without leaving the first
  v.emit('join-room', { roomId: 'roomY' }); await wait(300);
  const lobby = last(h1, 'lobby-state');
  out('6 rooms counts', lobby.rooms.map((r) => `${r.id}=${r.participantsCount}`).join(', '));
  [h1, h2, v].forEach((s) => s.close()); await wait(200);
}

// 5. Names with & get escaped twice
{
  const c = client('Tom & Jerry', 'fp-amp'); await wait(300);
  const u = last(c, 'lobby-state')?.onlineUsers.find((x) => x.id === c.id);
  out('5 name as shown to others', u?.name);
  c.close();
}

// 9. Host drops (no leave) — what viewers see
{
  const h = client('H', 'fp-hh'), v = client('V2', 'fp-vv'); await wait(300);
  h.emit('create-room', { roomId: 'dropme' }); await wait(200);
  v.emit('join-room', { roomId: 'dropme' }); await wait(200);
  h.disconnect(); await wait(500);
  out('9 viewer got room-closed', !!last(v, 'room-closed'));
  out('9 host still listed as', last(v, 'room-state-update')?.participants?.find((p) => p.isHost)?.status);
  v.close();
}

// 12. Malformed payloads — does the server survive?
{
  const c = client('Bad', 'fp-bad'); await wait(300);
  c.emit('join-room'); c.emit('create-room'); c.emit('ban-user'); c.emit('mute-user'); await wait(500);
  const d = client('After', 'fp-after'); await wait(800);
  out('12 server alive after bad payloads', d.connected);
  c.close(); d.close();
}
process.exit(0);
