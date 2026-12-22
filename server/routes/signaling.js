/**
 * server/routes/signaling.js
 *
 * Real-time signaling for rooms, the lobby and WebRTC negotiation.
 *
 * Identity: the server issues each client a random session token (`session`
 * event). The client sends it back on reconnect to resume its seat. Tokens are
 * never sent to other clients, and a token whose socket is still connected
 * cannot be taken over by a second connection.
 *
 * Every handler validates its payload and runs inside try/catch, so a
 * malformed message can never take the process down.
 */
import crypto from 'crypto';
import { generateRoomName } from '../utils/nameGenerator.js';

const LIMITS = {
  name: 24,
  roomId: 40,
  password: 64,
  chat: 500,
  chatHistory: 200,
  banMinutesMax: 7 * 24 * 60,
};
const ROOM_KEY = (id) => `room:${id}`;
const isLoopback = (addr = '') => /^(::1|127\.|::ffff:127\.)/.test(addr);

// ── Payload helpers ────────────────────────────────────────────────────────
function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  // Drop control characters, collapse whitespace.
  return value.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 64;

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  return { salt, hash: crypto.scryptSync(password, salt, 32) };
}
function checkPassword(record, password) {
  if (!record) return true;
  if (typeof password !== 'string') return false;
  const hash = crypto.scryptSync(password, record.salt, 32);
  return crypto.timingSafeEqual(hash, record.hash);
}

/** Simple per-socket token bucket. */
function rateLimiter(capacity, refillPerSec) {
  let tokens = capacity;
  let last = Date.now();
  return () => {
    const now = Date.now();
    tokens = Math.min(capacity, tokens + ((now - last) / 1000) * refillPerSec);
    last = now;
    if (tokens < 1) return false;
    tokens -= 1;
    return true;
  };
}

/**
 * Creates one independent signaling hub. Each call has its own state, so
 * tests can run several servers in one process.
 */
