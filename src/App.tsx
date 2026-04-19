/**
 * App.tsx — Top-level orchestrator.
 *
 * Responsibilities:
 *  1. Own global UI state (role, modals, viewer name, stream settings).
 *  2. Call useWebRTC for all network/media operations.
 *  3. Route to the correct page component based on role.
 *  4. Wire callbacks and data down to page/component props.
 *
 * No JSX markup for UI elements lives here — only routing/composition.
 */
import { useState, useMemo, useEffect } from 'react';
import { useWebRTC } from './hooks/useWebRTC';
import { generateDeviceName } from './utils/nameGenerator';

import { Header } from './components/Header';
import { HelpModal } from './components/HelpModal';
import { QrScannerModal } from './components/QrScannerModal';
import { RoleSelection } from './pages/RoleSelection';
import { HostDashboard } from './pages/HostDashboard';
import { ViewerDashboard } from './pages/ViewerDashboard';

import type { Role, ScaleMode } from './types';
import './App.css';

export default function App() {
  // ── Routing ──────────────────────────────────────────────────────────────
  const [role, setRole] = useState<Role>('selection');

  // ── Host stream settings ──────────────────────────────────────────────────
  const [resolution, setResolution] = useState(720);
  const [fps, setFps] = useState(30);
  const [privacyMode, setPrivacyMode] = useState(false);

  // ── Viewer identity ───────────────────────────────────────────────────────
  const defaultName = useMemo(() => generateDeviceName(), []);
  const [viewerName, setViewerName] = useState(defaultName);

  // ── Player display ────────────────────────────────────────────────────────
  const [showStats, setShowStats] = useState(false);
  const [scaleMode, setScaleMode] = useState<ScaleMode>('fit');

  // ── Modal visibility ──────────────────────────────────────────────────────
  const [showScanner, setShowScanner] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showChat, setShowChat] = useState(true);

  // ── WebRTC ────────────────────────────────────────────────────────────────
  const {
    startBroadcast, stopBroadcast, changeQuality,
    connectToHost, getStats, sendMessage, cleanup,
    localStream, remoteStream, viewers,
    videoRef, connectionStatus, hostId,
    stats, statsHistory, serverIP,
    preferredCodec, setPreferredCodec,
    chatMessages,
  } = useWebRTC({ isHost: role === 'host', privacyMode });

  // ── Side effects ──────────────────────────────────────────────────────────

  // Re-apply quality when host changes resolution/fps while streaming
  useEffect(() => {
    if (role === 'host' && localStream) changeQuality(resolution, fps);
  }, [resolution, fps]);

  // Continuous stats polling when the stats panel is open
  useEffect(() => {
    if (!showStats || (!localStream && !remoteStream)) return;
    getStats();
    const id = setInterval(getStats, 1000);
    return () => clearInterval(id);
  }, [showStats, localStream, remoteStream, getStats]);

  // ── Derived values ────────────────────────────────────────────────────────
  const joinUrl = serverIP ? `http://${serverIP}:5173` : null;
  const myName = role === 'host' ? 'Host' : viewerName;

  // ── Handlers ─────────────────────────────────────────────────────────────

  const handleBack = () => {
    cleanup();
    setRole('selection');
  };

  const handleScaleCycle = () => {
    setScaleMode(prev => prev === 'fit' ? 'fill' : prev === 'fill' ? 'stretch' : 'fit');
  };

  const handleJoinStream = () => {
    setRole('viewer');
    setTimeout(() => connectToHost(viewerName), 500);
  };

  const handleQrScan = (results: any[]) => {
    if (!results?.length) return;
    console.log('[QR] Scanned:', results[0].rawValue);
    setShowScanner(false);
    setRole('viewer');
    setTimeout(() => connectToHost(viewerName), 500);
  };

  const handleSendMessage = (text: string) => sendMessage(text, myName);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="app-container">
      <Header
        role={role}
        chatCount={chatMessages.length}
        showChat={showChat}
        onBack={handleBack}
        onToggleChat={() => setShowChat(c => !c)}
        onToggleHelp={() => setShowHelp(true)}
      />

      <main className="main-content">
        {role === 'selection' && (
          <RoleSelection
            viewerName={viewerName}
            onViewerNameChange={setViewerName}
            onHostClick={() => setRole('host')}
            onJoinClick={handleJoinStream}
            onScanClick={() => setShowScanner(true)}
          />
        )}

        {role === 'host' && (
          <HostDashboard
            videoRef={videoRef}
            localStream={localStream}
            viewers={viewers}
            joinUrl={joinUrl}
            resolution={resolution}
            fps={fps}
            preferredCodec={preferredCodec}
            privacyMode={privacyMode}
            showChat={showChat}
            showStats={showStats}
            scaleMode={scaleMode}
            stats={stats}
            statsHistory={statsHistory}
            chatMessages={chatMessages}
            senderName={myName}
            onStartBroadcast={() => startBroadcast(resolution, fps)}
            onStopBroadcast={stopBroadcast}
            onResolutionChange={setResolution}
            onFpsChange={setFps}
            onCodecChange={setPreferredCodec}
            onPrivacyChange={setPrivacyMode}
            onScaleCycle={handleScaleCycle}
            onToggleStats={() => setShowStats(s => !s)}
            onSendMessage={handleSendMessage}
          />
        )}

        {role === 'viewer' && (
          <ViewerDashboard
            videoRef={videoRef}
            remoteStream={remoteStream}
            connectionStatus={connectionStatus}
            hostId={hostId}
            viewerName={viewerName}
            showChat={showChat}
            showStats={showStats}
            scaleMode={scaleMode}
            stats={stats}
            statsHistory={statsHistory}
            chatMessages={chatMessages}
            senderName={myName}
            onScaleCycle={handleScaleCycle}
            onToggleStats={() => setShowStats(s => !s)}
            onSendMessage={handleSendMessage}
          />
        )}
      </main>

      {showScanner && <QrScannerModal onScan={handleQrScan} onClose={() => setShowScanner(false)} />}
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
    </div>
  );
}
