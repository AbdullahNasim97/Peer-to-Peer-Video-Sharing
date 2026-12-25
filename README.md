# 📽️ Nearcast (formerly Fluxcast, originally Bridgelet)

A high-performance, ultra-low-latency screen-sharing and multi-party audio collaboration platform designed for local area networks (LAN) and air-gapped environments. Stream screens at 60 FPS, discover nearby rooms without cloud servers, and communicate over a local WebRTC audio mesh.

![Stack](https://img.shields.io/badge/Stack-React%2019%20%7C%20TS%20%7C%20WebRTC%20%7C%20Electron-blue?style=flat-square)
![Latency](https://img.shields.io/badge/Latency-Ultra--Low%20(<50ms%20LAN)-emerald?style=flat-square)
![Network](https://img.shields.io/badge/Network-Zero--Cloud%20LAN-violet?style=flat-square)

---

## 📚 Project Documentation

Complete technical and architectural documentation is maintained in the [`documentation/`](./documentation/) directory:

- **[System Architecture](./documentation/system_architecture.md)**: Signaling server, WebRTC mesh lifecycle, ICE negotiation, and Electron bridge.
- **[Product Requirements & Status](./documentation/requirements.md)**: Functional and non-functional requirements compliance matrix.
- **[Naming & Branding Proposal](./documentation/project_naming.md)**: Brand strategy and identity candidates.

---

## ✨ Key Capabilities

### 🏢 Real-Time Room & Lobby System
- **Lobby Experience**: Auto-discover active broadcast rooms on the local network in real-time.
- **Private Sessions**: Secure rooms with passwords.
- **Invite System**: Send invitations to users active in the lobby.

### 🎙️ Multi-Party Audio Mesh
- **Bilateral P2P Communication**: Every participant in a room connects via a direct WebRTC audio mesh.
- **Hi-Fi Voice**: 48kHz Opus codec with echo cancellation and noise suppression.
- **Host Moderation**: Global microphone permissions and remote muting.

### 🚀 High-Fidelity Screen Sharing
- **Resolutions & Framerates**: 480p, 720p (HD), 1080p (FHD) at 15, 30, and 60 FPS.
- **Hardware Acceleration**: Automatic NVENC/hardware encoder detection.
- **Zero Configuration**: LAN auto-discovery with QR code pairing for instant mobile connection.

### 👥 Larger Rooms
- With up to three viewers the picture goes directly to each of them. From the fourth on, the host sends one copy to the server, which passes it on without re-encoding.

### 🎬 OBS Input
- In your room, choose **Use OBS** and copy the address and key into OBS (Settings > Stream > Service: WHIP).

### 🔎 Finding Computers
- The phone app searches the Wi-Fi for computers running Nearcast (TCP port 3002). Computers list each other in the lobby (UDP port 3003).

### 💻 Native Desktop Integration (Electron)
- Window-specific and full-monitor desktop capturing with system loopback audio.

---

## 🛠️ Technology Stack

- **Frontend**: React 19, TypeScript, Vite.
- **Desktop Runtime**: Electron.
- **Backend / Signaling**: Node.js, Express, Socket.io (self-signed HTTPS).
- **Media Pipeline**: WebRTC (`RTCPeerConnection`, `getDisplayMedia`, `getUserMedia`).

---

## 🚦 Getting Started

### 📦 Installation

```bash
# Clone the repository
git clone <repo-url>
cd peer-to-peer-video-sharing

# Install dependencies (one install covers the web app, server and Electron)
npm install
```

### 🖥️ Running the Application

```bash
# Development: signaling server + Vite dev server with hot reload
npm run start-all

# Production-style: build once, then the server serves the app itself
npm run build
npm run server        # https://<IP>:3001 and http://<IP>:3002

# Desktop app (Electron), development
npm run electron:dev

# Desktop app for Windows: writes "dist-electron/Nearcast <version>.exe".
# It runs its own server; do not start `npm run server` as well.
npm run electron:build

# Desktop app for Linux (run this on Linux): writes an AppImage
npm run build && npx electron-builder --linux AppImage
```

GitHub Actions also builds the Linux app on every push; the file is under
"Artifacts" on the run's page.

If `electron:build` stops with "Cannot create symbolic link", turn on Windows
Developer Mode (Settings > For developers) or run it once as administrator.
electron-builder needs that to unpack its tools.

### ✅ Tests

```bash
npm test               # server and settings
npm run test:e2e       # two browser tabs with a real WebRTC share (needs npm run build)
npm run test:relay     # many viewers and OBS input
npm run test:phone     # the phone app's connection code against the web app
npm run test:desktop   # the packaged Windows or Linux app with a real screen share
```

Ports can be changed with `PORT` (HTTPS) and `HTTP_PORT`. Phones need the **https** address if they want to use the microphone; browsers only allow the mic on secure pages.

Open the provided local URL on any device connected to the same Wi-Fi network or hotspot.
