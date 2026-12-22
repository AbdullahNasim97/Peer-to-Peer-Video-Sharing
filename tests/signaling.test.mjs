// Integration tests for the signaling server. Each test starts its own server
// on a random free port (never 3001/3002), drives it with real socket.io
// clients and checks what every client receives.
//
// Run: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { io as connect } from 'socket.io-client';
import { startServer } from '../server/createServer.js';

let server;
let url;
const sockets = [];

before(async () => {
  server = await startServer({
    httpsPort: null,
    httpPort: 0,
    host: '127.0.0.1',
    staticDir: null,
    quiet: true,
    signalingOptions: { graceMs: 400, hostGraceMs: 300 },
  });
  url = `http://127.0.0.1:${server.httpPort}`;
});

after(async () => {
  sockets.forEach((s) => s.close());
  await server.close();
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Waits for the next `event` on `socket` (optionally matching `pred`). */
function next(socket, event, pred = () => true, ms = 1500) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`timeout waiting for ${event}`));
    }, ms);
    const handler = (data) => {
      if (!pred(data)) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(data);
    };
    socket.on(event, handler);
  });
}

/** Records every event a socket receives. */
function record(socket) {
  const log = [];
  socket.onAny((event, data) => log.push({ event, data }));
  return log;
}

async function client(name, sessionToken) {
  const s = connect(url, { transports: ['websocket'], forceNew: true, reconnection: false });
  sockets.push(s);
  await next(s, 'connect');
  const session = next(s, 'session');
  s.emit('set-name', { name, sessionToken });
  s.token = (await session).token;
  return s;
}

async function createRoom(host, roomId, password) {
  const joined = next(host, 'room-joined');
  host.emit('create-room', { roomId, password });
  return joined;
}

async function join(socket, roomId, password) {
  const joined = next(socket, 'room-joined', (d) => d.roomId === roomId);
  socket.emit('join-room', { roomId, password });
  return joined;
}

test('malformed payloads never crash the server', async () => {
  const bad = await client('Bad');
  for (const event of ['join-room', 'create-room', 'ban-user', 'mute-user', 'kick-user',
    'chat-message', 'offer', 'answer', 'candidate', 'update-room-settings', 'set-name', 'invite-user']) {
    bad.emit(event);
    bad.emit(event, null);
    bad.emit(event, 42);
    bad.emit(event, { roomId: { $gt: '' }, to: ['x'], targetId: {}, text: 5 });
  }
  await wait(200);
  const after = await client('After');
  assert.ok(after.connected, 'a new client can still connect');
});

test('room data never contains session tokens', async () => {
  const host = await client('Host');
  const joined = await createRoom(host, 'no-tokens');
  const text = JSON.stringify(joined);
  assert.ok(!text.includes(host.token), 'token must not appear in room state');
  assert.ok(!('fingerprint' in joined.roomState.participants[0]));
});

test('a second connection cannot take over a live session', async () => {
  const host = await client('Host');
  await createRoom(host, 'takeover');
  const thief = connect(url, { transports: ['websocket'], forceNew: true, reconnection: false });
  sockets.push(thief);
  await next(thief, 'connect');
  const session = next(thief, 'session');
  thief.emit('set-name', { name: 'Thief', sessionToken: host.token });
  const issued = await session;
  assert.notEqual(issued.token, host.token, 'thief gets a fresh token');
  assert.equal(issued.resumed, false);
  const state = await new Promise((r) => {
    host.once('room-state-update', r);
    host.emit('toggle-mic', true);
  });
  assert.equal(state.hostId, host.id, 'original host keeps the room');
});

test('reconnecting with the same token resumes the seat and host role', async () => {
  const host = await client('Host');
  await createRoom(host, 'resume');
  const token = host.token;
  host.close();
  await wait(100);
  const back = connect(url, { transports: ['websocket'], forceNew: true, reconnection: false });
  sockets.push(back);
  await next(back, 'connect');
  const joined = next(back, 'room-joined');
  back.emit('set-name', { name: 'Host', sessionToken: token });
  const data = await joined;
  assert.equal(data.roomId, 'resume');
  assert.equal(data.isHost, true);
  assert.equal(data.roomState.hostId, back.id);
});

test('host who does not come back closes the room after the grace period', async () => {
  const host = await client('Host');
  const viewer = await client('Viewer');
  await createRoom(host, 'host-drop');
  await join(viewer, 'host-drop');
  const closed = next(viewer, 'room-closed', () => true, 2000);
  host.close();
  const data = await closed;
  assert.equal(data.reason, 'host-disconnected');
});

