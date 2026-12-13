import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { BlurView, type BlurViewProps } from 'expo-blur';
import { LinearGradient, type LinearGradientProps } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ink, useUnits } from '../theme';

const tabIcons = {
  Home: 'home',
  Tasks: 'receipt-outline',
  Support: 'chatbubble-outline',
  Settings: 'settings-outline',
} as const;

export type PortalTabs = { [Name in keyof typeof tabIcons]: undefined };

const defaultHeaderColors = ['#201035', '#111933', '#102944', '#1e1939'] as const;

export function PortalHeader({
  title,
  colors = defaultHeaderColors,
  back = false,
  backLabel = 'Back',
  onPress,
  onOpenInBrowser,
}: {
  title: string;
  colors?: LinearGradientProps['colors'];
  back?: boolean;
  backLabel?: string;
  onPress: () => void;
  onOpenInBrowser?: () => void;
}) {
  const u = useUnits();
  const { top } = useSafeAreaInsets();
  const inset = Platform.OS === 'web' ? u(13) : top;

  return (
    <LinearGradient
      colors={colors}
      start={{ x: 0, y: 0.25 }}
      end={{ x: 1, y: 0.8 }}
      style={[styles.header, { paddingTop: inset }]}
    >
      <View style={[styles.headerRow, { height: u(47) }]}>
        <View pointerEvents="none" style={[styles.atom, { right: u(-11), top: u(-6) }]}>
          <MaterialCommunityIcons name="atom" size={u(55)} color="#6f6cbb37" />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={back ? backLabel : 'Open menu'}
          onPress={onPress}
          style={[styles.headerButton, { width: u(38), left: u(-5) }]}
        >
          <Ionicons name={back ? 'chevron-back' : 'menu-outline'} size={u(19)} color="#e1d5e9" />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.headerTitle, { fontSize: u(18) }]}>
          {title}
        </Text>
        {onOpenInBrowser ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Открыть сайт в браузере"
            onPress={onOpenInBrowser}
            style={[styles.headerButton, { width: 44, right: 0 }]}
          >
            <MaterialCommunityIcons name="web" size={u(19)} color="#d9d6ec" />
          </Pressable>
        ) : (
          <View pointerEvents="none" style={[styles.headerButton, { width: u(33), right: 0 }]}>
            <MaterialCommunityIcons name="web" size={u(15)} color="#d9d6ec" />
          </View>
        )}
      </View>
    </LinearGradient>
  );
}

export function PortalTabBar({
  state, navigation, blurTarget, reduceMotion,
}: BottomTabBarProps & Pick<BlurViewProps, 'blurTarget'> & { reduceMotion: boolean }) {
  const u = useUnits();
  const { bottom } = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(0);
  const [position] = useState(() => new Animated.Value(state.index));
  const tabWidth = barWidth / state.routes.length;
  const iconSize = u(18);

  useEffect(() => {
    if (reduceMotion) {
      position.setValue(state.index);
      return;
    }

    const animation = Animated.timing(position, {
      toValue: state.index,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [position, reduceMotion, state.index]);

  const bottomPadding = Math.max(bottom, u(12));
  return (
    <View pointerEvents="box-none" style={[styles.tabPosition, { paddingTop: u(7), paddingBottom: bottomPadding }]}>
      <LinearGradient
        pointerEvents="none"
        colors={['#211a4b00', '#211a4ba0', '#161b38']}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[styles.tabBar, { marginLeft: u(4), marginRight: u(9), height: u(43), borderRadius: u(24) }]}
      >
        <BlurView
          key={state.routes[state.index].key}
          blurTarget={blurTarget}
          blurMethod="dimezisBlurViewSdk31Plus"
          blurReductionFactor={1}
          intensity={48}
          tint="dark"
          style={styles.tabBarBlur}
        />
        <LinearGradient
          colors={['#765795de', '#4a416dcc', '#3c5874cc', '#383d5bdc']}
          start={{ x: 0, y: 1 }}
          end={{ x: 1, y: 0 }}
          style={styles.tabBarBlur}
        />
        <View
          accessibilityRole="tablist"
          onLayout={({ nativeEvent }) => setBarWidth(nativeEvent.layout.width)}
          style={styles.tabs}
        >
          {tabWidth > 0 ? (
            <Animated.View
              aria-hidden
              pointerEvents="none"
              style={[
                styles.highlight,
                { width: tabWidth, transform: [{ translateX: Animated.multiply(position, tabWidth) }] },
              ]}
            >
              <View
                style={[
                  styles.glow,
                  { width: Math.min(tabWidth, u(44)), height: u(28), borderRadius: u(14) },
                ]}
              />
              <View style={[styles.indicator, { width: u(3), height: u(3), bottom: u(4) }]} />
            </Animated.View>
          ) : null}
          {state.routes.map((route, index) => {
            const name = route.name as keyof PortalTabs;
            const selected = state.index === index;
            const highlight = position.interpolate({
              inputRange: [index - 1, index, index + 1],
              outputRange: [0, 1, 0],
              extrapolate: 'clamp',
            });

            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityLabel={name === 'Support' ? 'Поддержка' : name}
                aria-selected={selected}
                onPress={() => {
                  const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (!selected && !event.defaultPrevented) navigation.navigate(route.name, route.params);
                }}
                style={styles.tab}
              >
                <View aria-hidden pointerEvents="none" style={styles.icon}>
                  <Animated.View style={{ opacity: Animated.subtract(1, highlight) }}>
                    <Ionicons name={tabIcons[name]} size={iconSize} color="#b8bfce84" />
                  </Animated.View>
                  <Animated.View style={[styles.iconHighlight, { opacity: highlight }]}>
                    <Ionicons name={tabIcons[name]} size={iconSize} color="#fff" />
                  </Animated.View>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { borderBottomColor: '#a289ed24', borderBottomWidth: StyleSheet.hairlineWidth },
  headerRow: { justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  headerTitle: { color: ink, fontWeight: '500', letterSpacing: 0.1 },
  headerButton: { position: 'absolute', top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  atom: { position: 'absolute', transform: [{ rotate: '-14deg' }] },
  tabPosition: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  tabBar: {
    flexDirection: 'row',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#d7c8f438',
    boxShadow: '0 4px 20px #080a26a0',
  },
  tabBarBlur: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  tabs: { flex: 1, flexDirection: 'row' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  highlight: { position: 'absolute', top: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  glow: { backgroundColor: '#ded4ff1a', boxShadow: '0 0 16px #cab9ff44' },
  indicator: { position: 'absolute', borderRadius: 99, backgroundColor: '#fff' },
  icon: { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  iconHighlight: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
