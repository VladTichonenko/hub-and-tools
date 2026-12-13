import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type AppNotification, confirmNotification, notificationSystem } from './notificationSystem';
import { ink, mutedInk } from './theme';

type NotificationPreferences = {
  enabled: boolean;
  busy: boolean;
  issue: 'denied' | 'blocked' | 'unavailable' | null;
  setEnabled: (value: boolean) => Promise<void>;
  notify: (notification: AppNotification, withFeedback?: boolean) => void;
};

const preferenceKey = 'hub-tools.notifications.enabled';
const NotificationContext = createContext<NotificationPreferences | null>(null);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { top } = useSafeAreaInsets();
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [issue, setIssue] = useState<NotificationPreferences['issue']>(null);
  const [banner, setBanner] = useState<AppNotification | null>(null);
  const applying = useRef(false);
  const revision = useRef(0);

  useEffect(() => {
    let active = true;
    async function restore() {
      if (applying.current) return;
      const request = ++revision.current;
      try {
        const saved = await AsyncStorage.getItem(preferenceKey) === 'true';
        const permission = await notificationSystem?.getPermission();
        if (!active || request !== revision.current) return;
        setEnabled(saved && (permission?.granted ?? true));
        if (saved && permission && !permission.granted) {
          setIssue(permission.canAskAgain ? 'denied' : 'blocked');
        } else if (permission?.granted) {
          setIssue((current) => current === 'denied' || current === 'blocked' ? null : current);
        }
      } catch {
        if (active && request === revision.current) setIssue('unavailable');
      } finally {
        if (active && request === revision.current) setReady(true);
      }
    }

    void restore();
    const subscription = notificationSystem
      ? AppState.addEventListener('change', (state) => { if (state === 'active') void restore(); })
      : undefined;

    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);

  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => setBanner(null), 4200);
    return () => clearTimeout(timer);
  }, [banner]);

  async function changePreference(value: boolean) {
    if (applying.current || !ready) return;
    applying.current = true;
    revision.current += 1;
    setSaving(true);
    setIssue(null);

    try {
      if (value && notificationSystem) {
        const permission = await notificationSystem.requestPermission();
        if (!permission.granted) {
          setIssue(permission.canAskAgain ? 'denied' : 'blocked');
          return;
        }
      }
      await AsyncStorage.setItem(preferenceKey, String(value));
      setEnabled(value);
      if (value) {
        confirmNotification();
      } else {
        setBanner(null);
      }
    } catch {
      setIssue('unavailable');
    } finally {
      applying.current = false;
      setSaving(false);
    }
  }

  const notify = useCallback((notification: AppNotification, withFeedback = false) => {
    if (!enabled) return;
    if (withFeedback) confirmNotification();
    if (!notificationSystem) {
      setBanner(notification);
      return;
    }
    void notificationSystem.present(notification).catch(() => setIssue('unavailable'));
  }, [enabled]);

  return (
    <NotificationContext.Provider value={{ enabled, busy: !ready || saving, issue, setEnabled: changePreference, notify }}>
      {children}
      {banner ? (
        <View pointerEvents="none" style={[styles.bannerPosition, { top: top + 16 }]}>
          <View accessibilityRole="alert" style={styles.banner}>
            <Ionicons name="notifications" color="#d3c4ff" size={22} />
            <View style={styles.bannerCopy}>
              <Text style={styles.bannerTitle}>{banner.title}</Text>
              <Text style={styles.bannerBody}>{banner.body}</Text>
            </View>
          </View>
        </View>
      ) : null}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const notificationContext = useContext(NotificationContext);
  if (!notificationContext) throw new Error('NotificationProvider is missing');
  return notificationContext;
}

const styles = StyleSheet.create({
  bannerPosition: { position: 'absolute', left: 16, right: 16, zIndex: 50, alignItems: 'center' },
  banner: {
    flexDirection: 'row', alignItems: 'center', gap: 12, width: '100%', maxWidth: 420, padding: 14,
    backgroundColor: '#292347', borderWidth: 1, borderColor: '#79699d', borderRadius: 16,
    boxShadow: '0 8px 26px #0504149e',
  },
  bannerCopy: { flex: 1 },
  bannerTitle: { color: ink, fontWeight: '700', fontSize: 15 },
  bannerBody: { color: mutedInk, marginTop: 3, fontSize: 13 },
});
