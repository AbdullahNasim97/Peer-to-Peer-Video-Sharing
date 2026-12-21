/**
 * App.tsx — Nearcast Mobile Root Application Entry
 */

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NearcastProvider, useNearcast } from './src/context/NearcastContext';
import { LobbyScreen } from './src/screens/LobbyScreen';
import { ViewerScreen } from './src/screens/ViewerScreen';
import { QrScannerScreen } from './src/screens/QrScannerScreen';
import { SplashScreen } from './src/components/SplashScreen';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { theme as defaultTheme } from './src/styles/theme';

function MainNavigator() {
  const { roomState, setServerUrl, connectToServer, joinRoom } = useNearcast();
  const { theme, themeId } = useTheme();
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  const [isSplashVisible, setIsSplashVisible] = useState(true);

  const handleScanSuccess = ({
    serverUrl,
    roomId,
  }: {
    serverUrl?: string;
    roomId?: string;
  }) => {
    setIsQrScannerOpen(false);

    if (serverUrl) {
      setServerUrl(serverUrl);
      connectToServer(serverUrl);
    }

    if (roomId) {
      setTimeout(() => {
        joinRoom(roomId);
      }, 500);
    }
  };

  return (
    <View style={[styles.rootContainer, { backgroundColor: theme.colors.bgApp }]}>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} translucent backgroundColor="transparent" />

      {/* Main Screens */}
      {isQrScannerOpen ? (
        <QrScannerScreen
          onScanSuccess={handleScanSuccess}
          onClose={() => setIsQrScannerOpen(false)}
        />
      ) : roomState ? (
        <ViewerScreen key={themeId} />
      ) : (
        <LobbyScreen key={themeId} onOpenQrScanner={() => setIsQrScannerOpen(true)} />
      )}

      {/* Branded Startup Splash Overlay */}
      {isSplashVisible && (
        <SplashScreen onFinish={() => setIsSplashVisible(false)} />
      )}
    </View>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <NearcastProvider>
        <MainNavigator />
      </NearcastProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#07080c',
  },
});
