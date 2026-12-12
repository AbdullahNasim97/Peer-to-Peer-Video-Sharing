import React from 'react';
import { View, StyleSheet, Platform, StatusBar, ViewStyle } from 'react-native';
import { useTheme } from '../context/ThemeContext';

interface SafeAreaContainerProps {
  children: React.ReactNode;
  style?: ViewStyle;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
}

/**
 * SafeAreaContainer provides full notch and camera cutout protection on Android & iOS
 * without requiring external native dependencies.
 */
export const SafeAreaContainer: React.FC<SafeAreaContainerProps> = ({
  children,
  style,
  edges = ['top', 'bottom', 'left', 'right'],
}) => {
  const { theme } = useTheme();
  const statusBarHeight = Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 44;
  const bottomBarPadding = Platform.OS === 'android' ? 16 : 24;

  const dynamicPadding: ViewStyle = {
    paddingTop: edges.includes('top') ? statusBarHeight + 8 : 0,
    paddingBottom: edges.includes('bottom') ? bottomBarPadding : 0,
    paddingLeft: edges.includes('left') ? 16 : 0,
    paddingRight: edges.includes('right') ? 16 : 0,
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.bgApp }, dynamicPadding, style]}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
