import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { type NavigatorScreenParams, useIsFocused } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BalanceDialog } from '../components/BalanceDialog';
import { AnalyticsCard, BalanceCard, TaskList } from '../components/LocalTools';
import { NotificationSettings } from '../components/NotificationSettings';
import { PartnerTile } from '../components/PartnerTile';
import { PortalHeader, type PortalTabs } from '../components/PortalChrome';
import { SupportIllustration } from '../components/SupportIllustration';
import { type PartnerId, partnerIds, partners } from '../partners';
import { ink, mutedInk, portalBackground, useUnits } from '../theme';
import type { Operation } from '../workspace';
import { ServiceBrowser } from '../webview/ServiceBrowser';

export type PortalStack = { Portal: NavigatorScreenParams<PortalTabs> | undefined; Service: { partner: PartnerId } };

function PortalBody({ children, centered = false }: { children: ReactNode; centered?: boolean }) {
  const u = useUnits();
  const { bottom } = useSafeAreaInsets();
  return (
    <LinearGradient {...portalBackground} style={styles.fill}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[{ paddingBottom: bottom + u(65) }, centered && styles.centeredBody]}
      >
        {children}
      </ScrollView>
    </LinearGradient>
  );
}

function SectionHeading({ label }: { label: string }) {
  const u = useUnits();
  return (
    <View style={[styles.sectionHeading, { minHeight: u(26), paddingHorizontal: u(5) }]}>
      <Text accessibilityRole="header" style={[styles.sectionName, { fontSize: u(13) }]}>{label}</Text>
    </View>
  );
}

export function HomeScreen({
  navigation,
  reduceMotion,
}: BottomTabScreenProps<PortalTabs, 'Home'> & { reduceMotion: boolean }) {
  const u = useUnits();
  const isFocused = useIsFocused();
  const [operation, setOperation] = useState<Operation | null>(null);
  const [glowProgress] = useState(() => new Animated.Value(0));
  const glowEnabled = !reduceMotion && isFocused && operation === null;

  useEffect(() => {
    if (!glowEnabled) return;

    glowProgress.setValue(0);
    const glow = Animated.loop(Animated.timing(glowProgress, {
      toValue: 1,
      duration: 14000,
      easing: Easing.linear,
      isInteraction: false,
      useNativeDriver: Platform.OS !== 'web',
    }));
    glow.start();
    return () => glow.stop();
  }, [glowEnabled, glowProgress]);

  return (
    <View style={styles.fill}>
      <PortalHeader title="Partner Portal" onPress={() => navigation.navigate('Settings')} />
      <PortalBody>
        <View style={{ paddingTop: u(14) }}>
          <SectionHeading label="INTERACTIVE WEBVIEW DEEP LINKS" />
          <View style={[styles.partners, { gap: u(10.5), marginTop: u(7.5), paddingLeft: u(2), paddingRight: u(5) }]}>
            {partnerIds.map((partner) => (
              <PartnerTile
                key={partner}
                partner={partners[partner]}
                glowProgress={glowEnabled ? glowProgress : undefined}
                onPress={() => navigation.getParent<NativeStackNavigationProp<PortalStack>>()?.navigate('Service', { partner })}
              />
            ))}
          </View>
        </View>
        <View style={{ marginTop: u(21) }}>
          <SectionHeading label="LOCAL INTERFACE" />
          <View style={{ paddingLeft: u(4), paddingRight: u(9), marginTop: u(5), gap: u(6) }}>
            <View style={[styles.cards, { gap: u(8) }]}>
              <View style={styles.balanceColumn}><BalanceCard onAction={setOperation} /></View>
              <View style={styles.taskColumn}><AnalyticsCard reduceMotion={reduceMotion} /></View>
            </View>
            <TaskList />
          </View>
        </View>
      </PortalBody>
      {operation ? <BalanceDialog operation={operation} onClose={() => setOperation(null)} /> : null}
    </View>
  );
}

export function TasksScreen({
  navigation,
  reduceMotion,
}: BottomTabScreenProps<PortalTabs, 'Tasks'> & { reduceMotion: boolean }) {
  const u = useUnits();
  return (
    <View style={styles.fill}>
      <PortalHeader title="Task Checklist" back onPress={() => navigation.navigate('Home')} />
      <PortalBody><View style={{ padding: u(12) }}><TaskList showProgress reduceMotion={reduceMotion} /></View></PortalBody>
    </View>
  );
}

export function SupportScreen({
  navigation,
  animateShimmer,
}: BottomTabScreenProps<PortalTabs, 'Support'> & { animateShimmer: boolean }) {
  const u = useUnits();
  const isFocused = useIsFocused();

  return (
    <View style={styles.fill}>
      <PortalHeader title="Поддержка" back onPress={() => navigation.navigate('Home')} />
      <PortalBody centered>
        <View style={styles.supportState}>
          <SupportIllustration animated={animateShimmer && isFocused} />
          <Text accessibilityRole="header" style={[styles.supportTitle, { fontSize: u(25) }]}>
            Пока недоступно
          </Text>
        </View>
      </PortalBody>
    </View>
  );
}

export function SettingsScreen({
  navigation,
  reduceMotion,
}: BottomTabScreenProps<PortalTabs, 'Settings'> & { reduceMotion: boolean }) {
  const u = useUnits();
  return (
    <View style={styles.fill}>
      <PortalHeader title="Partner Portal" back onPress={() => navigation.navigate('Home')} />
      <PortalBody>
        <View style={{ padding: u(12), gap: u(8) }}>
          <NotificationSettings reduceMotion={reduceMotion} />
          {(['Home', 'Tasks', 'Support'] as const).map((route) => (
            <Pressable
              key={route}
              accessibilityRole="button"
              onPress={() => navigation.navigate(route)}
              style={[styles.menuItem, { borderRadius: u(10), minHeight: u(40), paddingHorizontal: u(12) }]}
            >
              <Text style={[styles.sectionName, { fontSize: u(13) }]}>{route === 'Support' ? 'Поддержка' : route}</Text>
              <Ionicons name="chevron-forward" color={mutedInk} size={u(15)} />
            </Pressable>
          ))}
        </View>
      </PortalBody>
    </View>
  );
}

export function ServiceScreen({
  navigation, route, reduceMotion,
}: NativeStackScreenProps<PortalStack, 'Service'> & { reduceMotion: boolean }) {
  const partnerId = route.params.partner;
  const goHome = useCallback(() => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.replace('Portal');
  }, [navigation]);
  return <ServiceBrowser key={partnerId} partnerId={partnerId} onExit={goHome} reduceMotion={reduceMotion} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centeredBody: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingTop: 16 },
  supportState: { width: '100%', maxWidth: 360, alignSelf: 'center', alignItems: 'center' },
  supportTitle: { color: ink, textAlign: 'center', fontWeight: '800', letterSpacing: -0.5 },
  sectionHeading: { justifyContent: 'center' },
  sectionName: { color: ink, fontWeight: '500' },
  partners: { flexDirection: 'column' },
  cards: { flexDirection: 'row' },
  balanceColumn: { flex: 1.1, minWidth: 0 },
  taskColumn: { flex: 1, minWidth: 0 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#5d527a',
    backgroundColor: '#232341',
  },
});
