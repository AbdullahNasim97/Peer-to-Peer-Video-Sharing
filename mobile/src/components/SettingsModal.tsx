import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Switch,
  Alert,
} from 'react-native';
import {
  X,
  Settings,
  Server,
  User,
  Sliders,
  Cpu,
  RefreshCw,
  CheckCircle,
  Wifi,
  Volume2,
  Tv,
  Palette,
  Check,
} from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { theme } from '../styles/theme';

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  serverUrl: string;
  onSaveServerUrl: (url: string) => void;
  userName: string;
  onSaveUserName: (name: string) => void;
  isConnected: boolean;
  onReconnect: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  onClose,
  serverUrl,
  onSaveServerUrl,
  userName,
  onSaveUserName,
  isConnected,
  onReconnect,
}) => {
  const { theme: activeTheme, themeId, setTheme, availableThemes } = useTheme();
  const [tempUrl, setTempUrl] = useState(serverUrl);
  const [tempName, setTempName] = useState(userName);
  const [highFpsMode, setHighFpsMode] = useState(false);
  const [startMuted, setStartMuted] = useState(false);

  const handleSave = () => {
    const trimmedUrl = tempUrl.trim();
    const trimmedName = tempName.trim();

    if (!trimmedUrl) {
      Alert.alert('Invalid URL', 'Signaling server URL cannot be empty.');
      return;
    }

    onSaveServerUrl(trimmedUrl);
    if (trimmedName) {
      onSaveUserName(trimmedName);
    }
    onClose();
  };

  const handlePreset = (port: number, protocol: 'http' | 'https') => {
    try {
      const parsed = new URL(tempUrl);
      const host = parsed.hostname || '192.168.100.102';
      setTempUrl(`${protocol}://${host}:${port}`);
    } catch {
      setTempUrl(`${protocol}://192.168.100.102:${port}`);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <View style={styles.iconBadge}>
                <Settings size={18} color={activeTheme.colors.primary} />
              </View>
              <Text style={styles.title}>Application Settings</Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <X size={18} color="#9ca3af" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
            {/* Visual Themes Selector */}
            <View style={styles.section}>
              <Text style={styles.sectionHeader}>VISUAL THEME</Text>
              <View style={styles.card}>
                <View style={styles.themeGrid}>
                  {availableThemes.map((t) => {
                    const isSelected = themeId === t.id;
                    return (
                      <TouchableOpacity
                        key={t.id}
                        style={[
                          styles.themeCard,
                          {
                            backgroundColor: t.colors.bgApp,
                            borderColor: isSelected ? t.colors.primary : t.colors.border,
                          },
                          isSelected && styles.themeCardActive,
                        ]}
                        onPress={() => setTheme(t.id)}
                      >
                        <View style={styles.themeTopRow}>
                          <Text style={[styles.themeName, { color: t.colors.text }]}>
                            {t.name}
                          </Text>
                          {isSelected && <Check size={14} color={t.colors.primary} />}
                        </View>
                        <Text style={[styles.themeDesc, { color: t.colors.textSecondary }]} numberOfLines={2}>
                          {t.description}
                        </Text>
                        <View style={styles.swatchRow}>
                          <View style={[styles.swatchDot, { backgroundColor: t.colors.bgApp }]} />
                          <View style={[styles.swatchDot, { backgroundColor: t.colors.bgCard }]} />
                          <View style={[styles.swatchDot, { backgroundColor: t.colors.primary }]} />
                          <View style={[styles.swatchDot, { backgroundColor: t.colors.accent }]} />
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* Section 1: User Profile */}
            <View style={styles.section}>
              <Text style={styles.sectionHeader}>USER IDENTITY</Text>
              <View style={styles.card}>
                <View style={styles.inputRow}>
                  <User size={16} color={theme.colors.primary} />
                  <View style={styles.inputCol}>
                    <Text style={styles.inputLabel}>Display Name</Text>
                    <TextInput
                      style={styles.textInput}
                      value={tempName}
                      onChangeText={setTempName}
                      placeholder="e.g. Pixel User"
                      placeholderTextColor={theme.colors.textMuted}
                    />
                  </View>
                </View>
              </View>
            </View>

            {/* Section 2: Network & Signaling Server */}
            <View style={styles.section}>
              <Text style={styles.sectionHeader}>SIGNALING & NETWORK</Text>
              <View style={styles.card}>
                <View style={styles.inputRow}>
                  <Server size={16} color={theme.colors.primary} />
                  <View style={styles.inputCol}>
                    <Text style={styles.inputLabel}>Signaling Server URL</Text>
                    <TextInput
                      style={styles.textInput}
                      value={tempUrl}
                      onChangeText={setTempUrl}
                      placeholder="http://192.168.100.102:3002"
                      placeholderTextColor={theme.colors.textMuted}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </View>
                </View>

                {/* Quick Port Switcher */}
                <Text style={styles.subLabel}>Quick Presets:</Text>
                <View style={styles.presetRow}>
                  <TouchableOpacity
                    style={[styles.presetChip, tempUrl.includes(':3002') && styles.presetChipActive]}
                    onPress={() => handlePreset(3002, 'http')}
                  >
                    <Text style={styles.presetText}>HTTP Port 3002 (LAN Recommended)</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.presetChip, tempUrl.includes(':3001') && styles.presetChipActive]}
                    onPress={() => handlePreset(3001, 'https')}
                  >
                    <Text style={styles.presetText}>HTTPS Port 3001 (SSL)</Text>
                  </TouchableOpacity>
                </View>

                {/* Server Status Indicator */}
                <View style={styles.serverStatusRow}>
                  <View style={styles.statusBadge}>
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: isConnected ? '#10b981' : '#ef4444' },
                      ]}
                    />
                    <Text style={styles.statusLabel}>
                      {isConnected ? 'Connected to Signaling' : 'Disconnected'}
                    </Text>
                  </View>
                  <TouchableOpacity style={styles.reconnectBtn} onPress={onReconnect}>
                    <RefreshCw size={14} color="#ffffff" />
                    <Text style={styles.reconnectBtnText}>Reconnect</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Section 3: Media & Streaming Preferences */}
            <View style={styles.section}>
              <Text style={styles.sectionHeader}>STREAMING PREFERENCES</Text>
              <View style={styles.card}>
                <View style={styles.toggleRow}>
                  <View style={styles.toggleLeft}>
                    <Tv size={16} color="#a855f7" />
                    <View>
                      <Text style={styles.toggleTitle}>High-Framerate Mode (60 FPS)</Text>
                      <Text style={styles.toggleDesc}>Smoother screen share on fast LANs</Text>
                    </View>
                  </View>
                  <Switch
                    value={highFpsMode}
                    onValueChange={setHighFpsMode}
                    thumbColor={highFpsMode ? '#3b82f6' : '#6b7280'}
                    trackColor={{ false: '#23293f', true: 'rgba(59, 130, 246, 0.4)' }}
                  />
                </View>

                <View style={[styles.toggleRow, { borderTopWidth: 1, borderTopColor: theme.colors.border }]}>
                  <View style={styles.toggleLeft}>
                    <Volume2 size={16} color="#10b981" />
                    <View>
                      <Text style={styles.toggleTitle}>Join Rooms Muted</Text>
                      <Text style={styles.toggleDesc}>Keep microphone muted upon entry</Text>
                    </View>
                  </View>
                  <Switch
                    value={startMuted}
                    onValueChange={setStartMuted}
                    thumbColor={startMuted ? '#10b981' : '#6b7280'}
                    trackColor={{ false: '#23293f', true: 'rgba(16, 185, 129, 0.4)' }}
                  />
                </View>
              </View>
            </View>

            {/* Section 4: System & Diagnostics */}
            <View style={styles.section}>
              <Text style={styles.sectionHeader}>DIAGNOSTICS & ENGINE</Text>
              <View style={styles.card}>
                <View style={styles.infoRow}>
                  <Text style={styles.infoKey}>WebRTC Engine</Text>
                  <Text style={styles.infoVal}>v124.0.5 (Native C++)</Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoKey}>Screen Capture</Text>
                  <Text style={styles.infoVal}>MediaProjection Foreground Svc</Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoKey}>Signaling Transport</Text>
                  <Text style={styles.infoVal}>Socket.IO v4.8 (Dual Polling/WS)</Text>
                </View>
              </View>
            </View>
          </ScrollView>

          {/* Bottom Action Footer */}
          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <CheckCircle size={16} color="#ffffff" />
              <Text style={styles.saveBtnText}>Save Preferences</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(4, 5, 8, 0.85)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    height: '85%',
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
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#ffffff',
  },
  closeBtn: {
    padding: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: 20,
    paddingBottom: 40,
    gap: 20,
  },
  section: {
    gap: 8,
  },
  sectionHeader: {
    fontSize: 11,
    fontWeight: '800',
    color: '#6b7280',
    letterSpacing: 1.5,
  },
  card: {
    backgroundColor: '#141824',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    padding: 16,
    gap: 12,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  inputCol: {
    flex: 1,
  },
  inputLabel: {
    fontSize: 11,
    color: '#9ca3af',
    marginBottom: 4,
  },
  textInput: {
    backgroundColor: '#0c0e17',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    color: '#f3f4f6',
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  subLabel: {
    fontSize: 11,
    color: '#9ca3af',
    marginTop: 4,
  },
  presetRow: {
    flexDirection: 'column',
    gap: 6,
  },
  presetChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#0c0e17',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  presetChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
  },
  presetText: {
    fontSize: 12,
    color: '#d1d5db',
    fontWeight: '500',
  },
  serverStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    marginTop: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLabel: {
    fontSize: 12,
    color: '#9ca3af',
  },
  reconnectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
  },
  reconnectBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ffffff',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  toggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  toggleTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#f3f4f6',
  },
  toggleDesc: {
    fontSize: 11,
    color: '#9ca3af',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  infoKey: {
    fontSize: 12,
    color: '#9ca3af',
  },
  infoVal: {
    fontSize: 12,
    color: '#d1d5db',
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: '#111522',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#9ca3af',
    fontWeight: '600',
    fontSize: 14,
  },
  saveBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: theme.colors.primary,
    gap: 8,
  },
  saveBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  themeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  themeCard: {
    width: '48%',
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 10,
    gap: 6,
  },
  themeCardActive: {
    borderWidth: 2,
  },
  themeTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  themeName: {
    fontSize: 13,
    fontWeight: '700',
  },
  themeDesc: {
    fontSize: 10,
    lineHeight: 14,
  },
  swatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  swatchDot: {
    width: 14,
    height: 14,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
});
