import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { theme } from '../styles/theme';

/** A softly pulsing block in the place of something that is still loading. */
export const Skeleton: React.FC<{ style?: StyleProp<ViewStyle> }> = ({ style }) => {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const to = (toValue: number) => Animated.timing(opacity, { toValue, duration: 750, useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([to(1), to(0.45)]));
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return <Animated.View style={[styles.block, style, { opacity }]} />;
};

const styles = StyleSheet.create({
  block: {
    backgroundColor: theme.colors.bgElevated,
    borderRadius: theme.radius.md,
  },
});