test('room names are kept as typed and cannot address sockets', async () => {
  const host = await client('Host');
  const joined = await createRoom(host, 'Design & Review #1');
  assert.equal(joined.roomId, 'Design & Review #1');

  // A room named after another user's socket id must not receive that user's events.
  const victim = await client('Victim');
  const attacker = await client('Attacker');
  await createRoom(attacker, victim.id);
  const log = record(attacker);
  const vHost = await client('VHost');
  await createRoom(vHost, 'victim-room');
  await join(victim, 'victim-room');
  victim.emit('chat-message', { text: 'private' });
  await wait(200);
  assert.ok(!log.some((e) => e.event === 'chat-message'), 'attacker must not see victim chat');
});

test('names are not HTML-escaped and chat sender cannot be spoofed', async () => {
  const host = await client('Tom & Jerry');
  const viewer = await client('Viewer');
  await createRoom(host, 'names');
  await join(viewer, 'names');
  const msg = next(host, 'chat-message');
  viewer.emit('chat-message', { text: 'hi', from: 'Tom & Jerry (host)' });
  const got = await msg;
  assert.equal(got.from, 'Viewer');
  const state = await new Promise((r) => {
    host.once('room-state-update', r);
    host.emit('toggle-mic', false);
  });
  assert.ok(state.participants.some((p) => p.name === 'Tom & Jerry'));
});

test('kick and ban only work on members of the host\'s own room', async () => {
  const hostX = await client('HX');
  const hostY = await client('HY');
  const viewer = await client('V');
  await createRoom(hostX, 'room-x');
  await createRoom(hostY, 'room-y');
  await join(viewer, 'room-y');
  const log = record(viewer);
  const yLog = record(hostY);
  hostX.emit('kick-user', viewer.id);
  hostX.emit('kick-user', hostY.id);
  hostX.emit('ban-user', { targetId: viewer.id, durationMinutes: 5 });
  await wait(250);
  assert.ok(!log.some((e) => e.event === 'kicked' || e.event === 'banned'));
  assert.ok(!yLog.some((e) => e.event === 'room-closed'), 'other room survives');
});

test('bans hold, including with a bad duration', async () => {
  const host = await client('H');
  const viewer = await client('V');
  await createRoom(host, 'bans');
  await join(viewer, 'bans');
  const banned = next(viewer, 'banned');
  host.emit('ban-user', { targetId: viewer.id, durationMinutes: 'forever' });
  const info = await banned;
  assert.ok(info.expiry > Date.now(), 'ban falls back to a real duration');
  const again = next(viewer, 'banned');
  viewer.emit('join-room', { roomId: 'bans' });
  await again;
});

test('joining another room leaves the first one', async () => {
  const h1 = await client('H1');
  const h2 = await client('H2');
  const v = await client('V');
  await createRoom(h1, 'first');
  await createRoom(h2, 'second');
  await join(v, 'first');
  const update = next(h1, 'room-state-update', (s) => s.participants.length === 1);
  await join(v, 'second');
  const state = await update;
  assert.equal(state.participants.length, 1, 'viewer removed from first room');
});

test('only the host can change broadcast state and settings', async () => {
  const host = await client('H');
  const viewer = await client('V');
  await createRoom(host, 'perms');
  await join(viewer, 'perms');
  await wait(100); // let the join's own state update arrive first
  const log = record(host);
  viewer.emit('broadcast-state', true);
  viewer.emit('update-room-settings', { allowMic: false });
  await wait(200);
  assert.ok(!log.some((e) => e.event === 'room-state-update'));

  const update = next(viewer, 'room-state-update');
  host.emit('update-room-settings', { allowMic: 'yes', allowChatLinks: false, evil: { x: 1 } });
  const state = await update;
  assert.deepEqual(state.settings, { allowMic: true, allowChatLinks: false });
});

test('password rooms ask for the password instead of failing silently', async () => {
  const host = await client('H');
  const viewer = await client('V');
  await createRoom(host, 'locked', 's3cret');
  const ask = next(viewer, 'password-required');
  viewer.emit('join-room', { roomId: 'locked' });
  assert.equal((await ask).wrong, false);
  const wrong = next(viewer, 'password-required');
  viewer.emit('join-room', { roomId: 'locked', password: 'nope' });
  assert.equal((await wrong).wrong, true);
  await join(viewer, 'locked', 's3cret');
});

