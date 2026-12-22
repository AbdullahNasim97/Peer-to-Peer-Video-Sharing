# 📱 Nearcast Mobile (React Native + Expo)

A native mobile client for **Nearcast**, enabling viewers to watch ultra-low-latency 60FPS screen and video streams, participate in the multi-party WebRTC audio mesh, chat in real-time, and pair with desktop hosts via QR code scanning or a room name over the local network (LAN).

---

## ✨ Features

- ⚡ **Ultra-Low Latency Video Streaming**: Native WebRTC video rendering via `RTCView` with fit/fill viewport modes.
- 🎙️ **Multi-Party Audio Mesh**: Built-in microphone broadcasting with echo cancellation and noise suppression, allowing two-way voice collaboration with desktop and mobile peers.
- 📷 **Instant QR Code Scanner**: Scan the desktop host's screen pairing QR code to auto-configure signaling and connect in seconds.
- 🔢 **Join by Room Name**: Type the name shown on the host's screen. Locked rooms ask for the password.
- 💾 **Remembers Settings**: Name, server address, theme and microphone choice are kept between launches.
- 📡 **LAN Room Discovery**: Real-time lobby auto-discovers active broadcast rooms on the local network.
- 💬 **Live In-Room Chat**: Real-time text messaging alongside the video stream.
- 📊 **Real-Time WebRTC Diagnostics HUD**: Monitor FPS, Bitrate (kbps), Resolution, Packet Loss %, and Jitter in real-time.
- 👥 **Peers Roster**: See all participants in the room, their host/viewer roles, and audio activity.

---

## 🛠️ Architecture & Tech Stack

- **Framework**: [React Native](https://reactnative.dev/) with [Expo SDK 52](https://expo.dev/)
- **Language**: TypeScript
- **Media Pipeline**: [`react-native-webrtc`](https://github.com/react-native-webrtc/react-native-webrtc)
- **Signaling**: `socket.io-client` connecting to the Nearcast signaling server (`http://<HOST_IP>:3002`)
- **Camera & Barcode**: [`expo-camera`](https://docs.expo.dev/versions/latest/sdk/camera/)
- **Icons**: [`lucide-react-native`](https://lucide.dev/)
- **Audio Feedback**: `expo-haptics`

---

## 🚀 Getting Started

### 1. Install Dependencies

Open a terminal and navigate to the `mobile` directory:

```bash
cd mobile
npm install
```

### 2. Start the Nearcast Signaling Server (on Host PC)

In the root repository folder, ensure the Nearcast server is running:

```bash
npm run server
# or
npm run start-all
```

Note your computer's local IP address (e.g., `192.168.1.100`), which is also displayed in the desktop app's QR code modal.

### 3. Launch the Mobile Development Server

```bash
cd mobile
npm run start
```

### 4. Running on Your Physical Phone

#### Option A: Development Build (Recommended for Native WebRTC)
Because `react-native-webrtc` includes native C++ WebRTC binaries, run a development build on your connected device or emulator:

- **Android**:
  ```bash
  npm run android
  ```
- **iOS**:
  ```bash
  npm run ios
  ```

#### Option B: Standalone APK
To generate a standalone Android APK using Expo Application Services (EAS):
```bash
npx eas-cli build -p android --profile preview
```

---

## 🔍 Network & Firewall Setup

1. **Same Wi-Fi Network**: Ensure your mobile device and your desktop/laptop are connected to the same Wi-Fi router or hotspot.
2. **Windows Defender / Firewall**: Ensure incoming connections on ports `3002` (phone app) and `3001` (HTTPS) and WebRTC UDP ports are allowed on your desktop PC.
