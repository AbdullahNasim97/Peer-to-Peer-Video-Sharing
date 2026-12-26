import React, { useEffect, useState } from 'react';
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
import { useNearcast } from '../context/NearcastContext';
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
  const { startMuted, setStartMuted } = useNearcast();

  // Show the current values each time it opens (a QR scan may have changed them).
  useEffect(() => {
    if (!visible) return;
    setTempUrl(serverUrl);
    setTempName(userName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const handleSave = () => {
    const trimmedUrl = tempUrl.trim();
    const trimmedName = tempName.trim();

    if (!trimmedUrl) {
      Alert.alert('Address needed', 'Scan the QR code on the computer, or type its address.');
      return;
    }

    if (trimmedName && trimmedName !== userName) onSaveUserName(trimmedName);
    // Reconnecting drops the current room, so only do it for a new address.
    if (trimmedUrl !== serverUrl || !isConnected) onSaveServerUrl(trimmedUrl);
    onClose();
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
              <Text style={styles.title}>Settings</Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose} accessibilityLabel="Close">
              <X size={18} color="#9ca3af" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
            {/* Section 1: User Profile */}
            <View style={styles.section}>
              <Text style={styles.sectionHeader}>YOUR NAME</Text>
              <View style={styles.card}>
                <View style={styles.inputRow}>
                  <User size={16} color={theme.colors.primary} />
                  <View style={styles.inputCol}>
                    <Text style={styles.inputLabel}>Name others see</Text>
                    <TextInput
                      style={styles.textInput}
                      value={tempName}
                      onChangeText={setTempName}
                      placeholder="e.g. My Phone"
                      placeholderTextColor={theme.colors.textMuted}
                    />
                  </View>
                </View>
              </View>
            </View>

            {/* Section 2: Network & Signaling Server */}
            <View style={styles.section}>
              <Text style={styles.sectionHeader}>NEARCAST COMPUTER</Text>
              <View style={styles.card}>
                <View style={styles.inputRow}>
                  <Server size={16} color={theme.colors.primary} />
                  <View style={styles.inputCol}>
                    <Text style={styles.inputLabel}>Address (scanning the QR code fills this in)</Text>
                    <TextInput
                      style={styles.textInput}
                      value={tempUrl}
                      onChangeText={setTempUrl}
                      placeholder="http://192.168.1.20:3002"
                      placeholderTextColor={theme.colors.textMuted}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </View>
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
                      {isConnected ? 'Connected' : 'Not connected'}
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
              <Text style={styles.sectionHeader}>MICROPHONE</Text>
              <View style={styles.card}>
                <View style={styles.toggleRow}>
                  <View style={styles.toggleLeft}>
                    <Volume2 size={16} color="#10b981" />
                    <View>
                      <Text style={styles.toggleTitle}>Join with microphone off</Text>
                      <Text style={styles.toggleDesc}>You can turn it on in the room</Text>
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

            {/* Visual Themes Selector */}
            <View style={styles.section}>
              <Text style={styles.sectionHeader}>THEME</Text>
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
          </ScrollView>

          {/* Bottom Action Footer */}
          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <CheckCircle size={16} color="#ffffff" />
              <Text style={styles.saveBtnText}>Save</Text>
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
    backgroundColor: theme.colors.primaryTint,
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