test('WebRTC messages are only relayed inside the same room', async () => {
  const a = await client('A');
  const b = await client('B');
  const outsider = await client('O');
  await createRoom(a, 'relay');
  await join(b, 'relay');
  const got = next(b, 'offer');
  a.emit('offer', { to: b.id, offer: { type: 'offer', sdp: 'x' } });
  assert.equal((await got).from, a.id);
  const log = record(b);
  outsider.emit('offer', { to: b.id, offer: { type: 'offer', sdp: 'x' } });
  await wait(150);
  assert.ok(!log.some((e) => e.event === 'offer'));
});

test('lifting a host mute does not switch the viewer mic on', async () => {
  const host = await client('H');
  const viewer = await client('V');
  await createRoom(host, 'mute');
  await join(viewer, 'mute');
  viewer.emit('toggle-mic', true);
  await next(host, 'room-state-update', (s) => s.participants.some((p) => p.micEnabled && !p.isHost));
  host.emit('mute-user', { targetId: viewer.id, muted: true });
  await next(host, 'room-state-update', (s) => s.participants.some((p) => p.isMutedByHost));
  const lifted = next(host, 'room-state-update', (s) => s.participants.every((p) => !p.isMutedByHost));
  host.emit('mute-user', { targetId: viewer.id, muted: false });
  const state = await lifted;
  assert.equal(state.participants.find((p) => !p.isHost).micEnabled, false);
});

test('turning viewer mics off switches them off for everyone but the host', async () => {
  const host = await client('H');
  const viewer = await client('V');
  await createRoom(host, 'mics-off');
  await join(viewer, 'mics-off');
  host.emit('toggle-mic', true);
  viewer.emit('toggle-mic', true);
  await next(host, 'room-state-update', (s) => s.participants.length === 2 && s.participants.every((p) => p.micEnabled));
  host.emit('update-room-settings', { allowMic: false });
  const state = await next(host, 'room-state-update', (s) => !s.settings.allowMic);
  assert.equal(state.participants.find((p) => p.isHost).micEnabled, true);
  assert.equal(state.participants.find((p) => !p.isHost).micEnabled, false);
});

test('the lobby never exposes connection ids or who is in a locked room', async () => {
  const host = await client('LockedHost');
  await createRoom(host, 'Lobby Locked', 'pw');
  const open = await client('OpenHost');
  await createRoom(open, 'Lobby Open');
  const watcher = await client('Watcher');
  const state = await next(watcher, 'lobby-state', (s) =>
    s.onlineUsers.some((u) => u.name === 'Watcher') && s.onlineUsers.some((u) => u.name === 'OpenHost'));
  const user = (name) => state.onlineUsers.find((u) => u.name === name);
  assert.equal(user('LockedHost').roomId, null);
  assert.equal(user('LockedHost').inRoom, true);
  assert.equal(user('OpenHost').roomId, 'Lobby Open');
  const raw = JSON.stringify(state);
  for (const s of [host, open, watcher]) {
    assert.ok(!raw.includes(s.id), 'socket id leaked');
    assert.ok(!raw.includes(s.token), 'session token leaked');
  }
});

test('an invite sent to a public id reaches that person only', async () => {
  const host = await client('Inviter');
  await createRoom(host, 'Invite Room');
  const guest = await client('Guest');
  const other = await client('Other');
  const otherLog = record(other);
  const state = await next(host, 'lobby-state', (s) => s.onlineUsers.some((u) => u.name === 'Guest'));
  const invited = next(guest, 'invite-received');
  host.emit('invite-user', state.onlineUsers.find((u) => u.name === 'Guest').id);
  assert.equal((await invited).roomId, 'Invite Room');
  assert.ok(!otherLog.some((e) => e.event === 'invite-received'));
});

test('your own messages are still yours after a reconnect', async () => {
  const s = connect(url, { transports: ['websocket'], forceNew: true, reconnection: false });
  sockets.push(s);
  await next(s, 'connect');
  const first = next(s, 'session');
  s.emit('set-name', { name: 'Chatty' });
  const { token, publicId } = await first;
  await createRoom(s, 'Chat Identity');
  const sent = next(s, 'chat-message');
  s.emit('chat-message', { text: 'hello' });
  assert.equal((await sent).senderId, publicId);
  s.close();
  await wait(50);
  const again = connect(url, { transports: ['websocket'], forceNew: true, reconnection: false });
  sockets.push(again);
  await next(again, 'connect');
  const session = next(again, 'session');
  const history = next(again, 'chat-history');
  again.emit('set-name', { name: 'Chatty', sessionToken: token });
  assert.equal((await session).publicId, publicId);
  assert.equal((await history)[0].senderId, publicId);
});
