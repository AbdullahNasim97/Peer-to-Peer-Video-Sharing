# System Architecture & Technical Specifications

## 1. High-Level System Overview

The application (internally known as **Bridgelet**) is a hybrid Web/Desktop peer-to-peer screen sharing and real-time collaboration application designed primarily for Local Area Networks (LAN) and low-latency environments.

The architecture combines:
1. **Centralized Signaling & Presence Server**: Node.js + Express + Socket.io (with self-signed HTTPS certificate generation).
2. **Decentralized Peer-to-Peer Media Delivery**: WebRTC mesh (`RTCPeerConnection`) direct device-to-device streaming for video and audio.
3. **Frontend Application**: React 19 + TypeScript + Vite, using a layered React Context architecture.
4. **Desktop Shell**: Electron runtime providing native screen capture capabilities via `desktopCapturer` and IPC bridges.

```
                    ┌──────────────────────────────────────┐
                    │      Node.js Signaling Server        │
                    │      (Port 3001, HTTPS/WSS)          │
                    │  - Room & Lobby State Management     │
                    │  - SDP Offer / Answer Relaying       │
                    │  - ICE Candidate Exchange            │
                    │  - Persistent User Fingerprints      │
                    └──────────────────┬───────────────────┘
                                       │
                     WebSockets (Signaling & Presence)
                                       │
             ┌─────────────────────────┴─────────────────────────┐
             │                                                   │
             ▼                                                   ▼
┌─────────────────────────┐       Direct P2P WebRTC       ┌─────────────────────────┐
│     Host / Broadcaster  │◄─────────────────────────────►│     Viewer Peer         │
│   (Desktop or Browser)  │   - H.264 / VP8 / AV1 Video   │  (Desktop, Mobile, Web) │
│ - Screen capture        │   - 48kHz Opus Audio Mesh     │ - Video rendering       │
│ - Audio mesh            │   - Direct data/media channel │ - Bi-directional mic    │
└─────────────────────────┘                               └─────────────────────────┘
```

---

## 2. Component Subsystems

### 2.1 Signaling Backend (`server/`)
- **`server/index.js`**:
  - Initializes HTTPS server using dynamically generated or cached self-signed SSL certificates (`selfsigned` package).
  - Dynamically binds to `0.0.0.0:3001` and scans all local network interfaces (Wi-Fi, Ethernet, virtual adapters) using Node's `os.networkInterfaces()`.
  - Serves `/api/network-info` returning available IPv4 addresses and port configuration to aid in LAN QR code generation.
  - Mounts Socket.io on top of the HTTPS server with short ping timeouts (`pingTimeout: 10000`, `pingInterval: 5000`) to detect drops rapidly.
