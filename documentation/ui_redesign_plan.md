# UI/UX Redesign Blueprint: Eliminating "AI Slop"

## 1. Deconstructing the "AI Slop" Aesthetic

### What Makes the Current UI Feel Like "AI Slop"?
1. **Generic Neon Glassmorphism Overload**:
   - Competing multi-stop linear gradients (`#6366f1` to `#a855f7` to `#ec4899`) on standard text headers.
   - Heavy `backdrop-filter: blur(20px)` and semi-transparent backgrounds (`rgba(15, 20, 40, 0.6)`) that harm readability against complex video backgrounds.
2. **Conflicting Style Files**:
   - Both `src/index.css` (443 lines) and `src/App.css` (1,290 lines) define duplicate variables (`--bg-primary`, `--accent-color`), resulting in unpredictable CSS cascading and specificity overrides.
3. **Amateurish Native Browser Dialogs**:
   - Relying on `window.prompt()` for input (passwords, usernames, ban durations) interrupts user immersion with browser-native OS popups.
4. **Poor Information Density & Visual Hierarchy**:
   - The lobby cards waste vast amounts of horizontal space.
   - The video playback controls are hidden on hover, making them inaccessible on touchscreens and mobile devices.
5. **Disabled Feature Mockups**:
   - Buttons that show `"Feature currently not available"` upon hover destroy user trust.

---

## 2. Proposed Design Language: Clean Professional Engineering Tool

Inspired by high-performance productivity tools like **Linear**, **Raycast**, **Discord**, and **Parsec**.

### 2.1 Design Tokens & Color Palette

```css
:root {
  /* Surface hierarchy */
  --surface-base: #0b0d13;       /* Deep obsidian canvas */
  --surface-subtle: #131722;     /* Card background */
  --surface-elevated: #1a202e;   /* Popovers and modals */
  --surface-hover: #22293a;      /* Interactive hover state */
  
  /* Borders */
  --border-dim: #1f2636;
  --border-bright: #2e384e;
  --border-focus: #4f46e5;
  
  /* Text */
  --text-high: #f8fafc;          /* Primary headings and labels */
  --text-med: #94a3b8;           /* Body and secondary descriptions */
  --text-low: #64748b;           /* Metadata, timestamps */
  
  /* Functional accents (purpose-driven, not ornamental) */
  --brand: #4f46e5;              /* Indigo 600 */
  --brand-light: #6366f1;        /* Indigo 500 */
  --status-live: #10b981;        /* Emerald (Live broadcast) */
  --status-warning: #f59e0b;     /* Amber (Private / Locked) */
  --status-error: #ef4444;       /* Rose (Failed / Muted / Kicked) */
  
  /* Typography */
  --font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif;
  --font-mono: 'JetBrains Mono', 'SF Mono', Consolas, monospace;
}
```

---

## 3. Component Transformation Plan

### 3.1 Custom In-App Modal Dialogs (Zero `prompt()`)
- Replace all `window.prompt()` instances with a dedicated `<InputDialog>` component:
  - **Change Username**: Quick inline popover on clicking name in header.
  - **Room Password**: Clean password prompt with show/hide password toggle.
  - **Ban Participant**: Dropdown with preset intervals (5m, 15m, 1h) and reason input.

### 3.2 Floating Professional Video Controller
- Relocate controls from disappearing hover-overlays to an anchored, high-contrast floating control dock:
  - **Left Section**: Stream quality pills (e.g. `1080p 60fps`, `H.264 (NVENC)`).
  - **Center Section**: Core media triggers:
    - **Microphone**: Toggle button with real-time green audio waveform indicator.
    - **Screen Share**: Big distinct Broadcast toggle.
    - **Audio Device Picker**: Quick gear icon to choose input microphone.
  - **Right Section**: View mode (Fit / Fill), Fullscreen, and "Stats for Nerds" HUD toggle.

### 3.3 Audio Mesh Activity Rings & Speaking Indicators
- Instead of static icons, wrap participant avatars in green pulsing activity rings triggered by WebRTC `AudioContext` volume analysis.
- Instant visual feedback of who is speaking in the voice mesh.

### 3.4 Streamlined Lobby & Room Discovery
- Replace large vertical cards with an efficient, information-dense table / grid:
  - Host avatar and device name.
  - Live indicator badge with participant count.
  - Latency / ping indicator.
  - One-click join button (auto-expands password input if locked).
- Top search & filter bar to search rooms by name or host.

### 3.5 Unified CSS Architecture
- Consolidate `src/App.css` and `src/index.css` into a single, modular stylesheet or Tailwind/CSS Modules setup to prevent duplicate declarations and specificity bugs.
