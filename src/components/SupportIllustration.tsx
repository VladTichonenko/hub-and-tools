import { Image } from 'expo-image';
import { useEffect, useId, useMemo, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, Image as SvgImage, LinearGradient, Mask, Rect, Stop } from 'react-native-svg';

const artwork = require('../../assets/support-unavailable.png');
const width = 900;
const height = 600;

const highlights = [
  { center: 235, color: '#b7eeff', frames: [0, 0.015, 0.19, 0.41, 1] },
  { center: 450, color: '#e5e9ff', frames: [0, 0.12, 0.37, 0.59, 1] },
  { center: 655, color: '#cfb4ff', frames: [0, 0.31, 0.55, 0.83, 1] },
];

export function SupportIllustration({ animated }: { animated: boolean }) {
  return (
    <View style={styles.artwork}>
      <Image source={artwork} accessible={false} contentFit="contain" style={StyleSheet.absoluteFill} />
      {animated ? <Reflections /> : null}
    </View>
  );
}

function Reflections() {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(Animated.timing(progress, {
      toValue: 1,
      duration: 4600,
      easing: Easing.linear,
      isInteraction: false,
      useNativeDriver: Platform.OS !== 'web',
    }));
    loop.start();
    return () => loop.stop();
  }, [progress]);

  return highlights.map((highlight) => <Reflection key={highlight.center} highlight={highlight} progress={progress} />);
}

function Reflection({ highlight, progress }: {
  highlight: typeof highlights[number];
  progress: Animated.Value;
}) {
  const id = useId();
  const { center, color, frames } = highlight;
  const opacity = useMemo(() => progress.interpolate({
    inputRange: frames,
    outputRange: [0, 0, 0.86, 0, 0],
  }), [frames, progress]);

  return (
    <Animated.View aria-hidden style={[styles.reflection, { opacity }]}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <Mask id={`${id}-art`} x={0} y={0} width={width} height={height} maskUnits="userSpaceOnUse" maskType="alpha">
            <SvgImage href={artwork} width={width} height={height} />
          </Mask>
          <LinearGradient
            id={`${id}-light`}
            gradientUnits="userSpaceOnUse"
            x1={center - 155}
            y1={height * 0.34}
            x2={center + 155}
            y2={height * 0.66}
          >
            <Stop offset="0" stopColor={color} stopOpacity="0" />
            <Stop offset="0.36" stopColor={color} stopOpacity="0.08" />
            <Stop offset="0.5" stopColor={color} stopOpacity="0.48" />
            <Stop offset="0.64" stopColor={color} stopOpacity="0.08" />
            <Stop offset="1" stopColor={color} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill={`url(#${id}-light)`} mask={`url(#${id}-art)`} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  artwork: { width: '100%', aspectRatio: width / height },
  reflection: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
});
