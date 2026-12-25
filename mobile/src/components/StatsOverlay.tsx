/**
 * StatsOverlay.tsx — Real-Time WebRTC Diagnostics HUD
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Activity, Zap, Cpu } from 'lucide-react-native';
import { theme } from '../styles/theme';
import type { StreamStats } from '../types';

interface StatsOverlayProps {
  stats: StreamStats | null;
  visible: boolean;
  /** Distance from the top, below the room buttons. */
  top: number;
}

export const StatsOverlay: React.FC<StatsOverlayProps> = ({ stats, visible, top }) => {
  if (!visible || !stats) return null;

  return (
    <View style={[styles.hudContainer, { top }]}>
      <View style={styles.hudHeader}>
        <Activity size={12} color={theme.colors.live} />
        <Text style={styles.hudTitle}>QUALITY</Text>
      </View>

      <View style={styles.grid}>
        <View style={styles.metric}>
          <Text style={styles.label}>SPEED</Text>
          <Text style={styles.value}>{stats.bitrate} kbps</Text>
        </View>

        <View style={styles.metric}>
          <Text style={styles.label}>FPS</Text>
          <Text style={[styles.value, { color: stats.fps >= 50 ? theme.colors.live : theme.colors.warning }]}>
            {stats.fps}
          </Text>
        </View>

        <View style={styles.metric}>
          <Text style={styles.label}>RESOLUTION</Text>
          <Text style={styles.value}>{stats.res}</Text>
        </View>

        <View style={styles.metric}>
          <Text style={styles.label}>LOST</Text>
          <Text style={[styles.value, { color: stats.packetLoss > 2 ? theme.colors.danger : theme.colors.text }]}>
            {stats.packetLoss}%
          </Text>
        </View>

        <View style={styles.metric}>
          <Text style={styles.label}>DELAY SHIFT</Text>
          <Text style={styles.value}>{stats.jitter} ms</Text>
        </View>

        <View style={styles.metric}>
          <Text style={styles.label}>CODEC</Text>
          <Text style={styles.value}>{stats.codec}</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  hudContainer: {
    position: 'absolute',
    left: 16,
    backgroundColor: 'rgba(9, 10, 15, 0.88)',
    borderRadius: theme.radius.md,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    zIndex: 999,
    width: 220,
  },
  hudHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    paddingBottom: 4,
  },
  hudTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: theme.colors.textSecondary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 6,
    columnGap: 12,
  },
  metric: {
    width: '45%',
  },
  label: {
    fontSize: 9,
    fontWeight: '600',
    color: theme.colors.textMuted,
    letterSpacing: 0.5,
  },
  value: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.text,
    fontFamily: theme.typography.mono,
  },
});
