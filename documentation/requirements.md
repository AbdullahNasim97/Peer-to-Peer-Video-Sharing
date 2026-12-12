# Product Requirements Document (PRD) & Compliance Matrix

## 1. Executive Summary & Objective

**Project Goal**: Provide a zero-configuration, ultra-low latency screen sharing and multi-user audio collaboration system operating entirely over local area networks (LAN) or mobile hotspots, without requiring external internet connections or third-party cloud streaming servers.

---

## 2. User Personas

| Persona | Role | Key Goals | Pain Points |
|---|---|---|---|
| **Host / Broadcaster** | Desktop/Laptop user presenting content or gaming | Fast stream initiation, low CPU/GPU overhead, crystal-clear 60fps display, moderator controls | Complex router configurations, input lag, viewers dropping silently |
| **Viewer / Collaborator** | Coworker, friend, or mobile participant | Instant zero-install connection via QR code or link, clear audio conversation, low delay | SSL warnings on mobile browsers, clunky desktop-only UIs, video stutter |
| **Local Admin / LAN User** | Operating in air-gapped or restricted networks | Reliable offline operation, no external cloud dependencies, secure room access | Apps that silently hang because they try to contact cloud CDNs or remote APIs |

---

## 3. Functional Requirements Status Matrix

| ID | Feature / Requirement | Description | Status | Verification / Observations |
|---|---|---|---|---|
| **FR-01** | **LAN Discovery & QR Pairing** | Automatic host IP detection and QR code generation for mobile devices to join without typing IPs. | ⚠️ **Partial** | Server exposes `/api/network-info` and QR displays URL, but URL scheme points to `https` while Vite dev server serves `http`. |
| **FR-02** | **Room System (Lobby & Rooms)** | Users can discover live rooms, create password-protected sessions, and invite lobby peers. | ✅ **Complete** | In-memory room store with password hashes, room broadcast flags, and lobby event emission working. |
| **FR-03** | **Screen Broadcasting** | Host can share screen/monitor at 480p, 720p, or 1080p at 15/30/60 FPS via WebRTC. | ✅ **Complete** | WebRTC `getDisplayMedia` and Electron `desktopCapturer` hooked up with source picker modal. |
| **FR-04** | **Multi-Party Audio Mesh** | Real-time bi-directional voice chat across all participants in a room using Opus 48kHz. | ❌ **Broken** | Underlying `useMeshNetwork` supports audio, but `RoomContext` hardcodes `micEnabled: false` and UI buttons are hardcoded as disabled (`mic-disabled`). |
| **FR-05** | **Real-Time Chat** | In-room messaging and universal lobby chat with timestamps and user identification. | ⚠️ **Partial** | Messages relay over Socket.io, but server-side `escapeHtml` causes double-escaping (`&amp;`, `&#39;`) in React UI, and LinkPreview queries external Google APIs. |
| **FR-06** | **Moderator Controls** | Host can kick participants, issue timed bans with countdowns, and toggle global microphone permissions. | ⚠️ **Partial** | Kick and Ban signaling works; however, ban duration input and identity edit rely on native browser `prompt()` dialogs. |
| **FR-07** | **Performance Metrics (Stats for Nerds)** | Live HUD displaying bitrate, framerate, packet loss, jitter, codec, and hardware acceleration (NVENC/HW/SW). | ❌ **Broken** | `parseStats` utility exists, but is never executed. `stats` and `statsHistory` in `RoomContext` remain `null` and empty; graphs render nothing. |
| **FR-08** | **Window / Monitor Selection** | In native Electron app, users choose between individual application windows or full displays. | ✅ **Complete** | IPC handlers `get-desktop-sources` and `source-selected` implemented with thumbnail preview picker. |
| **FR-09** | **Reconnection Grace Period** | Client maintains membership and host status during brief Wi-Fi disconnects (60-second window). | ✅ **Complete** | Client stores persistent `bridgelet_fp` in `localStorage`; server preserves room ownership during grace timeout. |
| **FR-10** | **Video Display Scaling** | Viewers can cycle video scaling between Fit (contain), Fill (cover), and Stretch (fill). | ✅ **Complete** | Interactive cycle button switches CSS classes `scale-fit`, `scale-fill`, `scale-stretch`. |

---

## 4. Non-Functional Requirements (NFR)

### 4.1 Latency
- **Requirement**: End-to-end screen transmission latency must remain under 150ms on standard 5GHz Wi-Fi LAN, and under 50ms over gigabit Ethernet.
- **Current Architecture**: Achievable via WebRTC direct UDP media pipelines bypassing intermediary relays.

### 4.2 Offline Independence (Air-Gapped Operation)
- **Requirement**: The system must run flawlessly in environments with zero external internet access (local hotspot, airplane, isolated office).
- **Current Defect**: `ChatPanel.tsx` fetches favicons from `https://www.google.com/s2/favicons`, causing pending requests and broken images in offline LANs.

### 4.3 Client Compatibility
- **Desktop**: Windows 10/11 native package via Electron; standard browsers (Chromium, Firefox, Safari).
- **Mobile**: Responsive browser view accessible via QR code scan.

### 4.4 Security & Integrity
- **Requirement**: Cross-room signaling isolation, input sanitization to prevent XSS, and password authentication for private rooms.
- **Current Status**: Server enforces `verifySameRoom` for WebRTC offer/answer/candidate forwarding; input length capping implemented.
