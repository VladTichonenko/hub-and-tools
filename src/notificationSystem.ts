export type AppNotification = { title: string; body: string };
export type NotificationPermission = { granted: boolean; canAskAgain: boolean };

export type NotificationSystem = {
  getPermission: () => Promise<NotificationPermission>;
  requestPermission: () => Promise<NotificationPermission>;
  present: (notification: AppNotification) => Promise<string>;
};

export const notificationSystem: NotificationSystem | null = null;
export function confirmNotification() {}
