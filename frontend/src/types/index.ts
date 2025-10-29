export interface SensorReading {
  x: number;
  y: number;
  z: number;
  timestamp: number;
}

export interface AccelerometerData {
  g: number;
  timestamp: number;
}

export interface TriggerConfig {
  freeFallG: number;
  impactG: number;
  windowMs: number;
  freeFallMinDuration?: number;
  cooldownMs?: number;
  debounceMs?: number;
  orientationDelta?: number;
}

export interface TriggerResult {
  triggered: boolean;
  timestamp: number;
  mode: 'LIVE' | 'SIMULATION';
  reason: string;
  peakFreeFallG: number | null;
  peakImpactG: number | null;
}

export interface TargetFile {
  uri: string;
  name: string;
  addedAt: number;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  type: 'PANIC' | 'TRIGGER' | 'IMPORT' | 'VAULT_WIPE' | 'KEY_DESTROY' | 'DETECTION_START' | 'DETECTION_STOP' | 'SIMULATION';
  detail: string;
  itemCount?: number;
}

export interface AppSettings {
  darkMode: 'system' | 'light' | 'dark';
  autoPanicOnTrigger: boolean;
  triggerConfig: TriggerConfig;
}

export interface WipeResult {
  total: number;
  deleted: number;
  failed: number;
  details: Array<{
    uri: string;
    success: boolean;
    error?: string;
  }>;
}

export interface SimulationScenario {
  id: string;
  name: string;
  description: string;
  sequence: Array<{ tMs: number; g: number }>;
}

export interface SimulationResult {
  triggered: boolean;
  triggerTime?: number;
  threshold: {
    freeFallG: number;
    impactG: number;
  };
  details: string;
}

export interface VaultFile {
  id: string;
  name: string;
  encryptedPath: string;
  importedAt: number;
  size: number;
}