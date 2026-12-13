import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useId, useMemo, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { Partner, PartnerGlowBeam } from '../partners';
import { useUnits } from '../theme';

export function PartnerTile({ partner, onPress, glowProgress }: {
  partner: Partner;
  onPress: () => void;
  glowProgress?: Animated.Value;
}) {
  const u = useUnits();
  const radius = u(32);
  const height = u(62);
  const borderWidth = u(partner.name === 'Mostbet' ? 3.5 : 2.2);
  const [width, setWidth] = useState(0);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={partner.name}
      onPress={onPress}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={({ pressed }) => [
        {
          height,
          borderRadius: radius,
          boxShadow: `0 0 ${u(10)}px ${partner.glow}`,
          opacity: pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <LinearGradient
        colors={partner.border}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0.73 }}
        style={[styles.frame, { borderRadius: radius, padding: borderWidth, overflow: 'hidden' }]}
      >
        {glowProgress && width > height ? (
          <BorderGlow
            width={width}
            height={height}
            inset={borderWidth / 2}
            animation={partner.glowAnimation}
            progress={glowProgress}
          />
        ) : null}
        <LinearGradient
          colors={partner.fill}
          start={{ x: 0, y: 0.3 }}
          end={{ x: 1, y: 0.7 }}
          style={[styles.frame, { borderRadius: radius, overflow: 'hidden' }]}
        >
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                margin: u(2.2),
                borderRadius: radius,
                borderWidth: u(1),
                borderColor: partner.edge,
              },
            ]}
          />
          <Image
            accessible={false}
            source={partner.logo}
            contentFit="contain"
            style={{
              position: 'absolute',
              left: `${(partner.logoCenter - 4) * 100 / 273}%`,
              marginLeft: u(-partner.logoWidth / 2),
              width: u(partner.logoWidth),
              height: u(partner.logoHeight),
              top: '50%',
              marginTop: u(-partner.logoHeight / 2),
            }}
          />
          <View style={[styles.hint, { right: u(10), gap: u(3) }]}>
            <Text style={[styles.label, { fontSize: u(10) }]}>webview</Text>
            <TileIcon icon={partner.icon} />
          </View>
        </LinearGradient>
      </LinearGradient>
    </Pressable>
  );
}

const glowTimings = {
  orbit: { frames: [0, 1], travel: [0, 1], brightness: [1, 1] },
  comet: { frames: [0, 1], travel: [0, 2], brightness: [1, 1] },
  pulse: { frames: [0, 0.24, 0.5, 0.76, 1], travel: [0, -0.035, 0, 0.035, 0], brightness: [0.26, 0.58, 1, 0.58, 0.26] },
  sweep: { frames: [0, 0.12, 0.2, 0.57, 0.67, 1], travel: [0, 0, 0.13, 0.86, 1, 1], brightness: [0, 0, 1, 1, 0, 0] },
};

function BorderGlow({ width, height, inset, animation, progress }: {
  width: number;
  height: number;
  inset: number;
  animation: Partner['glowAnimation'];
  progress: Animated.Value;
}) {
  const track = useMemo(() => borderTrack(width, height, inset), [height, inset, width]);
  const { frames, travel, brightness } = glowTimings[animation.motion];
  const movement = useMemo(() => ({
    distance: progress.interpolate({ inputRange: frames, outputRange: travel }),
    brightness: progress.interpolate({ inputRange: frames, outputRange: brightness }),
  }), [brightness, frames, progress, travel]);

  return animation.beams.map((beam) => (
    <GlowBeam key={beam.phase} beam={beam} height={height} movement={movement} track={track} />
  ));
}

function GlowBeam({ beam, height, movement, track }: {
  beam: PartnerGlowBeam;
  height: number;
  movement: { distance: Animated.AnimatedInterpolation<number>; brightness: Animated.AnimatedInterpolation<number> };
  track: ReturnType<typeof borderTrack>;
}) {
  const gradient = useId();
  const beamWidth = height * beam.length;
  const beamHeight = height * 0.7;
  const positionStyle = useMemo(() => {
    const position = Animated.modulo(Animated.add(movement.distance, beam.phase), 1);
    return {
      opacity: Animated.multiply(movement.brightness, beam.intensity),
      transform: [
        { translateX: position.interpolate({ inputRange: track.distance, outputRange: track.x }) },
        { translateY: position.interpolate({ inputRange: track.distance, outputRange: track.y }) },
      ],
    };
  }, [beam, movement, track]);

  return (
    <Animated.View
      aria-hidden
      style={[styles.glow, {
        width: beamWidth,
        height: beamHeight,
        left: -beamWidth / 2,
        top: -beamHeight / 2,
      }, positionStyle]}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={gradient} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={beam.highlight} stopOpacity="0.98" />
            <Stop offset="0.19" stopColor={beam.highlight} stopOpacity="0.82" />
            <Stop offset="0.43" stopColor={beam.color} stopOpacity="0.55" />
            <Stop offset="1" stopColor={beam.color} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${gradient})`} />
      </Svg>
    </Animated.View>
  );
}

function borderTrack(width: number, height: number, inset: number) {
  const centerY = height / 2;
  const radius = centerY - inset;
  const left = centerY;
  const right = width - centerY;
  const straight = right - left;
  const arc = Math.PI * radius;
  const lap = 2 * (straight + arc);
  const distance = [0, straight / lap];
  const x = [left, right];
  const y = [inset, inset];
  const steps = 12;

  // Sample the semicircles by distance so the light keeps the same speed on straight edges and bends.
  for (let step = 1; step <= steps; step++) {
    const fraction = step / steps;
    const angle = Math.PI * fraction;
    distance.push((straight + arc * fraction) / lap);
    x.push(right + radius * Math.sin(angle));
    y.push(centerY - radius * Math.cos(angle));
  }

  distance.push((2 * straight + arc) / lap);
  x.push(left);
  y.push(height - inset);

  for (let step = 1; step <= steps; step++) {
    const fraction = step / steps;
    const angle = Math.PI * fraction;
    distance.push((2 * straight + arc * (1 + fraction)) / lap);
    x.push(left - radius * Math.sin(angle));
    y.push(centerY + radius * Math.cos(angle));
  }

  return { distance, x, y };
}

function TileIcon({ icon }: { icon: Partner['icon'] }) {
  const u = useUnits();
  if (icon === 'ball') {
    return <MaterialCommunityIcons name="soccer" size={u(24)} color="#dbc990" />;
  }
  if (icon === 'heart') {
    return (
      <View style={[styles.heart, { width: u(23), height: u(25) }]}>
        <Ionicons name="heart" size={u(25)} color="#f56580" />
        <View style={styles.heartStar}>
          <Ionicons name="star" size={u(11)} color="#ffd677" />
        </View>
      </View>
    );
  }
  return <Ionicons name="chevron-forward" size={u(16)} color="#e4dfef" />;
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  glow: { position: 'absolute', pointerEvents: 'none' },
  hint: { position: 'absolute', top: 0, bottom: 0, flexDirection: 'row', alignItems: 'center' },
  label: { color: '#d2cddd' },
  heart: { justifyContent: 'center', alignItems: 'center' },
  heartStar: { position: 'absolute' },
});
