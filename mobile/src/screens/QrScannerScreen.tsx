/**
 * QrScannerScreen.tsx — Instant QR Code Scanner for Pairing & Joining
 * Powered by expo-camera to scan desktop/host pairing codes.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  StatusBar,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { X, Flashlight, Camera as CameraIcon } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { SafeAreaContainer } from '../components/SafeAreaContainer';
import { theme } from '../styles/theme';

interface QrScannerScreenProps {
  onScanSuccess: (data: { serverUrl?: string; roomId?: string }) => void;
  onClose: () => void;
}

export const QrScannerScreen: React.FC<QrScannerScreenProps> = ({
  onScanSuccess,
  onClose,
}) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [scanned, setScanned] = useState(false);

  const handleBarCodeScanned = ({ data }: { data: string }) => {
    if (scanned) return;
    setScanned(true);

    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {}

    console.log('[QRScanner] Scanned code:', data);

    let serverUrl: string | undefined;
    let roomId: string | undefined;

    try {
      if (data.startsWith('http://') || data.startsWith('https://')) {
        const parsed = new URL(data);
        // The app talks to the plain HTTP port: phones reject the self-signed HTTPS
        // certificate, and 5173 is only the development page.
        const webPort = parsed.protocol === 'https:' || ['', '3001', '5173'].includes(parsed.port);
        serverUrl = `http://${parsed.hostname}:${webPort ? '3002' : parsed.port}`;

        // Room links look like http://<computer>:3002/#Room%20Name
        const room = data.split('#')[1] || parsed.searchParams.get('room');
        if (room) roomId = decodeURIComponent(room);
      } else if (/^[\w.-]+:\d+$/.test(data)) {
        // e.g. 192.168.1.50:3002
        serverUrl = `http://${data}`;
      } else {
        // Raw room code
        roomId = data;
      }
    } catch (err) {
      roomId = data;
    }

    onScanSuccess({ serverUrl, roomId });
  };

  if (!permission) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.permissionText}>Loading camera permissions...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaContainer style={styles.centerContainer}>
        <View style={styles.permissionCard}>
          <CameraIcon size={44} color={theme.colors.primary} />
          <Text style={styles.permissionTitle}>Camera Access Required</Text>
          <Text style={styles.permissionDesc}>
            Nearcast needs camera access to scan your computer screen's QR code for instant zero-config pairing.
          </Text>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={requestPermission}
          >
            <Text style={styles.actionBtnText}>Grant Camera Permission</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelBtnText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaContainer>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        enableTorch={torch}
        barcodeScannerSettings={{
          barcodeTypes: ['qr'],
        }}
        onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
      />

      <SafeAreaContainer style={styles.overlay}>
        {/* Top Control Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onClose} style={styles.circleBtn}>
            <X size={22} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.topTitle}>Scan Host QR Code</Text>
          <TouchableOpacity
            onPress={() => setTorch(!torch)}
            style={[styles.circleBtn, torch && styles.circleBtnActive]}
          >
            <Flashlight size={20} color={torch ? theme.colors.live : '#ffffff'} />
          </TouchableOpacity>
        </View>

        {/* Target Reticle */}
        <View style={styles.reticleContainer}>
          <View style={styles.reticle}>
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
          </View>
          <Text style={styles.reticleHint}>
            Point camera at the QR code shown in Nearcast desktop
          </Text>
        </View>

        {/* Bottom Helper */}
        <View style={styles.bottomBar}>
          <Text style={styles.bottomHelpText}>
            Ensure your phone and host PC are on the same Wi-Fi network.
          </Text>
        </View>
      </SafeAreaContainer>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  centerContainer: {
    flex: 1,
    backgroundColor: theme.colors.bgApp,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  permissionCard: {
    backgroundColor: theme.colors.bgCard,
    borderRadius: theme.radius.xl,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
    width: '100%',
    maxWidth: 340,
  },
  permissionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.colors.text,
    marginTop: 16,
    marginBottom: 8,
  },
  permissionDesc: {
    fontSize: 13,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 24,
  },
  permissionText: {
    color: theme.colors.textSecondary,
    fontSize: 14,
  },
  actionBtn: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: theme.radius.md,
    width: '100%',
    alignItems: 'center',
    marginBottom: 10,
  },
  actionBtnText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 14,
  },
  cancelBtn: {
    paddingVertical: 10,
    width: '100%',
    alignItems: 'center',
  },
  cancelBtnText: {
    color: theme.colors.textSecondary,
    fontSize: 14,
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  circleBtnActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.3)',
  },
  reticleContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticle: {
    width: 250,
    height: 250,
    borderRadius: 24,
    position: 'relative',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  corner: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: theme.colors.primary,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 16,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 16,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 16,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 16,
  },
  reticleHint: {
    color: '#ffffff',
    fontSize: 13,
    marginTop: 20,
    textAlign: 'center',
    maxWidth: 240,
    fontWeight: '500',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  bottomBar: {
    paddingHorizontal: 24,
    paddingBottom: 24,
    alignItems: 'center',
  },
  bottomHelpText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    textAlign: 'center',
  },
});
