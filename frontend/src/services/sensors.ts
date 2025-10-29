import { Accelerometer } from 'expo-sensors';
import { Subscription } from 'expo-sensors/build/Pedometer';
import { AccelerometerData } from '../types';

type SensorCallback = (data: AccelerometerData) => void;

let subscription: Subscription | null = null;

/**
 * Calculate magnitude of acceleration vector
 */
const calculateMagnitude = (x: number, y: number, z: number): number => {
  return Math.sqrt(x * x + y * y + z * z);
};

/**
 * Start listening to accelerometer
 */
export const startAccelerometer = (callback: SensorCallback): void => {
  if (subscription) {
    console.log('Accelerometer already running');
    return;
  }

  // Set update interval (SENSOR_DELAY_GAME equivalent: ~20ms = 50Hz)
  Accelerometer.setUpdateInterval(20);

  subscription = Accelerometer.addListener((data) => {
    const { x, y, z } = data;
    const g = calculateMagnitude(x, y, z);
    const timestamp = Date.now();

    callback({ g, timestamp });
  });

  console.log('Accelerometer started');
};

/**
 * Stop listening to accelerometer
 */
export const stopAccelerometer = (): void => {
  if (subscription) {
    subscription.remove();
    subscription = null;
    console.log('Accelerometer stopped');
  }
};

/**
 * Check if accelerometer is available
 */
export const isAccelerometerAvailable = async (): Promise<boolean> => {
  try {
    const available = await Accelerometer.isAvailableAsync();
    return available;
  } catch (error) {
    console.error('Error checking accelerometer:', error);
    return false;
  }
};

/**
 * Get current accelerometer reading (one-shot)
 */
export const getCurrentReading = (): Promise<AccelerometerData> => {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      if (tempSubscription) {
        tempSubscription.remove();
      }
      reject(new Error('Timeout getting accelerometer reading'));
    }, 1000);

    let tempSubscription: Subscription | null = Accelerometer.addListener((data) => {
      const { x, y, z } = data;
      const g = calculateMagnitude(x, y, z);
      const timestamp = Date.now();

      clearTimeout(timeout);
      if (tempSubscription) {
        tempSubscription.remove();
        tempSubscription = null;
      }
      resolve({ g, timestamp });
    });
  });
};