import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, type LinkingOptions, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { BlurTargetView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { type ComponentRef, createRef, useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import { PortalTabBar, type PortalTabs } from './src/components/PortalChrome';
import { NotificationProvider } from './src/notifications';
import { HomeScreen, type PortalStack, ServiceScreen, SettingsScreen, SupportScreen, TasksScreen } from './src/screens/PortalScreens';
import { canvas } from './src/theme';
import { WorkspaceProvider } from './src/workspace';

const Stack = createNativeStackNavigator<PortalStack>();
const Tabs = createBottomTabNavigator<PortalTabs>();

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: canvas, card: canvas },
};

const links: LinkingOptions<PortalStack> = {
  prefixes: [],
  config: {
    screens: {
      Portal: { screens: { Home: '', Tasks: 'tasks', Support: { path: 'support', alias: ['analytics'] }, Settings: 'menu' } },
      Service: 'services/:partner(1win|mostbet|pin-up|aviator)',
    },
  },
};

function PortalNavigator({ reduceMotion }: { reduceMotion: boolean }) {
  const [blurTargets] = useState(() => ({
    Home: createRef<ComponentRef<typeof BlurTargetView>>(),
    Tasks: createRef<ComponentRef<typeof BlurTargetView>>(),
    Support: createRef<ComponentRef<typeof BlurTargetView>>(),
    Settings: createRef<ComponentRef<typeof BlurTargetView>>(),
  }));

  return (
    <Tabs.Navigator
      backBehavior="initialRoute"
      screenOptions={{ headerShown: false, animation: reduceMotion ? 'none' : 'fade' }}
      screenLayout={({ children, route }) => (
        <BlurTargetView ref={blurTargets[route.name]} style={styles.scene}>
          {children}
        </BlurTargetView>
      )}
      tabBar={(props) => {
        const activeTab = props.state.routes[props.state.index].name as keyof PortalTabs;
        return <PortalTabBar {...props} blurTarget={blurTargets[activeTab]} reduceMotion={reduceMotion} />;
      }}
    >
      <Tabs.Screen name="Home">
        {(props) => <HomeScreen {...props} reduceMotion={reduceMotion} />}
      </Tabs.Screen>
      <Tabs.Screen name="Tasks">
        {(props) => <TasksScreen {...props} reduceMotion={reduceMotion} />}
      </Tabs.Screen>
      <Tabs.Screen name="Support">
        {(props) => <SupportScreen {...props} animateShimmer={!reduceMotion} />}
      </Tabs.Screen>
      <Tabs.Screen name="Settings">
        {(props) => <SettingsScreen {...props} reduceMotion={reduceMotion} />}
      </Tabs.Screen>
    </Tabs.Navigator>
  );
}

export default function App() {
  const web = Platform.OS === 'web';
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) setReduceMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return (
    <View testID="portal-viewport" style={styles.viewport}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <NotificationProvider>
          <WorkspaceProvider>
            <StatusBar style="light" />
            <NavigationContainer theme={theme} linking={web ? links : undefined}>
              <Stack.Navigator screenOptions={{ headerShown: false }}>
                <Stack.Screen name="Portal">
                  {() => <PortalNavigator reduceMotion={reduceMotion} />}
                </Stack.Screen>
                <Stack.Screen name="Service">
                  {(props) => <ServiceScreen {...props} reduceMotion={reduceMotion} />}
                </Stack.Screen>
              </Stack.Navigator>
            </NavigationContainer>
          </WorkspaceProvider>
        </NotificationProvider>
      </SafeAreaProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: { flex: 1, width: '100%', overflow: 'hidden', backgroundColor: canvas },
  scene: { flex: 1 },
});
