import AsyncStorage from '@react-native-async-storage/async-storage';
import { TargetFile, LogEntry, AppSettings } from '../types';

const KEYS = {
  TARGETS: '@vanishkey:targets',
  LOGS: '@vanishkey:logs',
  SETTINGS: '@vanishkey:settings',
};

const DEFAULT_SETTINGS: AppSettings = {
  darkMode: 'system',
  autoPanicOnTrigger: true,
  triggerConfig: {
    freeFallG: 0.2,
    impactG: 1.5,
    windowMs: 1500,
  },
};

// Target Files Management
export const getTargets = async (): Promise<TargetFile[]> => {
  try {
    const data = await AsyncStorage.getItem(KEYS.TARGETS);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error loading targets:', error);
    return [];
  }
};

export const saveTargets = async (targets: TargetFile[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(KEYS.TARGETS, JSON.stringify(targets));
  } catch (error) {
    console.error('Error saving targets:', error);
    throw error;
  }
};

export const addTarget = async (target: TargetFile): Promise<void> => {
  const targets = await getTargets();
  const exists = targets.some(t => t.uri === target.uri);
  if (!exists) {
    targets.push(target);
    await saveTargets(targets);
  }
};

export const removeTarget = async (uri: string): Promise<void> => {
  const targets = await getTargets();
  const filtered = targets.filter(t => t.uri !== uri);
  await saveTargets(filtered);
};

export const clearTargets = async (): Promise<void> => {
  await saveTargets([]);
};

// Log Management
export const getLogs = async (): Promise<LogEntry[]> => {
  try {
    const data = await AsyncStorage.getItem(KEYS.LOGS);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error loading logs:', error);
    return [];
  }
};

export const saveLogs = async (logs: LogEntry[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(KEYS.LOGS, JSON.stringify(logs));
  } catch (error) {
    console.error('Error saving logs:', error);
    throw error;
  }
};

export const addLog = async (log: Omit<LogEntry, 'id'>): Promise<void> => {
  const logs = await getLogs();
  const newLog: LogEntry = {
    ...log,
    id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
  };
  logs.unshift(newLog);
  // Keep only last 500 logs
  if (logs.length > 500) {
    logs.splice(500);
  }
  await saveLogs(logs);
};

export const clearLogs = async (): Promise<void> => {
  await saveLogs([]);
};

// Settings Management
export const getSettings = async (): Promise<AppSettings> => {
  try {
    const data = await AsyncStorage.getItem(KEYS.SETTINGS);
    return data ? { ...DEFAULT_SETTINGS, ...JSON.parse(data) } : DEFAULT_SETTINGS;
  } catch (error) {
    console.error('Error loading settings:', error);
    return DEFAULT_SETTINGS;
  }
};

export const saveSettings = async (settings: AppSettings): Promise<void> => {
  try {
    await AsyncStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch (error) {
    console.error('Error saving settings:', error);
    throw error;
  }
};

export const updateSettings = async (partial: Partial<AppSettings>): Promise<AppSettings> => {
  const current = await getSettings();
  const updated = { ...current, ...partial };
  await saveSettings(updated);
  return updated;
};