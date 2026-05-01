<<<<<<< HEAD
# 📽️ Peer-to-Peer Advanced Room System

A high-performance, low-latency screen-sharing and multi-party audio communication platform designed for local area networks (LAN). This application allows devices on the same network to discover rooms, share screens at high fidelity, and engage in high-quality voice chats—all powered by **WebRTC** and **Socket.io**.

![Aesthetics](https://img.shields.io/badge/Aesthetics-Premium-blueviolet?style=flat-square)
![Stack](https://img.shields.io/badge/Stack-React%20%7C%20TS%20%7C%20WebRTC-blue?style=flat-square)

---

## ✨ Key Features

### 🏢 The Room System (New)
Instead of simple 1-to-1 sharing, the application now features a robust **Room-based architecture**:
- **Lobby Experience**: Discover all active rooms on the local network in real-time.
- **Private Sessions**: Secure your rooms with passwords.
- **Invite System**: Send invitations to users currently in the lobby to join your session.

### 🎙️ Multi-Party Audio Mesh
- **Bilateral Communication**: Every participant in a room is connected via a P2P audio mesh.
- **Hi-Fi Audio**: 48kHz Opus codec with echo cancellation and noise suppression for crystal-clear voice chat.
- **Dynamic Muting**: Individual and host-controlled mute states.

### 🛡️ Host Administration
Hosts have full control over their rooms with professional-grade moderator tools:
- **Kick participants**: Remove disruptive users instantly.
- **Timed Bans**: Impose bans (up to 60 minutes) with a real-time countdown for the banned user.
- **Audio Control**: Mute any participant remotely or toggle global microphone permissions.
- **Auto-Cleanup**: Rooms automatically close when the host leaves, preventing ghost sessions.

### 🚀 High-Performance Screen Sharing
- **Resolutions**: Support for 480p, 720p (HD), and 1080p (FHD).
- **Adaptive Bitrate**: Low-latency motion optimization.
- **Zero Configuration**: LAN auto-discovery ensures you don't need to manually type IP addresses.

---

## 🛠️ Technology Stack

- **Frontend**: React 18, TypeScript, Vite.
- **Architecture**: **Modular React Context System**
  - `SignalingContext`: Centralized Socket.io management.
  - `RoomContext`: Encapsulated room state and logic.
  - Specialized hooks for Media (`useLocalMedia`) and Mesh networking (`useMeshNetwork`).
- **Styling**: Vanilla CSS (Premium Glassmorphism Design).
- **Security**: 
  - Server-side input sanitization and length limiting.
  - Secure room isolation via Socket.io rooms.
  - Password-protected sessions.
- **Communication**: 
  - **Socket.io**: Real-time signaling and lobby management.
  - **WebRTC**: Peer-to-Peer data channels and media streams (Video/Audio).
- **Backend**: Node.js, Express (Signaling Server).

---

## 🚦 Getting Started

### 📦 Installation

1. **Clone the repository**:
   ```bash
   git clone <repo-url>
   cd peer-to-peer-video-sharing
   ```

=======
# 📽️ Peer-to-Peer Screen Caster

A high-fidelity, ultra-low-latency screen sharing application designed for local area networks (LAN). Stream your screen directly from device to device without relying on an internet connection, utilizing the power of **WebRTC** and **Socket.io**.

![Stack](https://img.shields.io/badge/Stack-React%20%7C%20TS%20%7C%20WebRTC-blue?style=flat-square)
![Performance](https://img.shields.io/badge/Latency-Ultra--Low-green?style=flat-square)

---

## 🚀 Key Features

- **High-Fidelity Streaming**: Optimized for gaming and productivity with support for 720p HD and 1080p FHD at 60 FPS.
- **Ultra-Low Latency**: Uses WebRTC for direct peer-to-peer data transmission, ensuring minimal delay even at high bitrates (up to 12 Mbps).
- **LAN Auto-Discovery**: Automatically detects the host's server IP on your local network, eliminating manual configuration.
- **Real-Time Chat**: Integrated chat system for seamless communication between the host and viewers.
- **Dynamic Stats**: Monitor stream health with real-time bitrate and FPS tracking.
- **Privacy Mode**: Quickly toggle your video stream on/off while maintaining the connection.

---

## 🛠️ Technology Stack

- **Core**: React 18, TypeScript, Vite.
- **Signaling**: Socket.io for initial handshake and presence tracking.
- **Streaming**: WebRTC (RTCPeerConnection) for direct P2P video delivery.
- **Styling**: Vanilla CSS with a modern Glassmorphism design system.
- **Backend**: Node.js & Express signaling server.

---

## 🚦 Getting Started

### 📦 Installation

1. **Clone the repository**:
   ```bash
   git clone <repo-url>
   cd peer-to-peer-video-sharing
   ```

>>>>>>> 2cfd50e9dde69fa342231c48291c1928aff6c255
2. **Install dependencies**:
   ```bash
   npm install
   cd server
   npm install
   ```

<<<<<<< HEAD
### 🖥️ Running Locally
=======
### 🖥️ Running the Application
>>>>>>> 2cfd50e9dde69fa342231c48291c1928aff6c255

1. **Start the Signaling Server**:
   ```bash
   # From the server directory
   npm run start
   ```

2. **Start the Frontend**:
   ```bash
   # From the root directory
   npm run dev
   ```

3. **Access the App**:
<<<<<<< HEAD
   Open the provided local URL (e.g., `http://192.168.x.x:5173`) on any device on the same Wi-Fi/Ethernet network.
=======
   Open the application in your browser. The host starts the broadcast, and viewers on the same network join using the auto-detected server address.
>>>>>>> 2cfd50e9dde69fa342231c48291c1928aff6c255

---

## 📖 How to Use

<<<<<<< HEAD
1. **Identify**: Enter your name on the landing page to enter the **Lobby**.
2. **Join/Create**: Join an existing room from the list or create your own with a name and optional password.
3. **Collaborate**: 
   - Toggle your **Microphone** to talk to others.
   - If you are the host, click **Share Screen** to broadcast to everyone in the room.
4. **Moderate**: As a host, use the sidebar list to invite users or manage participants (Mute/Kick/Ban).

---

## 🐞 Bug Fixes & Optimizations
- **Fixed Broadcast Detection**: Viewers now reliably detect when a host stops and restarts a broadcast without needing to refresh the page.
- **Audio Mesh Stability**: Optimized peer connection lifecycle to prevent audio drops in larger groups.
- **Memory Management**: Automatic cleanup of dead peer connections and room states.

---

Developed with ❤️ for high-fidelity local collaboration.
=======
1. **Host**: Select "Host", choose your preferred resolution and FPS, and click "Start Broadcast".
2. **Viewer**: Select "Viewer", enter your name, and connect to the host's stream.
3. **Collaborate**: Use the chat panel to communicate and the stats panel to monitor connection quality.

---

### Legacy Implementation Focus
This version focuses on a clean **Host-to-Viewer** direct P2P model, providing the highest possible video throughput for local network activity.

---
Developed for high-fidelity local collaboration.
>>>>>>> 2cfd50e9dde69fa342231c48291c1928aff6c255
