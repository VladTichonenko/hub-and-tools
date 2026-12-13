import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { Platform, Vibration } from 'react-native';
import type { NotificationPermission, NotificationSystem } from './notificationSystem';

const channelId = 'portal-activity';
const isAndroid = Platform.OS === 'android';
// Android Expo Go cannot reliably access the native notification service in SDK 58.
const useSystemNotifications = !isAndroid || Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

if (useSystemNotifications) {
  Notifications.setNotificationHandler({
    handleNotification: async ({ request }) => {
      const show = request.content.data?.portalActivity === true;
      return {
        shouldShowBanner: show,
        shouldShowList: show,
        shouldPlaySound: show,
        shouldSetBadge: false,
      };
    },
  });
}

async function getPermission(): Promise<NotificationPermission> {
  const permission = await Notifications.getPermissionsAsync();
  if (isAndroid) {
    const channel = await Notifications.getNotificationChannelAsync(channelId);
    if (channel?.importance === Notifications.AndroidImportance.NONE) {
      return { granted: false, canAskAgain: false };
    }
  }
  return {
    granted: permission.granted || permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL,
    canAskAgain: permission.canAskAgain,
  };
}

export const notificationSystem: NotificationSystem | null = useSystemNotifications ? {
  getPermission,
  async requestPermission() {
    if (isAndroid) {
      await Notifications.setNotificationChannelAsync(channelId, {
        name: 'Активность портала',
        importance: Notifications.AndroidImportance.HIGH,
        enableVibrate: false,
      });
    }
    const permission = await getPermission();
    if (permission.granted || !permission.canAskAgain) return permission;
    await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
    return getPermission();
  },
  present(notification) {
    return Notifications.scheduleNotificationAsync({
      content: { ...notification, data: { portalActivity: true } },
      trigger: isAndroid ? { channelId } : null,
    });
  },
} : null;

export function confirmNotification() {
  if (isAndroid) {
    Vibration.vibrate(180);
    return;
  }
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}
