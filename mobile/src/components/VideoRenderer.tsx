/**
 * VideoRenderer.tsx — High-Performance Native WebRTC Video Player
 * Handles low-latency 60FPS RTCView rendering and standby HUD.
 */

import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { RTCView, MediaStream } from 'react-native-webrtc';
import { Cast, Wifi, ShieldAlert } from 'lucide-react-native';
import { theme } from '../styles/theme';
import type { ScaleMode } from '../types';

interface VideoRendererProps {
  stream: MediaStream | null;
  isBroadcasting: boolean;
  scaleMode: ScaleMode;
  isSelfSharing?: boolean;
}

export const VideoRenderer: React.FC<VideoRendererProps> = ({
  stream,
  isBroadcasting,
  scaleMode,
  isSelfSharing = false,
}) => {
  const streamURL = stream ? stream.toURL() : null;

  if (isSelfSharing) {
    return (
      <View style={styles.placeholderContainer}>
        <View style={[styles.radarRing, { borderColor: '#10b981' }]}>
          <View style={[styles.iconCircle, { backgroundColor: 'rgba(16, 185, 129, 0.2)' }]}>
            <Cast size={40} color="#10b981" />
          </View>
        </View>

        <Text style={[styles.title, { color: '#10b981' }]}>
          Streaming Mobile Screen
        </Text>

        <Text style={styles.subtitle}>
          Your phone screen is live and broadcasting to connected desktop and mobile peers over LAN.
        </Text>

        <View style={styles.badgeRow}>
          <View style={[styles.infoBadge, { borderColor: '#10b981' }]}>
            <Wifi size={13} color="#10b981" />
            <Text style={[styles.badgeText, { color: '#10b981' }]}>LAN Broadcast Live</Text>
          </View>
        </View>
      </View>
    );
  }

  if (streamURL && isBroadcasting) {
    return (
      <View style={styles.container}>
        <RTCView
          streamURL={streamURL}
          style={styles.rtcView}
          objectFit={scaleMode === 'fill' ? 'cover' : 'contain'}
          zOrder={0}
        />
      </View>
    );
  }

  return (
    <View style={styles.placeholderContainer}>
      <View style={styles.radarRing}>
        <View style={styles.iconCircle}>
          <Cast size={40} color={theme.colors.primary} />
        </View>
      </View>

      <Text style={styles.title}>
        {isBroadcasting ? 'Negotiating Video Stream...' : 'Broadcaster In Standby'}
      </Text>

      <Text style={styles.subtitle}>
        {isBroadcasting
          ? 'Establishing direct P2P link with host NVENC pipeline.'
          : 'The host has not started sharing their screen or camera yet.'}
      </Text>

      {isBroadcasting && (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Syncing WebRTC ICE candidates...</Text>
        </View>
      )}

      <View style={styles.badgeRow}>
        <View style={styles.infoBadge}>
          <Wifi size={13} color={theme.colors.live} />
          <Text style={styles.badgeText}>LAN Audio Mesh Active</Text>
        </View>
        <View style={styles.infoBadge}>
          <ShieldAlert size={13} color={theme.colors.textSecondary} />
          <Text style={styles.badgeText}>Direct P2P</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rtcView: {
    width: '100%',
    height: '100%',
  },
  placeholderContainer: {
    flex: 1,
    backgroundColor: theme.colors.bgApp,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  radarRing: {
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 1.5,
    borderColor: 'rgba(59, 130, 246, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    backgroundColor: 'rgba(59, 130, 246, 0.05)',
  },
  iconCircle: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: theme.colors.bgCard,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.colors.text,
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: 0.3,
  },
  subtitle: {
    fontSize: 13,
    color: theme.colors.textMuted,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 19,
    marginBottom: 20,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 20,
  },
  loadingText: {
    fontSize: 12,
    color: theme.colors.primary,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  infoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.bgElevated,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  badgeText: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    fontWeight: '500',
  },
});
