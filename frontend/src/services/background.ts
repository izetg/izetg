import * as BackgroundFetch from 'expo-background-fetch';
import * as TaskManager from 'expo-task-manager';
import * as Notifications from 'expo-notifications';
import { addLog } from './storage';

const BACKGROUND_FETCH_TASK = 'vanishkey-background-check';

/**
 * Configure notification handler
 */
export const configureNotifications = async (): Promise<void> => {
  // Request permissions
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') {
    console.log('Notification permission not granted');
  }

  // Configure notification behavior
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
};

/**
 * Show persistent foreground notification
 */
export const showForegroundNotification = async (): Promise<string> => {
  try {
    await configureNotifications();

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'VanishKey Active',
        body: 'Fall detection is running',
        data: { type: 'foreground' },
        sticky: true,
        priority: Notifications.AndroidNotificationPriority.HIGH,
      },
      trigger: null, // Show immediately
    });

    return notificationId;
  } catch (error) {
    console.error('Error showing notification:', error);
    throw error;
  }
};

/**
 * Cancel foreground notification
 */
export const cancelForegroundNotification = async (notificationId: string): Promise<void> => {
  try {
    await Notifications.dismissNotificationAsync(notificationId);
  } catch (error) {
    console.error('Error canceling notification:', error);
  }
};

/**
 * Define the background fetch task
 * Note: This has significant limitations in Expo managed workflow
 */
TaskManager.defineTask(BACKGROUND_FETCH_TASK, async () => {
  try {
    // Log that background task ran
    await addLog({
      timestamp: Date.now(),
      type: 'DETECTION_START',
      detail: 'Background fetch task executed',
    });

    console.log('Background fetch task executed');

    return BackgroundFetch.BackgroundFetchResult.NewData;
  } catch (error) {
    console.error('Background fetch error:', error);
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

/**
 * Register background fetch task
 */
export const registerBackgroundFetch = async (): Promise<boolean> => {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_FETCH_TASK);
    
    if (!isRegistered) {
      await BackgroundFetch.registerTaskAsync(BACKGROUND_FETCH_TASK, {
        minimumInterval: 15 * 60, // 15 minutes (minimum allowed)
        stopOnTerminate: false,
        startOnBoot: true,
      });
      console.log('Background fetch registered');
    }

    return true;
  } catch (error) {
    console.error('Error registering background fetch:', error);
    return false;
  }
};

/**
 * Unregister background fetch task
 */
export const unregisterBackgroundFetch = async (): Promise<void> => {
  try {
    await BackgroundFetch.unregisterTaskAsync(BACKGROUND_FETCH_TASK);
    console.log('Background fetch unregistered');
  } catch (error) {
    console.error('Error unregistering background fetch:', error);
  }
};

/**
 * Check background fetch status
 */
export const getBackgroundFetchStatus = async (): Promise<BackgroundFetch.BackgroundFetchStatus> => {
  return await BackgroundFetch.getStatusAsync();
};