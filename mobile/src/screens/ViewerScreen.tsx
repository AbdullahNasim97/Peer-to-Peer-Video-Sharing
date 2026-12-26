/**
 * ViewerScreen.tsx — Segregated, Notch-Aware P2P Video & Screen Sharing Viewer
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Platform,
} from 'react-native';
import {
  LogOut,
  Mic,
  MicOff,
  Maximize2,
  Minimize2,
  Activity,
  MessageSquare,
  Users,
  ShieldAlert,
  Cast,
  Settings,
  Radio,
} from 'lucide-react-native';
import { useNearcast } from '../context/NearcastContext';
import { CAN_SHARE_SCREEN, statusBarHeight } from '../utils/platform';
import { VideoRenderer } from '../components/VideoRenderer';
import { ChatModal } from '../components/ChatModal';
import { PeersModal } from '../components/PeersModal';
import { StatsOverlay } from '../components/StatsOverlay';
import { SettingsModal } from '../components/SettingsModal';
import { theme } from '../styles/theme';
import type { ScaleMode } from '../types';

export const ViewerScreen: React.FC = () => {
  const {
    roomState,
    remoteVideoStream,
    leaveRoom,
    micEnabled,
    toggleMic,
    isMutedByHost,
    chatMessages,
    sendChatMessage,
    selfPublicId,
    userName,
    setUserName,
    streamStats,
    isSharingScreen,
    startScreenShare,
    stopScreenShare,
    serverUrl,
    setServerUrl,
    connectToServer,
    status,
  } = useNearcast();

  const [scaleMode, setScaleMode] = useState<ScaleMode>('fit');
  const [showStats, setShowStats] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showPeers, setShowPeers] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  if (!roomState) return null;

  const isBroadcasting = roomState.isBroadcasting;
  const participantCount = roomState.participants.length;
  const isMicAllowed = roomState.settings?.allowMic !== false;
  const currentParticipant = roomState.participants.find((p) => p.publicId === selfPublicId);
  const isCurrentUserHost = currentParticipant?.isHost || false;
  const currentUserId = currentParticipant?.id;

  const handleScaleCycle = () => {
    setScaleMode((prev) => (prev === 'fit' ? 'fill' : 'fit'));
  };

  const statusBarOffset = statusBarHeight() + 8;
  const bottomBarOffset = Platform.OS === 'android' ? 20 : 34;

  return (
    <View style={styles.container}>
      {/* Light translucent status bar for notch visibility */}
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* 1. MAIN VIDEO CANVAS */}
      <VideoRenderer
        stream={remoteVideoStream}
        isBroadcasting={isBroadcasting}
        scaleMode={scaleMode}
        isSelfSharing={isSharingScreen}
      />

      {/* 2. REAL-TIME STATS HUD OVERLAY */}
      <StatsOverlay stats={streamStats} visible={showStats} top={statusBarOffset + 96} />

      {/* 3. NOTIFICATION BANNERS */}
      {isMutedByHost && (
        <View style={[styles.banner, styles.muteBanner, { top: statusBarOffset + 54 }]}>
          <ShieldAlert size={14} color="#ffffff" />
          <Text style={styles.bannerText}>The host muted your microphone</Text>
        </View>
      )}

      {isSharingScreen && (
        <View style={[styles.banner, styles.castBanner, { top: statusBarOffset + 54 }]}>
          <Cast size={14} color="#ffffff" />
          <Text style={styles.bannerText}>Your screen is being shared</Text>
        </View>
      )}

      {/* 4. NOTCH-AWARE FLOATING HEADER */}
      <View style={[styles.headerContainer, { top: statusBarOffset }]}>
        {/* Leave Button */}
        <TouchableOpacity
          style={styles.leaveBtn}
          onPress={leaveRoom}
          activeOpacity={0.7}
        >
          <LogOut size={16} color="#ffffff" />
          <Text style={styles.leaveText}>Leave</Text>
        </TouchableOpacity>

        {/* Room Info Pill */}
        <View style={styles.roomPill}>
          <View
            style={[
              styles.statusDot,
              isBroadcasting ? styles.dotStreaming : styles.dotStandby,
            ]}
          />
          <Text style={styles.roomNameText} numberOfLines={1}>
            {roomState.id}
          </Text>
          <Text style={styles.roleTag}>
            {isCurrentUserHost ? 'HOST' : 'VIEWER'}
          </Text>
        </View>

        {/* Top Right Actions */}
        <View style={styles.headerRightGroup}>
          {/* Scale toggle */}
          <TouchableOpacity
            style={styles.headerIconBtn}
            onPress={handleScaleCycle}
            activeOpacity={0.7}
          >
            {scaleMode === 'fit' ? (
              <Maximize2 size={16} color="#9ca3af" />
            ) : (
              <Minimize2 size={16} color={theme.colors.primary} />
            )}
          </TouchableOpacity>

          {/* Room Settings */}
          <TouchableOpacity
            style={styles.headerIconBtn}
            onPress={() => setShowSettings(true)}
            activeOpacity={0.7}
          >
            <Settings size={16} color="#9ca3af" />
          </TouchableOpacity>
        </View>
      </View>

      {/* 5. FLOATING GLASS BOTTOM CONTROLS (Edge-to-Edge Safe) */}
      <View style={[styles.bottomControlContainer, { bottom: bottomBarOffset }]}>
        <View style={styles.glassBar}>
          {/* Mic Button */}
          <TouchableOpacity
            style={[
              styles.controlBtn,
              !micEnabled && styles.btnInactive,
              (!isMicAllowed || isMutedByHost) && styles.btnDisabled,
            ]}
            onPress={toggleMic}
            disabled={!isMicAllowed || isMutedByHost}
            activeOpacity={0.7}
          >
            {micEnabled && !isMutedByHost ? (
              <Mic size={20} color="#10b981" />
            ) : (
              <MicOff size={20} color="#ef4444" />
            )}
            <Text
              style={[
                styles.controlBtnText,
                micEnabled && !isMutedByHost ? styles.textActive : styles.textInactive,
              ]}
            >
              {micEnabled && !isMutedByHost ? 'Mic On' : 'Mic Off'}
            </Text>
          </TouchableOpacity>

          {/* Screen Share / Cast Button */}
          {CAN_SHARE_SCREEN && (
            <TouchableOpacity
              style={[
                styles.controlBtn,
                isSharingScreen ? styles.btnCastActive : styles.btnInactive,
                !isCurrentUserHost && styles.btnDisabled,
              ]}
              disabled={!isCurrentUserHost}
              onPress={() => {
                if (isSharingScreen) {
                  stopScreenShare();
                } else {
                  startScreenShare();
                }
              }}
              activeOpacity={0.7}
            >
              <Cast size={20} color={isSharingScreen ? '#10b981' : '#9ca3af'} />
              <Text
                style={[
                  styles.controlBtnText,
                  isSharingScreen ? styles.textActive : styles.textInactive,
                ]}
              >
                {isSharingScreen ? 'Stop' : 'Share'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Participants Sheet Trigger */}
          <TouchableOpacity
            style={[styles.controlBtn, showPeers && styles.btnActive]}
            onPress={() => setShowPeers(true)}
            activeOpacity={0.7}
          >
            <View style={styles.iconBadgeWrapper}>
              <Users size={20} color={showPeers ? theme.colors.primary : '#9ca3af'} />
              {participantCount > 0 && (
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>{participantCount}</Text>
                </View>
              )}
            </View>
            <Text
              style={[
                styles.controlBtnText,
                showPeers ? styles.textPrimary : styles.textInactive,
              ]}
            >
              People
            </Text>
          </TouchableOpacity>

          {/* Chat Sheet Trigger */}
          <TouchableOpacity
            style={[styles.controlBtn, showChat && styles.btnActive]}
            onPress={() => setShowChat(true)}
            activeOpacity={0.7}
          >
            <View style={styles.iconBadgeWrapper}>
              <MessageSquare size={20} color={showChat ? theme.colors.primary : '#9ca3af'} />
              {chatMessages.length > 0 && (
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>{chatMessages.length}</Text>
                </View>
              )}
            </View>
            <Text
              style={[
                styles.controlBtnText,
                showChat ? styles.textPrimary : styles.textInactive,
              ]}
            >
              Chat
            </Text>
          </TouchableOpacity>

          {/* Stream Diagnostics HUD */}
          <TouchableOpacity
            style={[styles.controlBtn, showStats && styles.btnActive]}
            onPress={() => setShowStats(!showStats)}
            activeOpacity={0.7}
          >
            <Activity size={20} color={showStats ? theme.colors.primary : '#9ca3af'} />
            <Text
              style={[
                styles.controlBtnText,
                showStats ? styles.textPrimary : styles.textInactive,
              ]}
            >
              Stats
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 6. SEGREGATED MODALS */}
      {/* Participants Roster Modal */}
      <PeersModal
        visible={showPeers}
        onClose={() => setShowPeers(false)}
        participants={roomState.participants}
        currentUserId={currentUserId}
        broadcasterId={roomState.broadcasterId}
      />

      {/* Chat Conversation Modal */}
      <ChatModal
        visible={showChat}
        onClose={() => setShowChat(false)}
        messages={chatMessages}
        onSendMessage={sendChatMessage}
        selfPublicId={selfPublicId}
      />

      {/* Settings Modal */}
      <SettingsModal
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        serverUrl={serverUrl}
        onSaveServerUrl={(url) => {
          connectToServer(url);
        }}
        userName={userName}
        onSaveUserName={setUserName}
        isConnected={status === 'connected' || status === 'in-room' || status === 'streaming'}
        onReconnect={() => connectToServer(serverUrl, userName)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  headerContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 100,
  },
  leaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.85)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  leaveText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  roomPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(17, 20, 32, 0.85)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    maxWidth: '50%',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  dotStreaming: {
    backgroundColor: '#10b981',
  },
  dotStandby: {
    backgroundColor: '#f59e0b',
  },
  roomNameText: {
    color: '#f3f4f6',
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  roleTag: {
    fontSize: 9,
    fontWeight: '800',
    color: theme.colors.primary,
    backgroundColor: theme.colors.primaryTint,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  headerRightGroup: {
    flexDirection: 'row',
    gap: 8,
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(17, 20, 32, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  banner: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    gap: 8,
    zIndex: 90,
  },
  muteBanner: {
    backgroundColor: 'rgba(239, 68, 68, 0.9)',
  },
  castBanner: {
    backgroundColor: 'rgba(16, 185, 129, 0.9)',
  },
  bannerText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  bottomControlContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 100,
  },
  glassBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(14, 17, 27, 0.92)',
    borderRadius: 24,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 10,
  },
  controlBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    minWidth: 54,
  },
  btnInactive: {
    backgroundColor: 'transparent',
  },
  btnActive: {
    backgroundColor: theme.colors.primaryTint,
  },
  btnCastActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
  },
  btnDisabled: {
    opacity: 0.4,
  },
  controlBtnText: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 4,
  },
  textActive: {
    color: '#10b981',
  },
  textInactive: {
    color: '#9ca3af',
  },
  textPrimary: {
    color: theme.colors.primary,
  },
  iconBadgeWrapper: {
    position: 'relative',
  },
  countBadge: {
    position: 'absolute',
    top: -5,
    right: -8,
    backgroundColor: theme.colors.primary,
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 1,
    minWidth: 14,
    alignItems: 'center',
  },
  countBadgeText: {
    color: '#ffffff',
    fontSize: 8,
    fontWeight: '800',
  },
});
