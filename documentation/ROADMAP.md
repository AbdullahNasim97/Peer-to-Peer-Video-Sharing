# Peer-to-Peer Video Sharing Roadmap

Here is the current progress of the application's development.

## Completed Tasks
- ✅ Setup base Vite + React application.
- ✅ Implement local Node/Express backend for WebRTC signaling.
- ✅ Build WebRTC P2P mesh network connection logic.
- ✅ Design a dark-mode UI with glassmorphic elements.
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
- ✅ **Architectural Refactor & Audit**: 
  - Decomposed monolithic hooks into specialized modules (`useLocalMedia`, `useMeshNetwork`).
  - Implemented React Context for scalable state management.
  - Separated Host and Viewer room logic into distinct components.
  - Performed a complete codebase cleanup and security audit.

## Pending Bug Fixes & Architecture Restoration
- 🔴 Fix Voice Mesh: Restore disconnected `micEnabled` and `setMicEnabled` in `RoomContext` and remove `.mic-disabled` mock buttons.
- 🔴 Fix Live Metrics: Connect `statsParser` to an active `RTCStatsReport` polling loop in `RoomContext` to enable live Bitrate/FPS sparklines and HUD.
- 🔴 Fix Mobile QR Pairing: Correct protocol mismatch (`https` vs `http` port 5173).
- 🔴 Fix Chat Double-Escaping: Remove redundant HTML escaping on server or handle properly in React.
- 🔴 Remove External Google Favicon calls for pure offline LAN resilience.
- 🔴 Replace synchronous browser `prompt()` with inline accessible modals.

## Upcoming Production Features
- ⬜ Complete UI redesign from "AI Slop" glassmorphism to modern Linear/Parsec-style engineering utility.
- ⬜ Implement mDNS/ZeroConf network discovery (broadcast app presence on LAN without manual IP discovery).
- ⬜ Selective Forwarding Unit (SFU) or Tree-Relay architecture to prevent Wi-Fi saturation beyond 4 peers.
- ⬜ Multi-platform native builds (Windows, macOS, Linux, Android/iOS via Capacitor).
