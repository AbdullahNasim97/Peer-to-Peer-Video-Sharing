/**
 * Registers all Socket.io signaling event handlers for a single connection.
 *
 * Responsibilities:
 *  - Server discovery (server-info)
 *  - Host registration and viewer approval
 *  - WebRTC offer / answer / ICE relay
 *  - Chat message relay
 *
 * @param {import('socket.io').Socket} socket - The connected socket
 * @param {import('socket.io').Server} io     - The Socket.io server instance
 * @param {string} hostIP                     - Pre-computed local IP to advertise
 */
export function registerSignalingHandlers(socket, io, hostIP) {
  console.log('[Signaling] Client connected:', socket.id);

  // Immediately tell the client which IP the server is on (for QR pairing)
  socket.emit('server-info', { hostIP });

  // ── Discovery ────────────────────────────────────────────────────────────

  socket.on('register-host', () => {
    console.log('[Signaling] Host registered:', socket.id);
    socket.join('host-room');
  });

  socket.on('request-stream', (data) => {
    const name = data?.name || 'Unknown Device';
    console.log('[Signaling] Viewer requested stream:', socket.id, '| Name:', name);
    socket.to('host-room').emit('viewer-requested', {
      viewerId: socket.id,
      name,
    });
  });

  // ── WebRTC Relay ─────────────────────────────────────────────────────────

  socket.on('offer', (data) => {
    io.to(data.to).emit('offer', { offer: data.offer, from: socket.id });
  });

  socket.on('answer', (data) => {
    io.to(data.to).emit('answer', { answer: data.answer, from: socket.id });
  });

  socket.on('candidate', (data) => {
    io.to(data.to).emit('candidate', { candidate: data.candidate, from: socket.id });
  });

  socket.on('approve-viewer', (data) => {
    io.to(data.viewerId).emit('stream-approved', { hostId: socket.id });
  });

  // ── Chat ─────────────────────────────────────────────────────────────────

  socket.on('chat-message', (data) => {
    socket.broadcast.emit('chat-message', {
      from: data.from || 'Anonymous',
      text: data.text,
      timestamp: Date.now(),
    });
  });

  // ── Cleanup ──────────────────────────────────────────────────────────────

  socket.on('disconnect', () => {
    console.log('[Signaling] Client disconnected:', socket.id);
    // Notify the host so it can close the dead RTCPeerConnection
    socket.to('host-room').emit('viewer-left', { viewerId: socket.id });
  });
}
