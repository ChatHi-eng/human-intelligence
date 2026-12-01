// Phone app only. Two things a notification needs once it reaches the phone:
//
//   shown while Palam is open   by default a phone stays silent when the app
//                               is already on screen
//   opens the right screen      every Palam notification carries the screen it
//                               is about ("/booking/<id>", "/join?b=...")
//
// The website has its own way of doing both (public/sw.js).
import { Platform } from 'react-native';

type Cleanup = () => void;

export const setUpNotifications = async (open: (path: string) => void): Promise<Cleanup> => {
  if (Platform.OS === 'web') return () => undefined;
  try {
    const Notifications = await import('expo-notifications');

    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });

    if (Platform.OS === 'android') {
      // Android files every notification under a named channel the person can
      // mute in Settings. One channel: everything Palam sends is about a
      // booking.
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Bookings and reminders',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }

    const follow = (response: { notification: { request: { content: { data?: unknown } } } }) => {
      const data = response.notification.request.content.data as { path?: unknown } | undefined;
      const target = data?.path;
      // Only a screen inside the app, never an outside address.
      if (typeof target === 'string' && target.startsWith('/') && !target.startsWith('//')) {
        open(target);
      }
    };

    // Opened from a tap while the app was closed.
    const last = await Notifications.getLastNotificationResponseAsync();
    if (last) follow(last);

    const subscription = Notifications.addNotificationResponseReceivedListener(follow);
    return () => subscription.remove();
  } catch {
    // No notification support on this build (a simulator, Expo Go).
    return () => undefined;
  }
};
