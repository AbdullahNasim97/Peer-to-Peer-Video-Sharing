/**
 * LobbyScreen.tsx — Segregated, Notch-Aware P2P Video & Screen Sharing Lobby
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Alert,
  Modal,
  RefreshControl,
} from 'react-native';
import {
  QrCode,
  Radio,
  Lock,
  Users,
  Server,
  User,
  ShieldCheck,
  ChevronRight,
  AlertCircle,
  Cast,
  Settings,
  Wifi,
  Sparkles,
  ArrowRight,
  RefreshCw,
  Compass,
} from 'lucide-react-native';
import { useNearcast } from '../context/NearcastContext';
import { SafeAreaContainer } from '../components/SafeAreaContainer';
import { CAN_SHARE_SCREEN } from '../utils/platform';
import { Skeleton } from '../components/Skeleton';
import { SettingsModal } from '../components/SettingsModal';
import { theme } from '../styles/theme';
import type { PublicRoomSummary } from '../types';

interface LobbyScreenProps {
  onOpenQrScanner: () => void;
}

type LobbyTab = 'rooms' | 'network';

export const LobbyScreen: React.FC<LobbyScreenProps> = ({ onOpenQrScanner }) => {
  const {
    serverUrl,
    userName,
    setUserName,
    status,
    errorMessage,
    clearError,
    lobbyState,
    connectToServer,
    createRoom,
    joinRoom,
    passwordRequest,
    pendingRoom,
    lobbyReady,
    computers,
    isSearching,
    searchComputers,
    dismissPasswordRequest,
  } = useNearcast();

  const [activeTab, setActiveTab] = useState<LobbyTab>('rooms');
  const [inputRoomCode, setInputRoomCode] = useState('');
  const [hostRoomName, setHostRoomName] = useState('');
  const [chosenLockedRoom, setChosenLockedRoom] = useState<string | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Asked for by the server (typed name, QR code, wrong password) or a locked room was tapped.
  const passwordModalRoom = passwordRequest?.roomId ?? chosenLockedRoom;
  const closePasswordModal = () => {
    setChosenLockedRoom(null);
    dismissPasswordRequest();
    setPasswordInput('');
  };

  const isConnected = status === 'connected';
  const isConnecting = status === 'connecting';

  /** Room requests wait for the connection, so it only has to be started. */
  const ensureConnected = () => {
    if (!isConnected && !isConnecting) connectToServer(serverUrl);
    return !!serverUrl;
  };

  const handleJoinByCode = () => {
    const code = inputRoomCode.trim();
    if (!code) {
      Alert.alert('Room name needed', 'Type the room name shown on the host screen.');
      return;
    }
    if (!ensureConnected()) return;
    joinRoom(code);
  };

  const handleSelectRoom = (room: PublicRoomSummary) => {
    if (room.isLocked) {
      setChosenLockedRoom(room.id);
    } else {
      joinRoom(room.id);
    }
  };

  const handleJoinWithPassword = () => {
    if (!passwordModalRoom) return;
    joinRoom(passwordModalRoom, passwordInput);
    closePasswordModal();
  };

  const handleRefresh = () => {
    setRefreshing(true);
    connectToServer(serverUrl, userName);
    setTimeout(() => setRefreshing(false), 800);
  };

  return (
    <SafeAreaContainer>
      {/* 1. TOP HEADER (Notch Safe) */}
      <View style={styles.topHeader}>
        <View style={styles.brandRow}>
          <View style={styles.logoBadge}>
            <Radio size={20} color={theme.colors.primary} />
          </View>
          <View>
            <Text style={styles.brandTitle}>NEARCAST</Text>
            <View style={styles.statusRow}>
              <View
                style={[
                  styles.statusDot,
                  isConnected
                    ? styles.statusDotOnline
                    : isConnecting
                    ? styles.statusDotBusy
                    : styles.statusDotOffline,
                ]}
              />
              <Text style={styles.statusLabel}>
                {isConnected ? 'CONNECTED' : isConnecting ? 'CONNECTING…' : 'OFFLINE'}
              </Text>
            </View>
          </View>
        </View>

        {/* Header Right Actions */}
        <TouchableOpacity
          style={styles.settingsHeaderBtn}
          onPress={() => setShowSettings(true)}
          activeOpacity={0.7}
          accessibilityLabel="Settings"
        >
          <Settings size={20} color="#9ca3af" />
        </TouchableOpacity>
      </View>

      {/* Error Alert Banner if any */}
      {errorMessage && (
        <TouchableOpacity style={styles.errorBanner} onPress={clearError} activeOpacity={0.8}>
          <AlertCircle size={16} color={theme.colors.danger} />
          <Text style={styles.errorText} numberOfLines={2}>
            {errorMessage}
          </Text>
        </TouchableOpacity>
      )}

      {/* 2. SEGREGATED NAVIGATION TABS */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'rooms' && styles.tabItemActive]}
          onPress={() => setActiveTab('rooms')}
        >
          <Compass
            size={16}
            color={activeTab === 'rooms' ? theme.colors.primary : '#6b7280'}
          />
          <Text
            style={[
              styles.tabText,
              activeTab === 'rooms' && styles.tabTextActive,
            ]}
          >
            Rooms
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'network' && styles.tabItemActive]}
          onPress={() => setActiveTab('network')}
        >
          <Users
            size={16}
            color={activeTab === 'network' ? theme.colors.primary : '#6b7280'}
          />
          <Text
            style={[
              styles.tabText,
              activeTab === 'network' && styles.tabTextActive,
            ]}
          >
            Connection
          </Text>
          {lobbyState.rooms.length > 0 && (
            <View style={styles.tabBadge}>
              <Text style={styles.tabBadgeText}>{lobbyState.rooms.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* 3. TAB CONTENT */}
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      >
        {activeTab === 'rooms' ? (
          <>
            {/* FAST JOIN SECTION */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>JOIN A ROOM</Text>
            </View>

            <View style={styles.actionGrid}>
              {/* QR Scanner Card */}
              <TouchableOpacity
                style={styles.qrCard}
                onPress={onOpenQrScanner}
                activeOpacity={0.8}
              >
                <View style={styles.qrIconBadge}>
                  <QrCode size={26} color="#ffffff" />
                </View>
                <View style={styles.cardTextCol}>
                  <Text style={styles.cardMainTitle}>Scan QR Code</Text>
                  <Text style={styles.cardSubTitle}>Press Show QR on the computer</Text>
                </View>
                <ChevronRight size={18} color="#6b7280" />
              </TouchableOpacity>

              {/* Code Entry Card */}
              <View style={styles.codeCard}>
                <View style={styles.codeRow}>
                  <TextInput
                    style={styles.codeInput}
                    placeholder="Room name"
                    placeholderTextColor={theme.colors.textMuted}
                    value={inputRoomCode}
                    onChangeText={setInputRoomCode}
                    autoCapitalize="words"
                    autoCorrect={false}
                    maxLength={40}
                  />
                  <TouchableOpacity
                    style={[
                      styles.codeJoinBtn,
                      (!inputRoomCode.trim() || !!pendingRoom) && styles.btnDisabled,
                    ]}
                    onPress={handleJoinByCode}
                    disabled={!inputRoomCode.trim() || !!pendingRoom}
                    accessibilityLabel="Join room"
                  >
                    {pendingRoom && pendingRoom === inputRoomCode.trim() ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <ArrowRight size={18} color="#ffffff" />
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* HOST & BROADCAST SCREEN CARD */}
            {CAN_SHARE_SCREEN && (
              <>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>SHARE THIS PHONE</Text>
                </View>

                <View style={styles.hostCard}>
                  <View style={styles.hostCardHeader}>
                    <View style={styles.hostBadge}>
                      <Cast size={18} color="#10b981" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.hostTitle}>Share your phone screen</Text>
                      <Text style={styles.hostSubtitle}>
                        Create a room, then tap Share so others can watch
                      </Text>
                    </View>
                  </View>

                  <View style={styles.hostInputRow}>
                    <TextInput
                      style={styles.hostInput}
                      placeholder="Room name"
                      placeholderTextColor={theme.colors.textMuted}
                      value={hostRoomName}
                      onChangeText={setHostRoomName}
                    />
                    <TouchableOpacity
                      style={[styles.startHostBtn, !!pendingRoom && styles.btnDisabled]}
                      disabled={!!pendingRoom}
                      onPress={() => {
                        if (!ensureConnected()) return;
                        const name =
                          hostRoomName.trim() ||
                          `Mobile-${Math.floor(100 + Math.random() * 900)}`;
                        createRoom(name);
                      }}
                    >
                      {pendingRoom ? <ActivityIndicator size="small" color="#ffffff" /> : <Cast size={16} color="#ffffff" />}
                      <Text style={styles.startHostBtnText}>Create</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </>
            )}

            {/* DISCOVERABLE LAN ROOMS */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>ROOMS NEAR YOU</Text>
              <Text style={styles.roomCountBadge}>
                {lobbyState.rooms.length}
              </Text>
            </View>

            {isConnecting || (isConnected && !lobbyReady) ? (
              <View accessibilityLabel="Loading rooms">
                {[1, 0.7, 0.4].map((opacity) => (
                  <View key={opacity} style={{ opacity }}><Skeleton style={styles.roomSkeleton} /></View>
                ))}
              </View>
            ) : !isConnected ? (
              <>
                {computers.map((computer) => (
                  <TouchableOpacity
                    key={computer.url}
                    style={styles.roomCard}
                    onPress={() => connectToServer(computer.url)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.roomCardLeft}>
                      <View style={styles.roomAvatar}><Server size={16} color={theme.colors.primary} /></View>
                      <View style={styles.roomInfoCol}>
                        <Text style={styles.roomName} numberOfLines={1}>{computer.name}</Text>
                        <Text style={styles.hostNameText}>Tap to connect</Text>
                      </View>
                    </View>
                    <ChevronRight size={16} color="#6b7280" />
                  </TouchableOpacity>
                ))}
                {isSearching && <Skeleton style={styles.roomSkeleton} />}
                <View style={styles.emptyRoomsCard}>
                  <Wifi size={36} color="#4b5563" />
                  <Text style={styles.emptyRoomsTitle}>
                    {isSearching ? 'Looking for computers…' : computers.length ? 'Choose a computer' : 'No computer found'}
                  </Text>
                  <Text style={styles.emptyRoomsSubtitle}>
                    Open Nearcast on a computer on the same Wi-Fi. You can also scan its QR code.
                  </Text>
                  {!isSearching && (
                    <TouchableOpacity style={[styles.startHostBtn, styles.searchBtn]} onPress={searchComputers}>
                      <RefreshCw size={16} color="#ffffff" />
                      <Text style={styles.startHostBtnText}>Find computers</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </>
            ) : lobbyState.rooms.length === 0 ? (
              <View style={styles.emptyRoomsCard}>
                <Radio size={36} color="#4b5563" />
                <Text style={styles.emptyRoomsTitle}>No one is sharing yet</Text>
                <Text style={styles.emptyRoomsSubtitle}>Rooms on your network appear here by themselves.</Text>
              </View>
            ) : (
              lobbyState.rooms.map((room) => (
                <TouchableOpacity
                  key={room.id}
                  style={styles.roomCard}
                  onPress={() => handleSelectRoom(room)}
                  disabled={!!pendingRoom}
                  activeOpacity={0.7}
                >
                  <View style={styles.roomCardLeft}>
                    <View
                      style={[
                        styles.roomAvatar,
                        room.isBroadcasting && styles.roomAvatarLive,
                      ]}
                    >
                      {room.isLocked ? (
                        <Lock size={16} color="#f59e0b" />
                      ) : (
                        <Radio
                          size={16}
                          color={room.isBroadcasting ? '#10b981' : theme.colors.primary}
                        />
                      )}
                    </View>

                    <View style={styles.roomInfoCol}>
                      <View style={styles.roomNameRow}>
                        <Text style={styles.roomName} numberOfLines={1}>
                          {room.id}
                        </Text>
                        {room.isBroadcasting && (
                          <View style={styles.liveTag}>
                            <View style={styles.liveTagDot} />
                            <Text style={styles.liveTagText}>LIVE</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.hostNameText}>
                        {room.isLocked ? 'Needs a password' : 'Open to everyone'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.roomCardRight}>
                    <View style={styles.participantPill}>
                      <Users size={12} color="#9ca3af" />
                      <Text style={styles.participantCountText}>
                        {room.participantsCount}
                      </Text>
                    </View>
                    {pendingRoom === room.id
                      ? <ActivityIndicator size="small" color={theme.colors.primary} />
                      : <ChevronRight size={16} color="#6b7280" />}
                  </View>
                </TouchableOpacity>
              ))
            )}
          </>
        ) : (
          /* NETWORK / CONNECTED MESH TAB */
          <View style={styles.networkTabContainer}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>THIS CONNECTION</Text>
            </View>

            <View style={styles.networkInfoCard}>
              <View style={styles.networkInfoRow}>
                <Server size={18} color={theme.colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.networkInfoLabel}>Nearcast computer</Text>
                  <Text style={styles.networkInfoValue}>{serverUrl || 'Not set. Scan the QR code on the computer.'}</Text>
                </View>
                <View
                  style={[
                    styles.statusPillSmall,
                    {
                      backgroundColor: isConnected
                        ? 'rgba(16, 185, 129, 0.15)'
                        : 'rgba(239, 68, 68, 0.15)',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillSmallText,
                      { color: isConnected ? '#10b981' : '#ef4444' },
                    ]}
                  >
                    {isConnected ? 'Connected' : 'Offline'}
                  </Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.networkInfoRow}>
                <User size={18} color="#a855f7" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.networkInfoLabel}>Your name</Text>
                  <Text style={styles.networkInfoValue}>{userName}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowSettings(true)}
                  style={styles.editIdentityBtn}
                >
                  <Text style={styles.editIdentityText}>Edit</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>ROOMS</Text>
            </View>

            {lobbyState.rooms.length === 0 ? (
              <View style={styles.emptyRoomsCard}>
                <Users size={32} color="#4b5563" />
                <Text style={styles.emptyRoomsTitle}>No rooms yet</Text>
                <Text style={styles.emptyRoomsSubtitle}>
                  Rooms show up here when someone creates one.
                </Text>
              </View>
            ) : (
              lobbyState.rooms.map((room) => (
                <View key={`mesh-${room.id}`} style={styles.meshCard}>
                  <View style={styles.meshCardHeader}>
                    <Text style={styles.meshRoomTitle}>{room.id}</Text>
                    <View style={styles.meshBadge}>
                      <Text style={styles.meshBadgeText}>
                        {room.participantsCount} in room
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.meshHostLine}>
                    Status: <Text style={{ color: '#f3f4f6' }}>{room.isBroadcasting ? 'Sharing now' : 'Not sharing yet'}</Text>
                  </Text>
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* 4. SEGREGATED SETTINGS MODAL */}
      <SettingsModal
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        serverUrl={serverUrl}
        onSaveServerUrl={(url) => {
          connectToServer(url);
        }}
        userName={userName}
        onSaveUserName={setUserName}
        isConnected={isConnected}
        onReconnect={() => connectToServer(serverUrl, userName)}
      />

      {/* 5. PASSWORD PROMPT MODAL */}
      <Modal
        visible={!!passwordModalRoom}
        transparent={true}
        animationType="fade"
        onRequestClose={closePasswordModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.passwordCard}>
            <View style={styles.passwordHeader}>
              <Lock size={20} color="#f59e0b" />
              <Text style={styles.passwordTitle}>Password needed</Text>
            </View>
            <Text style={styles.passwordSubtitle}>
              {passwordRequest?.wrong
                ? 'That password was not right. Try again.'
                : `"${passwordModalRoom}" is protected by the host.`}
            </Text>
            <TextInput
              style={styles.passwordInput}
              placeholder="Room password"
              placeholderTextColor={theme.colors.textMuted}
              secureTextEntry
              value={passwordInput}
              onChangeText={setPasswordInput}
              autoFocus
            />
            <View style={styles.passwordActions}>
              <TouchableOpacity
                style={styles.passwordCancelBtn}
                onPress={closePasswordModal}
              >
                <Text style={styles.passwordCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.passwordSubmitBtn}
                onPress={handleJoinWithPassword}
              >
                <Text style={styles.passwordSubmitText}>Join Room</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaContainer>
  );
};

const styles = StyleSheet.create({
  roomSkeleton: { height: 66, marginBottom: 10 },
  searchBtn: { marginTop: 14 },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingBottom: 40,
    gap: 14,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: theme.colors.primaryTint,
    borderWidth: 1,
    borderColor: theme.colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusDotOnline: {
    backgroundColor: '#10b981',
  },
  statusDotBusy: {
    backgroundColor: '#f59e0b',
  },
  statusDotOffline: {
    backgroundColor: '#ef4444',
  },
  statusLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#9ca3af',
    letterSpacing: 0.5,
  },
  settingsHeaderBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: 12,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 10,
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: '#fca5a5',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(17, 20, 32, 0.8)',
    borderRadius: 14,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 8,
  },
  tabItemActive: {
    backgroundColor: '#1a2035',
    borderWidth: 1,
    borderColor: theme.colors.primaryTint,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
  },
  tabTextActive: {
    color: '#f3f4f6',
  },
  tabBadge: {
    backgroundColor: theme.colors.primary,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  tabBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#ffffff',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#6b7280',
    letterSpacing: 1.5,
  },
  roomCountBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.primary,
  },
  actionGrid: {
    gap: 10,
  },
  qrCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121625',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.colors.primaryTint,
    gap: 14,
  },
  qrIconBadge: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTextCol: {
    flex: 1,
  },
  cardMainTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
  },
  cardSubTitle: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
  codeCard: {
    backgroundColor: '#121625',
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  codeInput: {
    flex: 1,
    backgroundColor: '#0c0e17',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    color: '#f3f4f6',
    fontSize: 14,
    fontWeight: '600',
    paddingHorizontal: 14,
    paddingVertical: 10,
    letterSpacing: 1,
  },
  codeJoinBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: {
    opacity: 0.5,
  },
  hostCard: {
    backgroundColor: '#121625',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
    gap: 12,
  },
  hostCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  hostBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hostTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
  },
  hostSubtitle: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
  hostInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  hostInput: {
    flex: 1,
    backgroundColor: '#0c0e17',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    color: '#f3f4f6',
    fontSize: 13,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  startHostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10b981',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 6,
  },
  startHostBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
  emptyRoomsCard: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#121625',
    borderRadius: 16,
    paddingVertical: 36,
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    gap: 8,
  },
  emptyRoomsTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f3f4f6',
    marginTop: 8,
  },
  emptyRoomsSubtitle: {
    fontSize: 12,
    color: '#9ca3af',
    textAlign: 'center',
    lineHeight: 18,
  },
  roomCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#121625',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  roomCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  roomAvatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#1a2033',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roomAvatarLive: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  roomInfoCol: {
    flex: 1,
  },
  roomNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  roomName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f3f4f6',
    maxWidth: 160,
  },
  liveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    gap: 4,
  },
  liveTagDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#10b981',
  },
  liveTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#10b981',
  },
  hostNameText: {
    fontSize: 11,
    color: '#9ca3af',
    marginTop: 2,
  },
  roomCardRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  participantPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a2033',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 5,
  },
  participantCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#d1d5db',
  },
  networkTabContainer: {
    gap: 14,
  },
  networkInfoCard: {
    backgroundColor: '#121625',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    gap: 12,
  },
  networkInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  networkInfoLabel: {
    fontSize: 11,
    color: '#9ca3af',
  },
  networkInfoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#f3f4f6',
    marginTop: 2,
  },
  statusPillSmall: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusPillSmallText: {
    fontSize: 11,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.border,
  },
  editIdentityBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  editIdentityText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9ca3af',
  },
  meshCard: {
    backgroundColor: '#121625',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    gap: 6,
  },
  meshCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  meshRoomTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
  meshBadge: {
    backgroundColor: theme.colors.primaryTint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  meshBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#60a5fa',
  },
  meshHostLine: {
    fontSize: 12,
    color: '#9ca3af',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  passwordCard: {
    width: '100%',
    backgroundColor: '#121625',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    gap: 14,
  },
  passwordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  passwordTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#ffffff',
  },
  passwordSubtitle: {
    fontSize: 12,
    color: '#9ca3af',
  },
  passwordInput: {
    backgroundColor: '#0c0e17',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    color: '#ffffff',
    fontSize: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  passwordActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  passwordCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
  },
  passwordCancelText: {
    color: '#9ca3af',
    fontWeight: '600',
  },
  passwordSubmitBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
  },
  passwordSubmitText: {
    color: '#ffffff',
    fontWeight: '700',
  },
});
