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

2. **Install dependencies**:
   ```bash
   npm install
   cd server
   npm install
   ```

### 🖥️ Running the Application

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
   Open the application in your browser. The host starts the broadcast, and viewers on the same network join using the auto-detected server address.

---

## 📖 How to Use

1. **Host**: Select "Host", choose your preferred resolution and FPS, and click "Start Broadcast".
2. **Viewer**: Select "Viewer", enter your name, and connect to the host's stream.
3. **Collaborate**: Use the chat panel to communicate and the stats panel to monitor connection quality.

---

### Legacy Implementation Focus
This version focuses on a clean **Host-to-Viewer** direct P2P model, providing the highest possible video throughput for local network activity.

---
Developed for high-fidelity local collaboration.
