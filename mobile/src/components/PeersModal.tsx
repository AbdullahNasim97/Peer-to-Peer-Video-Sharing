import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
} from 'react-native';
import {
  X,
  Users,
  Mic,
  MicOff,
  Crown,
  Cast,
  Wifi,
  ShieldCheck,
  Signal,
} from 'lucide-react-native';
import { theme } from '../styles/theme';
import type { RoomParticipant } from '../types';

interface PeersModalProps {
  visible: boolean;
  onClose: () => void;
  participants: RoomParticipant[];
  currentUserId?: string;
  broadcasterId?: string | null;
}

export const PeersModal: React.FC<PeersModalProps> = ({
  visible,
  onClose,
  participants,
  currentUserId,
  broadcasterId,
}) => {
  const renderItem = ({ item }: { item: RoomParticipant }) => {
    const isMe = item.id === currentUserId;
    const isSpeaking = item.micEnabled && !item.isMutedByHost;
    const isBroadcasting = item.id === broadcasterId;

    return (
      <View style={[styles.peerCard, isSpeaking && styles.peerCardSpeaking]}>
        <View style={styles.peerLeft}>
          {/* Avatar with dynamic ring */}
          <View
            style={[
              styles.avatar,
              item.isHost && styles.avatarHost,
              isSpeaking && styles.avatarSpeaking,
            ]}
          >
            {item.isHost ? (
              <Crown size={18} color="#fbbf24" />
            ) : isBroadcasting ? (
              <Cast size={16} color="#10b981" />
            ) : (
              <ShieldCheck size={16} color={theme.colors.primary} />
            )}
          </View>

          <View style={styles.peerInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.peerName} numberOfLines={1}>
                {item.name || 'Anonymous Peer'}
              </Text>
              {isMe && (
                <View style={styles.youBadge}>
                  <Text style={styles.youText}>YOU</Text>
                </View>
              )}
            </View>

            <View style={styles.roleRow}>
              <Text style={styles.peerRole}>
                {item.isHost
                  ? '👑 Room Host'
                  : isBroadcasting
                  ? '📡 Screen Presenter'
                  : '👤 Participant'}
              </Text>
              <View style={styles.meshDot} />
              <View style={styles.signalBadge}>
                <Signal size={10} color="#10b981" />
                <Text style={styles.signalText}>Direct P2P</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Right Status */}
        <View style={styles.peerRight}>
          <View
            style={[
              styles.micStatus,
              isSpeaking ? styles.micActive : styles.micMuted,
            ]}
          >
            {isSpeaking ? (
              <Mic size={14} color="#10b981" />
            ) : (
              <MicOff size={14} color="#ef4444" />
            )}
            <Text
              style={[
                styles.micText,
                isSpeaking ? styles.micTextActive : styles.micTextMuted,
              ]}
            >
              {item.isMutedByHost
                ? 'Host Muted'
                : isSpeaking
                ? 'Speaking'
                : 'Muted'}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.headerIcon}>
                <Users size={18} color={theme.colors.primary} />
              </View>
              <View>
                <Text style={styles.title}>Connected Participants</Text>
                <Text style={styles.subtitle}>
                  {participants.length} {participants.length === 1 ? 'Peer' : 'Peers'} in Mesh Session
                </Text>
              </View>
            </View>

            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <X size={18} color="#9ca3af" />
            </TouchableOpacity>
          </View>

          {/* List */}
          <FlatList
            data={participants}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Users size={36} color={theme.colors.textMuted} />
                <Text style={styles.emptyText}>No other participants in room yet</Text>
              </View>
            }
          />

          {/* Footer Mesh Info */}
          <View style={styles.footer}>
            <Wifi size={14} color="#10b981" />
            <Text style={styles.footerText}>
              Decentralized LAN WebRTC Audio Mesh Active
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 6, 10, 0.85)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    height: '70%',
    backgroundColor: '#0c0f17',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: '#111522',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  subtitle: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  listContent: {
    padding: 16,
    flexGrow: 1,
  },
  separator: {
    height: 8,
  },
  peerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#131724',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  peerCardSpeaking: {
    borderColor: 'rgba(16, 185, 129, 0.5)',
    backgroundColor: 'rgba(16, 185, 129, 0.05)',
  },
  peerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#1c2235',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarHost: {
    borderColor: 'rgba(251, 191, 36, 0.4)',
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
  },
  avatarSpeaking: {
    borderColor: '#10b981',
    borderWidth: 2,
  },
  peerInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  peerName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f3f4f6',
    maxWidth: 160,
  },
  youBadge: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  youText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#60a5fa',
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
    gap: 6,
  },
  peerRole: {
    fontSize: 11,
    color: theme.colors.textMuted,
  },
  meshDot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#4b5563',
  },
  signalBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  signalText: {
    fontSize: 10,
    color: '#10b981',
    fontWeight: '500',
  },
  peerRight: {
    alignItems: 'flex-end',
  },
  micStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  micActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
  },
  micMuted: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
  },
  micText: {
    fontSize: 11,
    fontWeight: '600',
  },
  micTextActive: {
    color: '#10b981',
  },
  micTextMuted: {
    color: '#ef4444',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 12,
  },
  emptyText: {
    fontSize: 13,
    color: theme.colors.textMuted,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: '#0a0d14',
    gap: 8,
  },
  footerText: {
    fontSize: 11,
    color: '#9ca3af',
  },
});
