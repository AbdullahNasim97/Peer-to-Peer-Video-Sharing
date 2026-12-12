import express from 'express';
import { generateRoomName } from '../utils/nameGenerator.js';
export const router = express.Router();

/**
 * server/routes/signaling.js
 * 
 * Handles all real-time signaling for WebRTC peer discovery, room management,
 * and lobby persistence.
 */

// State management
const rooms = new Map(); // roomId -> room object
const users = new Map(); // socket.id -> user record
const persistentUsers = new Map(); // fingerprint -> user record
const offlineTimeouts = new Map(); // fingerprint -> setTimeout ID

// Lobby chat history
const lobbyMessages = [];
const LOBBY_CHAT_LIMIT = 200;

// Configuration
const OFFLINE_GRACE_PERIOD = 60000; // 60 seconds
const STALE_ROOM_CHECK_INTERVAL = 300000; // 5 minutes
const ROOM_ID_REGEX = /[^a-zA-Z0-9\s_-]/g; // Allow spaces now

/**
 * Basic HTML escaping to prevent XSS.
 */
function escapeHtml(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Verify that the source and target sockets are in the same room.
 * Essential for preventing cross-room signaling leaks.
 */
function verifySameRoom(socket, targetId) {
  const user = users.get(socket.id);
  const targetUser = users.get(targetId);
  return user && targetUser && user.roomId === targetUser.roomId && user.roomId !== null;
}

/**
 * Periodically clean up rooms that have no active participants for a long time.
 */
setInterval(() => {
  const now = Date.now();
  for (const [roomId, room] of rooms.entries()) {
    // Only cleanup rooms that have been completely empty for a while
    const anyParticipants = room.participants.length > 0;
    const isVeryOld = now - room.createdAt > 3600000; // 1 hour safety cap
    
    if (!anyParticipants && isVeryOld) {
      console.log(`[Cleanup] Removing stale empty room: ${roomId}`);
      rooms.delete(roomId);
    }
  }
}, STALE_ROOM_CHECK_INTERVAL);

export function registerSignalingHandlers(socket, io) {
  const socketIdShort = socket.id.slice(0, 6);
  console.log(`[Signaling] Client connected: ${socketIdShort}`);

  // Initialize with temporary record
  users.set(socket.id, { 
    id: socket.id, 
    name: 'Anonymous', 
    roomId: null, 
    fingerprint: null, 
    status: 'online',
    connectedAt: Date.now() 
  });

  // Notify client of their initial state and lobby history
  socket.emit('lobby-chat-history', lobbyMessages);
  broadcastLobbyState(io);

  // ── Session Management ─────────────────────────────────────────────────────

  socket.on('set-name', (data) => {
    const user = users.get(socket.id);
    if (!user || !data) return;

    const { name, fingerprint } = data;
    const cleanName = escapeHtml((name || '').toString().trim().slice(0, 20)) || 'Anonymous';
    
    if (fingerprint) {
      // Clear any pending removal for this fingerprint
      if (offlineTimeouts.has(fingerprint)) {
        clearTimeout(offlineTimeouts.get(fingerprint));
        offlineTimeouts.delete(fingerprint);
      }

      // Check for persistent record to allow reconnection
      let pUser = persistentUsers.get(fingerprint);
      if (pUser) {
        const oldId = pUser.id;
        if (oldId && oldId !== socket.id) {
          users.delete(oldId); // Clean up stale socket reference
        }
        
        // Re-associate this socket with the persistent user
        pUser.id = socket.id;
        pUser.name = cleanName;
        pUser.fingerprint = fingerprint;
        pUser.status = 'online';
        users.set(socket.id, pUser);
        
        // Restore room state if they were in one
        if (pUser.roomId && rooms.has(pUser.roomId)) {
           socket.join(pUser.roomId);
           const room = rooms.get(pUser.roomId);

           // Update room ownership/broadcasting references if they were the host/broadcaster
           if (room.hostId === oldId || room.hostId === socket.id) {
             room.hostId = socket.id;
             console.log(`[Signaling] Restored Host ownership for ${socketIdShort} in ${pUser.roomId}`);
           }
           if (room.broadcasterId === oldId || room.broadcasterId === socket.id) {
             room.broadcasterId = socket.id;
           }

           const pIdx = room.participants.findIndex(p => (fingerprint && p.fingerprint === fingerprint) || p.id === oldId);
           if (pIdx !== -1) {
             room.participants[pIdx].id = socket.id;
             room.participants[pIdx].name = cleanName;
             room.participants[pIdx].status = 'online';
             if (room.hostId === socket.id) {
               room.participants[pIdx].isHost = true;
             }
           } else {
             room.participants.push({
               id: socket.id,
               name: cleanName,
               fingerprint: fingerprint,
               isHost: room.hostId === socket.id,
               micEnabled: true,
               isMutedByHost: false,
               status: 'online'
             });
           }
           
           socket.emit('room-joined', { 
             roomId: pUser.roomId, 
             isHost: room.hostId === socket.id, 
             roomState: sanitizeRoom(room) 
           });
           socket.emit('chat-history', room.messages);
           
           // Notify others that the user is back online
           io.to(pUser.roomId).emit('room-state-update', sanitizeRoom(room));
        }
      } else {
        user.name = cleanName;
        user.fingerprint = fingerprint;
        persistentUsers.set(fingerprint, user);
      }
    } else {
      user.name = cleanName;
    }

    broadcastLobbyState(io);
  });

  // ── Room Management ────────────────────────────────────────────────────────

  socket.on('create-room', ({ roomId, password }) => {
    let cleanRoomId = (roomId || '').toString().trim().replace(ROOM_ID_REGEX, '');
    
    // Fallback for empty room name after cleaning
    if (!cleanRoomId) {
       cleanRoomId = generateRoomName().replace(ROOM_ID_REGEX, '');
    }
    if (rooms.has(cleanRoomId)) return socket.emit('error', { message: 'Room already exists' });

    const user = users.get(socket.id);
    const room = {
      id: cleanRoomId,
      password,
      hostId: socket.id,
      participants: [{ 
        id: socket.id, 
        name: user.name, 
        fingerprint: user.fingerprint,
        isHost: true, 
        micEnabled: true, 
        isMutedByHost: false,
        status: 'online'
      }],
      settings: {
        allowMic: true,
        allowChatLinks: true,
        isLocked: !!password
      },
      messages: [],
      bans: new Map(), // fingerprint -> expiry
      broadcasterId: null,
      isBroadcasting: false,
      createdAt: Date.now()
    };

    rooms.set(cleanRoomId, room);
    user.roomId = cleanRoomId;
    if (user.fingerprint) {
      const pUser = persistentUsers.get(user.fingerprint);
      if (pUser) pUser.roomId = cleanRoomId;
    }
    socket.join(cleanRoomId);

    socket.emit('room-joined', { roomId: cleanRoomId, isHost: true, roomState: sanitizeRoom(room) });
    broadcastLobbyState(io);
    console.log(`[Signaling] Room created: ${cleanRoomId} by ${socketIdShort}`);
  });

  socket.on('join-room', ({ roomId, password }) => {
    const room = rooms.get(roomId);
    if (!room) return socket.emit('error', { message: 'Room not found' });

    const user = users.get(socket.id);
    if (!user) return;

    // Check ban status via fingerprint
    const banExpiry = user.fingerprint ? room.bans.get(user.fingerprint) : null;
    if (banExpiry && banExpiry > Date.now()) {
      return socket.emit('banned', { expiry: banExpiry });
    }

    if (room.password && room.password !== password) {
      return socket.emit('error', { message: 'Incorrect password' });
    }

    user.roomId = roomId;
    if (user.fingerprint) {
      const pUser = persistentUsers.get(user.fingerprint);
      if (pUser) pUser.roomId = roomId;
    }
    socket.join(roomId);

    const existingIdx = room.participants.findIndex(p => (user.fingerprint && p.fingerprint === user.fingerprint) || p.id === socket.id);
    let isOriginalHost = (room.hostId === socket.id);
    if (existingIdx !== -1) {
      room.participants[existingIdx].id = socket.id;
      room.participants[existingIdx].name = user.name;
      room.participants[existingIdx].status = 'online';
      if (room.participants[existingIdx].isHost || room.hostId === socket.id) {
        room.hostId = socket.id;
        room.participants[existingIdx].isHost = true;
        isOriginalHost = true;
      }
    } else {
      if (isOriginalHost) {
        room.hostId = socket.id;
      }
      room.participants.push({ 
        id: socket.id, 
        name: user.name, 
        fingerprint: user.fingerprint,
        isHost: isOriginalHost, 
        micEnabled: true, 
        isMutedByHost: false,
        status: 'online'
      });
    }

    socket.emit('room-joined', { roomId, isHost: isOriginalHost, roomState: sanitizeRoom(room) });
    socket.emit('chat-history', room.messages);
    io.to(roomId).emit('room-state-update', sanitizeRoom(room));
    broadcastLobbyState(io);
    console.log(`[Signaling] ${socketIdShort} joined room: ${roomId}`);
  });

  socket.on('leave-room', () => {
    handleLeaveRoom(socket, io, true);
  });

  // ── WebRTC Signaling ───────────────────────────────────────────────────────

  socket.on('offer', ({ offer, to }) => {
    if (verifySameRoom(socket, to)) {
      socket.to(to).emit('offer', { from: socket.id, offer });
    }
  });

  socket.on('answer', ({ answer, to }) => {
    if (verifySameRoom(socket, to)) {
      socket.to(to).emit('answer', { from: socket.id, answer });
    }
  });

  socket.on('candidate', ({ candidate, to }) => {
    if (verifySameRoom(socket, to)) {
      socket.to(to).emit('candidate', { from: socket.id, candidate });
    }
  });

  socket.on('broadcast-state', (isBroadcasting) => {
    const user = users.get(socket.id);
    if (!user) return;
    const room = rooms.get(user.roomId);
    if (room) {
      room.isBroadcasting = isBroadcasting;
      room.broadcasterId = isBroadcasting ? socket.id : null;
      io.to(room.id).emit('room-state-update', sanitizeRoom(room));
      broadcastLobbyState(io);
      console.log(`[Signaling] Broadcast state in ${room.id} → ${isBroadcasting} (by ${socket.id.slice(0, 6)})`);
    }
  });

  // ── Messaging ─────────────────────────────────────────────────────────────

  socket.on('chat-message', (data) => {
    const user = users.get(socket.id);
    if (user && user.roomId) {
      const room = rooms.get(user.roomId);
      if (!room || !data) return;

      const rawText = (data.text || '').toString().trim();
      if (!rawText) return; // Prevent empty messages
      
      const text = rawText.slice(0, 500);

      const msg = {
        from: (data.from || user.name).toString().slice(0, 50),
        text,
        timestamp: Date.now(),
        fromId: socket.id,
      };

      room.messages.push(msg);
      if (room.messages.length > 200) room.messages.shift();
      io.to(room.id).emit('chat-message', msg);
    }
  });

  socket.on('lobby-chat-message', (data) => {
    const user = users.get(socket.id);
    if (!user || !data) return;
    
    const rawText = (data.text || '').toString().trim();
    if (!rawText) return;

    const text = rawText.slice(0, 500);

    const msg = {
      from: user.name,
      text,
      timestamp: Date.now(),
      fromId: socket.id
    };

    lobbyMessages.push(msg);
    if (lobbyMessages.length > LOBBY_CHAT_LIMIT) lobbyMessages.shift();
    io.emit('lobby-chat-message', msg);
  });

  // ── Admin Actions ─────────────────────────────────────────────────────────

  socket.on('kick-user', (targetId) => {
    const user = users.get(socket.id);
    if (!user) return;
    const room = rooms.get(user.roomId);
    if (room && room.hostId === socket.id) {
      const targetSocket = io.sockets.sockets.get(targetId);
      if (targetSocket) {
        targetSocket.emit('kicked');
        handleLeaveRoom(targetSocket, io, true);
        console.log(`[Signaling] ${socketIdShort} kicked ${targetId.slice(0,6)} from ${room.id}`);
      }
    }
  });

  socket.on('ban-user', ({ targetId, durationMinutes }) => {
    const user = users.get(socket.id);
    if (!user) return;
    const room = rooms.get(user.roomId);
    if (room && room.hostId === socket.id) {
       const targetUser = users.get(targetId);
       if (!targetUser || !targetUser.fingerprint) return;
       const expiry = Date.now() + durationMinutes * 60000;
       room.bans.set(targetUser.fingerprint, expiry);
       const targetSocket = io.sockets.sockets.get(targetId);
       if (targetSocket) {
         targetSocket.emit('banned', { expiry });
         handleLeaveRoom(targetSocket, io, true);
       }
    }
  });

  socket.on('update-room-settings', (newSettings) => {
    const user = users.get(socket.id);
    if (!user) return;
    const room = rooms.get(user.roomId);
    if (room && room.hostId === socket.id) {
      room.settings = { ...room.settings, ...newSettings };
      io.to(room.id).emit('room-state-update', sanitizeRoom(room));
      broadcastLobbyState(io);
    }
  });

  socket.on('invite-user', (targetId) => {
    const user = users.get(socket.id);
    if (!user) return;
    const room = rooms.get(user.roomId);
    if (room && room.hostId === socket.id) {
      io.to(targetId).emit('invite-received', {
        from: user.name,
        roomId: room.id,
        hasPassword: !!room.password
      });
    }
  });

  socket.on('mute-user', ({ targetId, muted }) => {
    const user = users.get(socket.id);
    if (!user) return;
    const room = rooms.get(user.roomId);
    if (!room || room.hostId !== socket.id) return;

    const participant = room.participants.find(p => p.id === targetId);
    if (participant) {
      participant.isMutedByHost = muted;
      io.to(targetId).emit('host-muted', { muted });
      io.to(room.id).emit('room-state-update', sanitizeRoom(room));
    }
  });

  socket.on('toggle-mic', (enabled) => {
    const user = users.get(socket.id);
    if (!user || !user.roomId) return;
    const room = rooms.get(user.roomId);
    if (!room) return;
    const participant = room.participants.find(p => p.id === socket.id);
    if (participant) {
      participant.micEnabled = !!enabled;
      io.to(room.id).emit('room-state-update', sanitizeRoom(room));
    }
  });

  // ── Disconnection ────────────────────────────────────────────────────────

  socket.on('disconnect', (reason) => {
    const user = users.get(socket.id);
    console.log(`[Signaling] Client disconnected: ${socketIdShort} (${reason})`);

    if (user) {
      user.status = 'offline';
      if (user.roomId && rooms.has(user.roomId)) {
        const room = rooms.get(user.roomId);
        const p = room.participants.find(pt => pt.id === socket.id);
        if (p) p.status = 'offline';
        io.to(user.roomId).emit('room-state-update', sanitizeRoom(room));
      }

      if (user.fingerprint) {
        // Start grace period for re-connection
        const timeout = setTimeout(() => {
          console.log(`[Signaling] Grace period expired for ${user.name} (${user.fingerprint.slice(0,8)})`);
          handleLeaveRoom(socket, io, true);
          persistentUsers.delete(user.fingerprint);
          offlineTimeouts.delete(user.fingerprint);
          users.delete(socket.id);
          broadcastLobbyState(io);
        }, OFFLINE_GRACE_PERIOD);
        offlineTimeouts.set(user.fingerprint, timeout);
      } else {
        handleLeaveRoom(socket, io, true);
        users.delete(socket.id);
        broadcastLobbyState(io);
      }
    }
  });
}

function handleLeaveRoom(socket, io, force = false) {
  const user = users.get(socket.id);
  if (!user || !user.roomId) return;
  const roomId = user.roomId;
  const room = rooms.get(roomId);
  if (!room) return;

  if (force || !user.fingerprint) {
    if (user.fingerprint) {
      const pUser = persistentUsers.get(user.fingerprint);
      if (pUser) pUser.roomId = null;
    }
    room.participants = room.participants.filter((p) => {
      if (user.fingerprint && p.fingerprint) return p.fingerprint !== user.fingerprint;
      return p.id !== socket.id;
    });
    user.roomId = null;
    socket.leave(roomId);

    if (room.hostId === socket.id) {
      console.log(`[Signaling] Host left, closing room: ${roomId}`);
      io.to(roomId).emit('room-closed');
      rooms.delete(roomId);
      broadcastLobbyState(io);
    } else {
      if (room.broadcasterId === socket.id) {
        room.isBroadcasting = false;
        room.broadcasterId = null;
      }
      io.to(roomId).emit('room-state-update', sanitizeRoom(room));
    }
  }
}

function broadcastLobbyState(io) {
  const state = {
    rooms: Array.from(rooms.values()).map(r => sanitizeRoom(r, true)),
    onlineUsers: Array.from(persistentUsers.values())
      .filter(u => u.status === 'online')
      .map(u => ({ id: u.id, name: u.name, status: u.status, roomId: u.roomId }))
  };
  io.emit('lobby-state', state);
}

function sanitizeRoom(room, publicOnly = false) {
  const base = {
    id: room.id,
    participantsCount: room.participants.length,
    isLocked: !!room.password,
    isBroadcasting: room.isBroadcasting,
    broadcasterId: room.broadcasterId
  };
  if (publicOnly) return base;
  return {
    ...base,
    hostId: room.hostId,
    participants: room.participants,
    settings: room.settings
  };
}
