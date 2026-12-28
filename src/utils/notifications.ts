import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';

export interface NotificationStatus {
  enabled: boolean;
  pushToken: string | null;
  message: string;
}

export async function enableNotifications(): Promise<NotificationStatus> {
  if (!Capacitor.isNativePlatform()) {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission();
      return {
        enabled: permission === 'granted',
        pushToken: null,
        message: permission === 'granted'
          ? 'Browser notifications enabled.'
          : 'Notification permission was not granted.',
      };
    }
    return {
      enabled: false,
      pushToken: null,
      message: 'Notifications are not supported by this browser.',
    };
  }

  const localResult = await LocalNotifications.requestPermissions();
  const pushResult = await PushNotifications.requestPermissions();

  if (localResult.display !== 'granted' || pushResult.receive !== 'granted') {
    return {
      enabled: false,
      pushToken: null,
      message: 'Notification permission was not granted.',
    };
  }

  await LocalNotifications.createChannel({
    id: 'filament-vault-alerts',
    name: 'FilamentVault Alerts',
    description: 'Low filament and print status alerts',
    importance: 4,
    visibility: 1,
  });
  await PushNotifications.register();

  PushNotifications.removeAllListeners();
  PushNotifications.addListener('registration', (token) => {
    window.dispatchEvent(
      new CustomEvent('filamentVaultPushRegistered', { detail: { token: token.value } }),
    );
  });
  PushNotifications.addListener('registrationError', (error) => {
    window.dispatchEvent(
      new CustomEvent('filamentVaultPushError', { detail: { message: error.error } }),
    );
  });
  PushNotifications.addListener('pushNotificationReceived', (notification) => {
    window.dispatchEvent(
      new CustomEvent('filamentVaultPushReceived', { detail: notification }),
    );
  });

  return {
    enabled: true,
    pushToken: null,
    message: 'Notifications enabled.',
  };
}

export async function disableNotifications(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await PushNotifications.removeAllListeners();
  }
}

export async function sendLocalNotification(
  id: number,
  title: string,
  body: string,
): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
    return;
  }

  await LocalNotifications.schedule({
    notifications: [
      {
        id,
        title,
        body,
        smallIcon: 'ic_launcher',
        channelId: 'filament-vault-alerts',
      },
    ],
  });
}
