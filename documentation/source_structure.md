# Source Code Organization & Monorepo Migration Plan

## 1. Current Source Code Layout

The project's active source code is currently structured across three dedicated domains:

```
peer-to-peer-video-sharing/
├── src/                      # Frontend Application (React 19 + TypeScript + Vite)
│   ├── assets/               # Static images and icons
│   ├── components/           # UI components (VideoPlayer, ChatPanel, Modals, ViewerList)
│   ├── context/              # React Context Providers (SignalingContext, RoomContext, NotificationContext)
│   ├── hooks/                # Custom React hooks (useLocalMedia, useMeshNetwork, useFullscreen)
│   ├── lib/                  # WebRTC core engine (PeerManager, statsParser, webrtcConfig)
│   ├── pages/                # High-level route views (Lobby, HostRoom, ViewerRoom)
│   ├── types/                # Shared TypeScript data models and interfaces
│   ├── utils/                # Formatting and name generator helpers
│   ├── App.tsx               # Main UI router and shell
│   ├── main.tsx              # React DOM entry point
│   ├── App.css               # Primary styling
│   └── index.css             # Theme and root styles
├── server/                   # Backend Signaling & Presence Server (Node.js + Express + Socket.io)
│   ├── certs/                # Auto-generated self-signed SSL certificates (persisted across runs)
│   ├── routes/               # Signaling route handlers (signaling.js)
│   ├── utils/                # Network IP detection and random room name generator
│   └── index.js              # Server entry point and HTTPS setup
├── electron/                 # Desktop Application Shell (Electron runtime)
│   ├── main.cjs              # Electron main process (desktop window, single instance lock, IPC)
│   └── preload.cjs           # Context isolation bridge for desktop capturer APIs
├── public/                   # Static public assets (logos, icons)
└── documentation/            # Centralized system, architectural, requirements, and audit docs
```

---

## 2. Why Moving `server/` and `electron/` into `src/` Directly Would Break Builds

In modern web development toolchains:
1. **`src/`** is exclusively targeted by the Vite bundler (`vite.config.ts`) and browser TypeScript compiler (`tsconfig.app.json`). Browser builds cannot directly bundle Node.js native modules like `node:os`, `node:https`, or Electron IPC.
2. **`package.json` scripts** explicitly reference:
   - `"server": "node server/index.js"`
   - `"main": "electron/main.cjs"`
   - `"files": ["dist/**/*", "electron/**/*", "server/**/*"]`
   - `"asarUnpack": ["server/**/*"]`
3. Arbitrarily moving folders into a nested generic directory without refactoring npm workspaces, path aliases, and build pipelines breaks `npm run dev`, `npm run server`, and `electron-builder`.

---

## 3. Recommended Production Monorepo Structure

For future enterprise-grade separation, the project should migrate to an npm/pnpm workspace monorepo:

```
fluxcast/
├── packages/
│   ├── web/                  # React Vite client (currently src/)
│   ├── server/               # Node.js signaling daemon (currently server/)
│   ├── desktop/              # Electron wrapper (currently electron/)
│   └── shared/               # Shared types, protocol schemas, and constants
├── documentation/            # All product and technical documentation
├── package.json              # Root workspace coordinator
└── turbo.json                # Turborepo or npm workspace build pipeline
```
