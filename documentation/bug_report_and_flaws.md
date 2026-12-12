# Comprehensive Codebase Audit: Bugs, AI Flaws & Edge Cases

## 1. Critical Functional Bugs

### 1.1 Unresolved Git Merge Conflict Markers in `README.md`
- **Location**: `README.md` (Lines 1, 67, 108, 116, 118, 120, 135, 137, 139, 145, 163, 175)
- **Issue**: The root documentation contains raw git conflict markers (`<<<<<<< HEAD`, `=======`, `>>>>>>>`). This shows an incomplete merge between an older "Peer-to-Peer Screen Caster" branch and the newer "Room System" branch.
- **Impact**: Confusing to users and developers; git repository remains in an unclean historical state.

---

### 1.2 Multi-Party Voice Mesh Completely Disabled & Hardcoded Out
- **Locations**:
  - `src/context/RoomContext.tsx` (Lines 347–348)
  - `src/pages/HostRoom.tsx` (Lines 42–49)
  - `src/pages/ViewerRoom.tsx` (Lines 38–45)
  - `src/components/ViewerList.tsx` (Lines 93–99)
  - `src/index.css` (Lines 121–142)
- **The Bug**:
  While `useLocalMedia` implements microphone capture and `useMeshNetwork` implements bidirectional audio track distribution, `RoomContext.tsx` overrides them in `mediaValue`:
  ```typescript
  const mediaValue = useMemo(() => ({
    localStream,
    remoteStream,
    micEnabled: false,      // <-- HARDCODED FALSE
    setMicEnabled: () => {}, // <-- DUMMY NO-OP FUNCTION
    ...
  ```
  Furthermore, `HostRoom.tsx`, `ViewerRoom.tsx`, and `ViewerList.tsx` hardcode the microphone buttons:
  ```tsx
  <button className="btn btn-danger mic-disabled" onClick={undefined} title="Microphone disabled">
    <MicOff size={18} /> Muted
  </button>
  ```
  The CSS class `.mic-disabled:hover::after` displays a tooltip: `"Feature currently not available"`.
- **Impact**: The multi-party audio mesh—advertised in the README as a flagship feature ("Hi-Fi 48kHz Opus Audio Mesh")—is 100% non-functional for both hosts and viewers.

---

### 1.3 Real-Time Diagnostics & Performance Graphs Completely Dead
- **Locations**:
  - `src/lib/statsParser.ts`
  - `src/context/RoomContext.tsx` (Lines 73–74)
  - `src/components/StreamSidebar.tsx` (Line 21)
- **The Bug**:
  `src/lib/statsParser.ts` contains an elaborate WebRTC `RTCStatsReport` parser calculating bitrate, FPS, packet loss, jitter, and detecting NVENC/hardware tags.
  **However, `parseStats` is never imported or called anywhere in the application.**
  In `RoomContext.tsx`:
  ```typescript
  const [stats] = useState<StreamStats | null>(null);
  const [statsHistory] = useState<StatsHistory>({ bitrate: [], fps: [] });
  ```
  No `getStats()` polling loop (`setInterval`) exists. `stats` remains permanently `null`, and `statsHistory` remains empty arrays.
- **Impact**: "Stats for Nerds" overlay never renders any data, and the live bitrate/FPS sparkline canvas in the sidebar is permanently blank/hidden.

---

### 1.4 Protocol Mismatch in Mobile QR Code Pairing (HTTPS vs HTTP)
- **Location**: `src/components/QRCodeModal.tsx` (Line 45) vs `vite.config.ts` (Lines 9, 14)
- **The Bug**:
  `QRCodeModal.tsx` constructs the URL encoded in the QR code:
  ```typescript
  const appUrl = selectedIp ? `https://${selectedIp}:5173` : window.location.origin;
  ```
  However, in `vite.config.ts`, HTTPS was disabled:
  ```typescript
  // basicSsl() is removed for now to allow easy mobile connection via HTTP
  // Note: We are using HTTP for the dev server to avoid mobile SSL issues
  ```
- **Impact**: When a user scans the QR code on their smartphone, the browser attempts an SSL handshake (`https://192.168.x.x:5173`) against a server serving plain HTTP. The connection immediately errors with `ERR_SSL_PROTOCOL_ERROR`.

---

### 1.5 Double-Escaping Bug in Chat Messages
- **Location**: `server/routes/signaling.js` (Line 293) vs `src/components/ChatPanel.tsx` (Line 80)
- **The Bug**:
  The signaling server sanitizes chat strings:
  ```javascript
  const text = escapeHtml(rawText.slice(0, 500));
  // Replaces & with &amp;, ' with &#39;, < with &lt;
  ```
  When the message is received by the React client, `ChatPanel.tsx` renders the text within JSX:
  ```tsx
  <p className="chat-text">{part}</p>
  ```
  React DOM escapes strings by default.
