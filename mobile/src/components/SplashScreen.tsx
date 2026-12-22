import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  StatusBar,
  Dimensions,
} from 'react-native';
import { Radio, Zap, Shield, Wifi } from 'lucide-react-native';
import { theme } from '../styles/theme';

const { width } = Dimensions.get('window');

interface SplashScreenProps {
  onFinish?: () => void;
  statusText?: string;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onFinish,
  statusText = 'Initializing P2P WebRTC Engine...',
}) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Fade & Scale in
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
        easing: Easing.out(Easing.cubic),
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();

    // Pulse radar loop
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.25,
          duration: 1200,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          easing: Easing.in(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();

    // Auto finish after 1.8s
    const timer = setTimeout(() => {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }).start(() => {
        onFinish?.();
      });
    }, 1800);

    return () => {
      clearTimeout(timer);
      pulseLoop.stop();
    };
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Decorative Background Glows */}
      <View style={styles.glowTop} />
      <View style={styles.glowBottom} />

      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        {/* Pulsing Logo Circle */}
        <View style={styles.logoContainer}>
          <Animated.View
            style={[
              styles.pulseRing,
              {
                transform: [{ scale: pulseAnim }],
                opacity: pulseAnim.interpolate({
                  inputRange: [1, 1.25],
                  outputRange: [0.6, 0.1],
                }),
              },
            ]}
          />
          <View style={styles.logoBadge}>
            <Radio size={42} color={theme.colors.primary} />
          </View>
        </View>

        {/* Branding */}
        <Text style={styles.brandTitle}>NEARCAST</Text>
        <Text style={styles.brandSubtitle}>Peer-to-Peer Video & Screen Share</Text>

        {/* Feature Badges */}
        <View style={styles.badgeRow}>
          <View style={styles.featureBadge}>
            <Zap size={12} color="#10b981" />
            <Text style={styles.badgeText}>LAN Mesh</Text>
          </View>
          <View style={styles.featureBadge}>
            <Shield size={12} color={theme.colors.primary} />
            <Text style={styles.badgeText}>WebRTC</Text>
          </View>
          <View style={styles.featureBadge}>
            <Wifi size={12} color="#a855f7" />
            <Text style={styles.badgeText}>0-Hop Direct</Text>
          </View>
        </View>

        {/* Status Line */}
        <View style={styles.statusBox}>
          <View style={styles.dotPulse} />
          <Text style={styles.statusText}>{statusText}</Text>
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#07080c',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  glowTop: {
    position: 'absolute',
    top: -100,
    left: -50,
    width: width * 0.8,
    height: width * 0.8,
    borderRadius: (width * 0.8) / 2,
    backgroundColor: theme.colors.primaryTint,
  },
  glowBottom: {
    position: 'absolute',
    bottom: -80,
    right: -40,
    width: width * 0.8,
    height: width * 0.8,
    borderRadius: (width * 0.8) / 2,
    backgroundColor: 'rgba(16, 185, 129, 0.06)',
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  logoContainer: {
    width: 110,
    height: 110,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  pulseRing: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 2,
    borderColor: theme.colors.primary,
  },
  logoBadge: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: 'rgba(24, 28, 44, 0.9)',
    borderWidth: 1.5,
    borderColor: theme.colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 4,
    marginBottom: 6,
  },
  brandSubtitle: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    letterSpacing: 0.5,
    marginBottom: 28,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 40,
  },
  featureBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#d1d5db',
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(17, 20, 32, 0.8)',
    borderWidth: 1,
    borderColor: theme.colors.primaryTint,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  dotPulse: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10b981',
  },
  statusText: {
    fontSize: 12,
    color: '#9ca3af',
    fontWeight: '500',
  },
});
