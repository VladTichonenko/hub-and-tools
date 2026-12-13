import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, useWindowDimensions } from 'react-native';
import { canvas, portalBackground } from '../theme';

const useNativeDriver = Platform.OS !== 'web';

export function BrowserSkeleton({ revealing, reduceMotion, onRevealed }: {
  revealing: boolean;
  reduceMotion: boolean;
  onRevealed: () => void;
}) {
  const { width } = useWindowDimensions();
  const glowWidth = Math.min(440, width * 0.74);
  const [opacity] = useState(() => new Animated.Value(1));
  const [sweep] = useState(() => new Animated.Value(0));
  const [glowOpacity] = useState(() => sweep.interpolate({
    inputRange: [0, 0.12, 0.82, 1],
    outputRange: [0, 1, 1, 0],
  }));
  const glowPosition = useMemo(() => sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-glowWidth * 0.6, width - glowWidth * 0.4],
  }), [glowWidth, sweep, width]);

  useEffect(() => {
    if (reduceMotion || revealing) return;
    sweep.setValue(0);
    const loop = Animated.loop(Animated.timing(sweep, {
      toValue: 1,
      duration: 2800,
      easing: Easing.linear,
      isInteraction: false,
      useNativeDriver,
    }));
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, revealing, sweep]);

  useEffect(() => {
    if (!revealing) {
      opacity.setValue(1);
      return;
    }
    if (reduceMotion) {
      onRevealed();
      return;
    }

    const fade = Animated.timing(opacity, {
      toValue: 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      isInteraction: false,
      useNativeDriver,
    });
    const frame = requestAnimationFrame(() => {
      fade.start(({ finished }) => { if (finished) onRevealed(); });
    });
    return () => {
      cancelAnimationFrame(frame);
      fade.stop();
    };
  }, [onRevealed, opacity, reduceMotion, revealing]);

  return (
    <Animated.View
      testID="webview-skeleton"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.overlay, { opacity }]}
    >
      <LinearGradient {...portalBackground} style={StyleSheet.absoluteFill} />
      <Animated.View
        pointerEvents="none"
        style={[styles.sweep, {
          width: glowWidth,
          opacity: reduceMotion ? 0.65 : glowOpacity,
          transform: [{ translateX: reduceMotion ? (width - glowWidth) / 2 : glowPosition }],
        }]}
      >
        <LinearGradient
          colors={['#8173ff00', '#8173ff0b', '#8e88ff29', '#bac9ff40', '#89a4ff19', '#89a4ff00']}
          locations={[0, 0.22, 0.42, 0.56, 0.76, 1]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.glow}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: canvas, zIndex: 1, overflow: 'hidden' },
  sweep: { position: 'absolute', top: '-18%', bottom: '-18%', left: 0 },
  glow: { ...StyleSheet.absoluteFill, transform: [{ rotate: '-14deg' }] },
});