export function createSignaling(io, options = {}) {
  const graceMs = options.graceMs ?? 60_000;
  const hostGraceMs = options.hostGraceMs ?? 20_000;
  const log = options.log ?? console.log;

  const rooms = new Map(); // roomId -> room
  const sessions = new Map(); // token -> session
  const bySocket = new Map(); // socket.id -> session
  const lobbyMessages = [];

  // ── Lobby broadcast, coalesced so bursts of changes send one update ─────
  let lobbyTimer = null;
  function broadcastLobbyState() {
    if (lobbyTimer) return;
    lobbyTimer = setTimeout(() => {
      lobbyTimer = null;
      io.emit('lobby-state', {
        rooms: [...rooms.values()].map((r) => publicRoom(r, true)),
        onlineUsers: [...sessions.values()]
          .filter((s) => s.status === 'online' && s.socketId)
          .map((s) => {
            const room = s.roomId ? rooms.get(s.roomId) : null;
            return {
              id: s.publicId,
              name: s.name,
              status: s.status,
              inRoom: !!room,
              // Do not reveal who is inside a password-protected room.
              roomId: room && !room.password ? room.id : null,
            };
          }),
      });
    }, 30);
  }

  function publicRoom(room, lobbyOnly = false) {
    const base = {
      id: room.id,
      participantsCount: room.participants.length,
      isLocked: !!room.password,
      isBroadcasting: room.isBroadcasting,
    };
    if (lobbyOnly) return base;
    return {
      ...base,
      broadcasterId: room.isBroadcasting ? sessionSocket(room.hostToken) : null,
      hostId: sessionSocket(room.hostToken),
      participants: room.participants.map((p) => {
        const s = sessions.get(p.token);
        return {
          id: s?.socketId ?? `offline-${p.seat}`,
          publicId: s?.publicId ?? null,
          name: s?.name ?? 'Unknown',
          isHost: p.token === room.hostToken,
          micEnabled: p.micEnabled,
          isMutedByHost: p.isMutedByHost,
          status: s?.status ?? 'offline',
        };
      }),
      settings: { ...room.settings },
    };
  }
  const sessionSocket = (token) => sessions.get(token)?.socketId ?? null;

  function emitRoomState(room) {
    io.to(ROOM_KEY(room.id)).emit('room-state-update', publicRoom(room));
  }

  function sendRoomJoined(socket, room, session) {
    socket.emit('room-joined', {
      roomId: room.id,
      isHost: room.hostToken === session.token,
      roomState: publicRoom(room),
    });
    socket.emit('chat-history', room.messages);
  }

  function closeRoom(room, reason) {
    io.to(ROOM_KEY(room.id)).emit('room-closed', { reason });
    for (const p of room.participants) {
      const s = sessions.get(p.token);
      if (!s) continue;
      s.roomId = null;
      const sock = s.socketId && io.sockets.sockets.get(s.socketId);
      sock?.leave(ROOM_KEY(room.id));
    }
    rooms.delete(room.id);
    log(`[Signaling] Room closed: ${room.id} (${reason})`);
    broadcastLobbyState();
  }

  /** Removes a session from its current room. Closes the room if it hosted it. */
  function leaveCurrentRoom(session, reason = 'left') {
    const room = session.roomId && rooms.get(session.roomId);
    session.roomId = null;
    if (!room) return;
    const sock = session.socketId && io.sockets.sockets.get(session.socketId);
    sock?.leave(ROOM_KEY(room.id));
    if (room.hostToken === session.token) {
      closeRoom(room, reason === 'left' ? 'host-left' : reason);
      return;
    }
    room.participants = room.participants.filter((p) => p.token !== session.token);
    emitRoomState(room);
    broadcastLobbyState();
  }

  function addToRoom(socket, session, room) {
    if (session.roomId && session.roomId !== room.id) leaveCurrentRoom(session);
    session.roomId = room.id;
    if (!room.participants.some((p) => p.token === session.token)) {
      room.participants.push({
        token: session.token,
        seat: room.nextSeat++,
        micEnabled: false,
        isMutedByHost: false,
      });
    }
    socket.join(ROOM_KEY(room.id));
    sendRoomJoined(socket, room, session);
    emitRoomState(room);
    broadcastLobbyState();
  }

  // ── Periodic cleanup of rooms with nobody online ────────────────────────
  const sweep = setInterval(() => {
    for (const room of rooms.values()) {
      const anyoneOnline = room.participants.some((p) => sessions.get(p.token)?.status === 'online');
      if (!anyoneOnline) closeRoom(room, 'empty');
    }
  }, 5 * 60_000);
  sweep.unref?.();

  function onConnection(socket) {
    const short = socket.id.slice(0, 6);
    const address = socket.handshake.address;
    const chatAllowed = rateLimiter(8, 2);
    let session = null;

    // Safe event registration: validation errors and bugs are contained.
    const on = (event, handler) => {
      socket.on(event, (...args) => {
        try {
          handler(...args);
        } catch (err) {
          log(`[Signaling] ${event} from ${short} failed: ${err?.message ?? err}`);
        }
      });
    };
    const fail = (message) => socket.emit('error', { message });
    // Most actions need a session; it is created by `set-name`.
    const requireSession = () => session ?? (fail('Not signed in'), null);
    const currentRoom = () => (session?.roomId ? rooms.get(session.roomId) ?? null : null);
    const hostRoom = () => {
      const room = currentRoom();
      return room && room.hostToken === session.token ? room : null;
    };
    const participantInRoom = (room, socketId) => {
      if (!isId(socketId)) return null;
      const target = bySocket.get(socketId);
      if (!target || target.roomId !== room.id) return null;
      return target;
    };

    log(`[Signaling] Client connected: ${short}`);
    socket.emit('lobby-chat-history', lobbyMessages);
    broadcastLobbyState();

    // ── Session ────────────────────────────────────────────────────────────
    on('set-name', (data) => {
      if (!isObj(data)) return;
      const name = cleanText(data.name, LIMITS.name) || 'Anonymous';
      // `fingerprint` is accepted from older clients as a token candidate.
      const offered = typeof data.sessionToken === 'string' ? data.sessionToken
        : typeof data.fingerprint === 'string' ? data.fingerprint : '';

      if (session) {
        session.name = name;
        const room = currentRoom();
        if (room) emitRoomState(room);
        broadcastLobbyState();
        return;
      }

      let resumed = sessions.get(offered);
      // Refuse to resume a session that another live socket is using.
      if (resumed && resumed.socketId && resumed.socketId !== socket.id && io.sockets.sockets.has(resumed.socketId)) {
        resumed = undefined;
      }

      if (resumed) {
        clearTimeout(resumed.graceTimer);
        resumed.graceTimer = null;
        if (resumed.socketId) bySocket.delete(resumed.socketId);
        session = resumed;
        session.socketId = socket.id;
        session.status = 'online';
        session.name = name;
        session.address = address;
      } else {
        session = {
          token: crypto.randomBytes(24).toString('base64url'),
          // Safe to show to others; stays the same when this person reconnects.
          publicId: crypto.randomBytes(9).toString('base64url'),
          socketId: socket.id,
          name,
          status: 'online',
          roomId: null,
          address,
          graceTimer: null,
        };
        sessions.set(session.token, session);
      }
      bySocket.set(socket.id, session);
      socket.emit('session', { token: session.token, publicId: session.publicId, resumed: !!resumed });

      const room = currentRoom();
      if (room) {
        socket.join(ROOM_KEY(room.id));
        sendRoomJoined(socket, room, session);
        emitRoomState(room);
      }
      broadcastLobbyState();
    });

    // ── Rooms ──────────────────────────────────────────────────────────────
    on('create-room', (data) => {
      if (!requireSession()) return;
      const payload = isObj(data) ? data : {};
      let roomId = cleanText(payload.roomId, LIMITS.roomId) || generateRoomName();
      if (rooms.has(roomId)) return fail('Room already exists');
      const password = cleanText(payload.password, LIMITS.password);

      if (session.roomId) leaveCurrentRoom(session);
      const room = {
        id: roomId,
        password: password ? hashPassword(password) : null,
        hostToken: session.token,
        participants: [],
        nextSeat: 1,
        settings: { allowMic: true, allowChatLinks: true },
        messages: [],
        bans: new Map(), // token or address -> expiry
        isBroadcasting: false,
        createdAt: Date.now(),
      };
      rooms.set(roomId, room);
      addToRoom(socket, session, room);
      log(`[Signaling] Room created: ${roomId} by ${short}`);
    });

    on('join-room', (data) => {
      if (!requireSession() || !isObj(data)) return;
      const roomId = cleanText(data.roomId, LIMITS.roomId);
      const room = rooms.get(roomId);
      if (!room) return fail('Room not found');

      if (session.roomId === room.id) return sendRoomJoined(socket, room, session);

      const now = Date.now();
      const banned = [session.token, isLoopback(address) ? null : address]
        .some((key) => key && (room.bans.get(key) ?? 0) > now);
      if (banned) {
        const expiry = Math.max(room.bans.get(session.token) ?? 0, room.bans.get(address) ?? 0);
        return socket.emit('banned', { expiry, roomId: room.id });
      }
      if (!checkPassword(room.password, data.password)) {
        return socket.emit('password-required', {
          roomId: room.id,
          wrong: typeof data.password === 'string' && data.password.length > 0,
        });
      }
      addToRoom(socket, session, room);
      log(`[Signaling] ${short} joined room: ${room.id}`);
    });

    on('leave-room', () => {
      if (!session) return;
      leaveCurrentRoom(session);
    });

    // ── WebRTC relay (only between members of the same room) ──────────────
    const relay = (event, key) => on(event, (data) => {
      if (!session || !isObj(data) || !isId(data.to) || !isObj(data[key])) return;
      const target = bySocket.get(data.to);
      if (!target || !session.roomId || target.roomId !== session.roomId) return;
      io.to(data.to).emit(event, { from: socket.id, [key]: data[key] });
    });
    relay('offer', 'offer');
    relay('answer', 'answer');
    relay('candidate', 'candidate');

    on('broadcast-state', (isBroadcasting) => {
      if (!session || typeof isBroadcasting !== 'boolean') return;
      const room = hostRoom();
      if (!room) return;
      room.isBroadcasting = isBroadcasting;
      emitRoomState(room);
      broadcastLobbyState();
    });

    // ── Chat ───────────────────────────────────────────────────────────────
    const chatMessage = (data) => {
      if (!isObj(data)) return null;
      const text = typeof data.text === 'string' ? data.text.trim().slice(0, LIMITS.chat) : '';
      if (!text || !chatAllowed()) return null;
      return { from: session.name, text, timestamp: Date.now(), senderId: session.publicId };
    };

    on('chat-message', (data) => {
      const room = session && currentRoom();
      if (!room) return;
      const msg = chatMessage(data);
      if (!msg) return;
      room.messages.push(msg);
      if (room.messages.length > LIMITS.chatHistory) room.messages.shift();
      io.to(ROOM_KEY(room.id)).emit('chat-message', msg);
    });

    on('lobby-chat-message', (data) => {
      if (!session) return;
      const msg = chatMessage(data);
      if (!msg) return;
      lobbyMessages.push(msg);
      if (lobbyMessages.length > LIMITS.chatHistory) lobbyMessages.shift();
      io.emit('lobby-chat-message', msg);
    });

    // ── Host moderation (target must be in the host's own room) ───────────
    on('kick-user', (targetId) => {
      const room = session && hostRoom();
      const target = room && participantInRoom(room, targetId);
      if (!target || target === session) return;
      io.to(targetId).emit('kicked', { roomId: room.id });
      leaveCurrentRoom(target, 'kicked');
      log(`[Signaling] ${short} kicked ${targetId.slice(0, 6)} from ${room.id}`);
    });

    on('ban-user', (data) => {
      const room = session && isObj(data) && hostRoom();
      const target = room && participantInRoom(room, data.targetId);
      if (!target || target === session) return;
      const minutes = Number(data.durationMinutes);
      const safeMinutes = Number.isFinite(minutes) && minutes > 0
        ? Math.min(minutes, LIMITS.banMinutesMax) : 10;
      const expiry = Date.now() + safeMinutes * 60_000;
      room.bans.set(target.token, expiry);
      if (target.address && !isLoopback(target.address)) room.bans.set(target.address, expiry);
      io.to(data.targetId).emit('banned', { expiry, roomId: room.id });
      leaveCurrentRoom(target, 'banned');
    });

    on('update-room-settings', (data) => {
      const room = session && isObj(data) && hostRoom();
      if (!room) return;
      for (const key of ['allowMic', 'allowChatLinks']) {
        if (typeof data[key] === 'boolean') room.settings[key] = data[key];
      }
      if (!room.settings.allowMic) {
        for (const p of room.participants) if (p.token !== room.hostToken) p.micEnabled = false;
      }
      emitRoomState(room);
    });

    on('invite-user', (targetId) => {
      const room = session && hostRoom();
      if (!room || !isId(targetId)) return;
      const target = [...sessions.values()].find((s) => s.publicId === targetId);
      if (!target?.socketId || target.status !== 'online' || target.roomId === room.id) return;
      io.to(target.socketId).emit('invite-received', {
        from: session.name,
        roomId: room.id,
        hasPassword: !!room.password,
      });
    });

    on('mute-user', (data) => {
      const room = session && isObj(data) && hostRoom();
      const target = room && participantInRoom(room, data.targetId);
      if (!target || typeof data.muted !== 'boolean') return;
      const p = room.participants.find((x) => x.token === target.token);
      p.isMutedByHost = data.muted;
      if (data.muted) p.micEnabled = false;
      io.to(data.targetId).emit('host-muted', { muted: data.muted });
      emitRoomState(room);
    });

    on('toggle-mic', (enabled) => {
      const room = session && currentRoom();
      if (!room || typeof enabled !== 'boolean') return;
      const p = room.participants.find((x) => x.token === session.token);
      if (!p) return;
      const isHost = room.hostToken === session.token;
      const allowed = isHost || (room.settings.allowMic && !p.isMutedByHost);
      p.micEnabled = enabled && allowed;
      emitRoomState(room);
    });

    // ── Disconnect: keep the seat for a grace period ──────────────────────
    socket.on('disconnect', (reason) => {
      log(`[Signaling] Client disconnected: ${short} (${reason})`);
      if (!session || session.socketId !== socket.id) return;
      bySocket.delete(socket.id);
      const s = session;
      s.status = 'offline';
      s.socketId = null;
      const room = currentRoom();
      if (room) {
        const p = room.participants.find((x) => x.token === s.token);
        if (p) p.micEnabled = false;
        emitRoomState(room);
      }
      const isHost = room && room.hostToken === s.token;
      s.graceTimer = setTimeout(() => {
        leaveCurrentRoom(s, isHost ? 'host-disconnected' : 'left');
        sessions.delete(s.token);
        broadcastLobbyState();
      }, isHost ? hostGraceMs : graceMs);
      s.graceTimer.unref?.();
      broadcastLobbyState();
    });
  }

  io.on('connection', onConnection);

  return {
    close() {
      clearInterval(sweep);
      clearTimeout(lobbyTimer);
      for (const s of sessions.values()) clearTimeout(s.graceTimer);
    },
    stats: () => ({ rooms: rooms.size, sessions: sessions.size }),
  };
}
