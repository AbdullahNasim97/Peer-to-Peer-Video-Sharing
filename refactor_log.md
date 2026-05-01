# Code Audit & Refactor Log

## Overview
As part of the senior development and code audit phase, the codebase has undergone a significant architectural overhaul. The goal was to remove "spaghetti code", decouple UI from business logic, and establish a scalable foundation for future growth.

## 🗑️ What was Removed & Why?

### 1. `src/hooks/useWebRTC.ts` (Monolithic Hook)
- **What**: A 300+ line hook that managed sockets, media, WebRTC mesh, and UI state.
- **Why**: It violated the Single Responsibility Principle. It was hard to debug, had several undefined function calls, and leaked state to the `window` object.
- **How**: Decomposed into `SignalingContext`, `RoomContext`, `useLocalMedia`, and `useMeshNetwork`.

### 2. `src/pages/HostDashboard.tsx` (Mixed-Role Component)
- **What**: A component that handled both the Host and Viewer perspectives using complex "if-host" logic.
- **Why**: High cognitive load for developers and difficult to extend role-specific features.
- **How**: Split into two distinct components: `HostRoom.tsx` and `ViewerRoom.tsx`.

### 3. `(window as any)` Hacks
- **What**: Manual attachments of `socketId` and `setInvitation` to the global `window` object.
- **Why**: Anti-pattern in React that leads to unpredictable state synchronization and memory leaks.
- **How**: Replaced with React Context (Providers) for clean, declarative state access.

### 4. Dead Code & Unused Variables
- **What**: Unused types (`Viewer`), unused imports, and variables that were defined but never read.
- **Why**: Reduces bundle size and improves code readability.
- **How**: Manual audit of every component and utility file.

## 🏗️ How it was Refactored

### Modular Architecture
- **`SignalingContext`**: Manages the core socket connection as a singleton. Components can now simply `useSignaling()` to get the latest lobby state or send invitations.
- **`RoomContext`**: Encapsulates all logic for the active session. This includes participants, chat, and WebRTC signaling.
- **`useLocalMedia`**: A dedicated hook for capturing screen/mic. It handles track lifecycle cleanly, ensuring media is stopped when no longer needed.
- **`useMeshNetwork`**: A specialized hook for the "Mesh" connection logic (P2P Mesh), handling 1-to-N connectivity without cluttering the UI.

## 🛡️ Security & Auditing Repairs

### 1. Input Sanitization
- Added server-side sanitization for user names, room IDs, and chat messages.
- Implemented length limits (e.g., 500 characters for chat) to prevent payload-based DOS.

### 2. Event Consolidation
- Removed redundant `list-rooms` and `rooms-list` events, consolidating all lobby updates into a single `lobby-state` broadcast for better performance and consistency.

### 3. Vulnerability Audit
- Verified that all inputs relayed by the server are trimmed and sliced to expected sizes.
- Confirmed that React's default escaping protects against common XSS in the chat rendering.

## 🚀 Scalability Benefits
With this new structure, adding new features is significantly easier:
- **New Roles**: Create a new `Room` sub-component and consume the existing `RoomContext`.
- **New Signaling**: Only `SignalingContext` needs to change if swapping Socket.io for a different protocol.
- **New Media**: `useLocalMedia` can be extended for camera support without touching the WebRTC mesh logic.

---
**Status**: Audit Complete. Scalability established. Codebase clean.