- **`server/routes/signaling.js`**:
  - In-memory state tracking:
    - `rooms`: Map of `roomId` to room metadata (host, participants, settings, ban list, broadcast state).
    - `users`: Map of `socket.id` to active socket sessions.
    - `persistentUsers`: Map of client `fingerprint` (UUID stored in client's `localStorage`) to session state.
    - `offlineTimeouts`: Grace period timers (`OFFLINE_GRACE_PERIOD = 60s`) allowing clients to reconnect across temporary Wi-Fi blips without losing host privileges or room membership.
  - Periodic cleanup: Every 5 minutes, empties stale rooms that have had zero participants for more than 1 hour.
  - Admin operations: Kick, timed ban (tracked via fingerprint), remote mute, room password verification.

### 2.2 Frontend State & Networking (`src/`)

#### A. Context Layer
1. **`SignalingContext`** (`src/context/SignalingContext.tsx`):
   - Maintains the persistent Socket.io connection to the signaling server.
   - Generates or restores client `bridgelet_fp` from `localStorage`.
   - Manages global lobby room lists, online users, incoming session invitations, and universal lobby chat history.
2. **`RoomContext`** (`src/context/RoomContext.tsx`):
   - Manages active session state (`roomState`), role detection (`isHost`), and participant lists.
   - Orchestrates screen capture, microphone acquisition, and mesh synchronization.
   - Manages an HTMLAudioElement pool (`audioPoolRef`) for smooth mixing and playback of remote peer audio streams.
3. **`NotificationContext`** (`src/context/NotificationContext.tsx`):
   - Global toast notifications for room events (joins, kicks, bans, connection errors).

#### B. WebRTC Mesh & Peer Management
- **`PeerManager`** (`src/lib/peerManager.ts`):
  - Encapsulates individual `RTCPeerConnection` instances in a dictionary keyed by peer ID.
  - Implements **Perfect Negotiation** pattern:
    - Sockets are ranked lexicographically (`isPolite = socket.id > peerId`).
    - The "polite" peer rolls back when collisions occur; the "impolite" peer ignores colliding offers.
  - Transceiver management: Adds video/audio tracks and applies codec sorting (`sortCodecs`) and encoding parameters (`maxBitrate: 8_000_000`, `priority: 'high'`).
  - Candidate queuing: Buffers ICE candidates arriving before remote description is set, flushing them immediately upon `setRemoteDescription`.
  - ICE restart hooks triggered on `failed` connection states.
- **`useMeshNetwork`** (`src/hooks/useMeshNetwork.ts`):
  - Bridges React lifecycle with `PeerManager`.
  - Tracks `syncMesh` debounced at 200ms when room participant roster changes.
  - Broadcasts video tracks when host begins screen capture via `broadcastVideo`.

#### C. Local Media Capture
- **`useLocalMedia`** (`src/hooks/useLocalMedia.ts`):
  - Handles `navigator.mediaDevices.getUserMedia` for high-quality audio (48kHz, echo cancellation).
  - Handles `navigator.mediaDevices.getDisplayMedia` for web screen sharing with 60fps/1080p constraints.
  - Delegates to native Electron picker if available.

### 2.3 Desktop Shell (`electron/`)
- **`electron/main.cjs`**:
  - Enforces `singleInstanceLock` to prevent port collisions on `3001`.
  - In production packages, automatically launches the bundled background signaling server (`server/index.js`).
  - Bypasses certificate errors (`--ignore-certificate-errors`) for internal self-signed HTTPS.
  - Implements `session.defaultSession.setDisplayMediaRequestHandler` and IPC channel `get-desktop-sources` to capture individual OS windows and monitors with audio loopback.
- **`electron/preload.cjs`**:
  - Exposes secure `window.electron` bridge with `getSources` and `selectSource`.

---

## 3. WebRTC Negotiation Flow

```
Peer A (Host)                                Signaling Server                       Peer B (Viewer)
      │                                             │                                      │
      │── 1. Create Room (Socket.emit) ────────────►│                                      │
      │◄── 2. Room Joined (isHost: true) ───────────│                                      │
      │                                             │◄── 3. Join Room (Socket.emit) ───────│
      │                                             │─── 4. Room Joined (isHost: false) ──►│
      │◄── 5. Room State Update (Peer B joined) ────│─── 6. Room State Update ────────────►│
      │                                             │                                      │
      │── 7. syncMesh triggers new PeerConnection ──│                                      │
      │── 8. PC Negotiation Needed (Offer) ────────►│─── 9. Relay Offer ──────────────────►│
      │                                             │◄── 10. PC Remote Desc + Answer ──────│
      │◄── 11. Relay Answer ────────────────────────│                                      │
      │                                             │                                      │
      │── 12. ICE Candidates ──────────────────────►│─── 13. Relay ICE Candidates ────────►│
      │◄── 14. Relay ICE Candidates ────────────────│◄── 15. ICE Candidates ───────────────│
      │                                             │                                      │
      │══════════════════ 16. DIRECT P2P WEBRTC CONNECTION ESTABLISHED ════════════════════│
      │══════════════════ 17. Bidirectional Audio + Unidirectional Video ══════════════════│
```

---

## 4. Security & Network Considerations
1. **Self-Signed Certificates**: Required because browsers restrict `getDisplayMedia` and WebRTC features to secure contexts (`https://` or `localhost`).
2. **Network Autodiscovery**: Server scans host interfaces and returns IPv4 options for QR code pairing.
3. **Fingerprinting**: Random UUID saved in client `localStorage` allows reconnects within a 60-second grace window without resetting host ownership.
