import Ionicons from '@expo/vector-icons/Ionicons';
import { useIsFocused } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Linking, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useNotifications } from '../notifications';
import { ink, mutedInk, useUnits } from '../theme';

const issueMessages = {
  denied: 'Разрешите уведомления в системном диалоге.',
  blocked: 'Уведомления отключены в системных настройках.',
  unavailable: 'Не удалось настроить уведомления. Попробуйте ещё раз.',
};
const thumbColor = '#f5edff';

export function NotificationSettings({ reduceMotion }: { reduceMotion: boolean }) {
  const u = useUnits();
  const isFocused = useIsFocused();
  const { enabled, busy, issue, setEnabled } = useNotifications();
  const [ring] = useState(() => new Animated.Value(0));
  const [rotation] = useState(() => ring.interpolate({
    inputRange: [0, 0.18, 0.37, 0.55, 0.72, 0.86, 1],
    outputRange: ['0deg', '-20deg', '17deg', '-12deg', '8deg', '-4deg', '0deg'],
  }));

  useEffect(() => {
    ring.setValue(0);
    if (!enabled || !isFocused || reduceMotion) return;

    const animation = Animated.timing(ring, {
      toValue: 1,
      duration: 540,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [enabled, isFocused, reduceMotion, ring]);

  return (
    <LinearGradient
      colors={['#30264b', '#222843', '#1d223d']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, { borderRadius: u(15), padding: u(12) }]}
    >
      <View style={[styles.row, { gap: u(9) }]}>
        <LinearGradient
          colors={enabled ? ['#7052af', '#47699c'] : ['#514076', '#394665']}
          style={[styles.icon, { width: u(34), height: u(34), borderRadius: u(11) }]}
        >
          <Animated.View aria-hidden style={{ transform: [{ rotate: rotation }] }}>
            <Ionicons name={enabled ? 'notifications' : 'notifications-outline'} color="#f0e5ff" size={u(18)} />
          </Animated.View>
        </LinearGradient>
        <View style={styles.copy}>
          <Text accessibilityRole="header" style={[styles.title, { fontSize: u(14) }]}>Уведомления</Text>
          <Text style={[styles.details, { fontSize: u(10), marginTop: u(3) }]}>
            Операции с балансом и выполненные задачи
          </Text>
        </View>
        <Switch
          accessibilityLabel="Уведомления"
          disabled={busy}
          value={enabled}
          onValueChange={(value) => { void setEnabled(value); }}
          trackColor={{ false: '#645c78', true: '#8b70d4' }}
          thumbColor={thumbColor}
          {...(Platform.OS === 'web' ? { activeThumbColor: thumbColor } : {})}
          ios_backgroundColor="#645c78"
        />
      </View>
      {issue ? (
        <View style={[styles.status, { marginTop: u(9), paddingTop: u(8) }]}>
          <Text accessibilityRole="alert" style={[styles.details, { fontSize: u(10) }]}>{issueMessages[issue]}</Text>
          {issue === 'blocked' ? (
            <Pressable accessibilityRole="button" onPress={() => { void Linking.openSettings(); }} style={styles.settings}>
              <Text style={styles.settingsText}>Открыть настройки</Text>
              <Ionicons name="chevron-forward" color="#d3c4ff" size={15} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: '#746292', boxShadow: '0 6px 20px #08051f55' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  icon: { justifyContent: 'center', alignItems: 'center' },
  copy: { flex: 1, minWidth: 0 },
  title: { color: ink, fontWeight: '700' },
  details: { color: mutedInk },
  status: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#79699d' },
  settings: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, minHeight: 44 },
  settingsText: { color: '#d3c4ff', fontSize: 13, fontWeight: '600' },
});
