import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

export interface NotificationStatus {
  enabled: boolean;
  pushToken: string | null;
  message: string;
}

export async function enableNotifications(): Promise<NotificationStatus> {
  try {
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

    if (localResult.display !== 'granted') {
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

    // Remote push is intentionally not registered unless Firebase is configured.
    // Local notifications must still work without google-services.json.
    return {
      enabled: true,
      pushToken: null,
      message: 'Local notifications enabled.',
    };
  } catch (error) {
    return {
      enabled: false,
      pushToken: null,
      message: error instanceof Error
        ? `Notifications could not be enabled: ${error.message}`
        : 'Notifications could not be enabled.',
    };
  }
}

export async function disableNotifications(): Promise<void> {
  // Local notification permissions are managed by Android settings.
  // No push plugin state needs cleanup without Firebase registration.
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

  try {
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
  } catch {
    // Notification scheduling is optional and must never interrupt app state.
  }
}