- **Impact**: A user typing `"It's 100% fast & clean"` sees `"It&#39;s 100% fast &amp; clean"` rendered inside their chat bubbles.

---

### 1.6 External Cloud Dependency in an Air-Gapped LAN App
- **Location**: `src/components/ChatPanel.tsx` (Lines 22–26)
- **The Bug**:
  ```typescript
  const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
  ```
- **Impact**: The application is designed to function without internet on local routers and mobile hotspots. In offline scenarios, every link pasted into chat causes a blocking network request to Google servers that times out, spamming console errors and showing broken images.

---

### 1.7 Windows File URL Syntax Error in Packaged Electron Shell
- **Location**: `electron/main.cjs` (Line 34)
- **The Bug**:
  ```javascript
  const serverPath = app.isPackaged
    ? path.join(process.resourcesPath, 'app.asar.unpacked', 'server', 'index.js')
    : path.join(__dirname, '..', 'server', 'index.js');
  await import(`file://${serverPath}`);
  ```
  On Windows, `path.join` produces backslash paths (`C:\Program Files\...`). Interpolating into `file://${serverPath}` yields `file://C:\...`, which is an invalid URL format in Node.js ESM loader and throws `ERR_INVALID_URL`.
- **Solution**: Must use `url.pathToFileURL(serverPath).href`.

---

## 2. "AI Slop" & UX Flaws

1. **Intrusive Synchronous `prompt()` Calls**:
   - Entering room passwords (`App.tsx:175`) uses `window.prompt()`.
   - Renaming display name (`Header.tsx:90`) uses `window.prompt()`.
   - Setting ban durations (`ViewerList.tsx:112`) uses `window.prompt()`.
   - *Flaw*: Synchronous browser prompt dialogs freeze the JS execution thread, look amateurish, cannot be styled, and fail completely or behave unpredictably inside Electron and mobile standalone PWA containers.
2. **Orphaned Components**:
   - `HelpModal.tsx`: Contains detailed guidance on mobile hotspots, Wi-Fi bridging, and encoder performance, but is nowhere referenced in the navigation.
   - `QrScannerModal.tsx`: Uses `@yudiel/react-qr-scanner`, but has no button or trigger in the UI.
3. **Overdone Glassmorphism AI Archetype**:
   - Heavy backdrop blur, glowing neon gradients (`#818cf8` to `#ec4899`), multiple competing borders, and generic card layouts that look like standard AI-generated dashboard templates rather than a fast, professional collaboration utility (e.g., Discord, Linear, or Parsec).
4. **Premature Device Media Capture on Page Load**:
   - `useLocalMedia` immediately asks for microphone access (`getUserMedia`) the moment the website loads, even if the user is just browsing rooms in the lobby. This triggers browser security warnings and distrust from new users.

---

## 3. WebRTC & Network Edge Cases

### 3.1 WebRTC Full-Mesh Network Saturation
- **Problem**: The system uses a full P2P mesh for all peers. With $N$ participants, there are $N(N - 1)$ connections.
- **Limitation**: A host sharing 1080p60 at 8 Mbps with 5 viewers must upload $5 \times 8 = 40\text{ Mbps}$ upstream. Most domestic Wi-Fi routers will drop packets, introducing severe latency, audio distortion, and connection drops.
- **Remediation**:
  - Implement selective forwarding or tree-relay topology (peer relay).
  - Add adaptive dynamic bitrate scaling based on receiver RTCP feedback.

### 3.2 Peer Disconnection & Signaling Glare Race Conditions
- **Problem**: When a viewer abruptly closes their browser tab or disconnects from Wi-Fi, the socket disconnects, but `RTCPeerConnection` can linger in `connecting` or `checking` states for up to 30 seconds before failing.
- **Race Condition**: If the viewer re-opens the tab quickly, the server grace period re-associates them, but the previous `RTCPeerConnection` instance on the host still holds the media port, causing negotiation glare.
- **Remediation**: Immediate cleanup of stale RTCPeerConnection instances upon receiving `room-state-update`.

### 3.3 Dynamic Host Migration (Orphaned Rooms)
- **Problem**: When the room host leaves, the entire room is abruptly destroyed (`io.to(roomId).emit('room-closed')`).
- **Limitation**: In long-running collaborative LAN sessions, if the host machine goes to sleep or reboots, all viewers are kicked out.
- **Remediation**: Implement automated host migration to the oldest remaining participant.
