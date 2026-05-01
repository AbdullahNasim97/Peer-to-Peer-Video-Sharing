# Peer-to-Peer Video Sharing Roadmap

Here is the current progress of the application's development.

## Completed Tasks
- ✅ Setup base Vite + React application.
- ✅ Implement local Node/Express backend for WebRTC signaling.
- ✅ Build WebRTC P2P mesh network connection logic.
- ✅ Design a premium dark-mode UI with glassmorphic elements.
- ✅ Integrate `getDisplayMedia` for capturing host screen.
- ✅ Configure high-fidelity stereo audio capture (bypassing speech filters).
- ✅ Add dynamic stream quality configuration (Resolution & Frame Rate bounding).
- ✅ Implement smart Viewer device naming using User-Agent parsing.
- ✅ Enable seamless screen switching utilizing WebRTC track replacement.
- ✅ Build robust connection logic that prevents crashing or disconnecting viewers when host stops stream.
- ✅ Implement QR Code pairing system (Host displays QR, Viewer scans to connect).
- ✅ Add manual Encoder Selection dropdown (H.264, VP9, AV1, HEVC, VP8).
- ✅ Build comprehensive "Help & Setup Guide" modal (Hotspot, Wi-Fi Bridging, Encoder tips).
- ✅ Add server-side IP discovery (`server-info` event) for automatic QR generation.
- ✅ Premium UI overhaul with Glassmorphism, Outfit font, and refined Lucide icons.
- ✅ **Real-time Performance Graphs**: Canvas sparklines for bitrate & FPS over time.
- ✅ **In-session Chat**: Socket.io-powered messaging between host and viewers.
- ✅ **Back Navigation**: Clean "Back to Menu" button with proper WebRTC/media cleanup.
- ✅ **NVENC/Hardware Detection**: Enhanced stats that show encoder/decoder implementation (NVENC, HW, SW badges).
- ✅ **Viewer 2-Column Layout**: Video + sidebar grid eliminates empty space on large screens.
- ✅ **Architectural Refactor & Audit**: 
  - Decomposed monolithic hooks into specialized modules (`useLocalMedia`, `useMeshNetwork`).
  - Implemented React Context for scalable state management.
  - Separated Host and Viewer room logic into distinct components.
  - Performed a complete codebase cleanup and security audit.

## Upcoming Tasks
- ⬜ Implement mDNS/ZeroConf network discovery (broadcast app presence on LAN).
- ⬜ Package the host application as a native desktop app using Tauri.
- ⬜ Build native mobile app (Capacitor) with Wi-Fi signal monitoring & bridge recommendation.
- ⬜ Embed signaling server into Tauri desktop app (single-exe experience).
- ⬜ Perform final cross-device network testing for stability.
