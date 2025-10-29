import { TriggerConfig, AccelerometerData, TriggerResult } from '../types';

export type DetectionMode = 'LIVE' | 'SIMULATION';

interface TriggerState {
  isInFreeFall: boolean;
  freeFallStartTime: number | null;
  freeFallDuration: number;
  triggered: boolean;
  lastTriggerTime: number | null;
  armingUntilMs: number;
  peakFreeFallG: number | null;
  peakImpactG: number | null;
}

interface ExtendedTriggerConfig extends TriggerConfig {
  freeFallMinDuration: number;
  cooldownMs: number;
  debounceMs: number;
  orientationDelta?: number;
}

export class TriggerEngine {
  private config: ExtendedTriggerConfig;
  private state: TriggerState;
  private onTrigger?: (result: TriggerResult) => void;
  private mode: DetectionMode;

  constructor(config: TriggerConfig, onTrigger?: (result: TriggerResult) => void, mode: DetectionMode = 'LIVE') {
    this.config = {
      ...config,
      freeFallMinDuration: 200,
      cooldownMs: 3000,
      debounceMs: 1500,
    };
    this.onTrigger = onTrigger;
    this.mode = mode;
    
    // CRITICAL: Only arm in LIVE mode
    const armingUntilMs = mode === 'LIVE' ? Date.now() + this.config.debounceMs : 0;
    
    this.state = {
      isInFreeFall: false,
      freeFallStartTime: null,
      freeFallDuration: 0,
      triggered: false,
      lastTriggerTime: null,
      armingUntilMs,
      peakFreeFallG: null,
      peakImpactG: null,
    };
    
    if (mode === 'LIVE') {
      console.log(`[LIVE] Arming until ${new Date(armingUntilMs).toISOString()} (${this.config.debounceMs}ms)`);
    } else {
      console.log('[SIMULATION] No arming - ready immediately');
    }
  }

  /**
   * Update trigger configuration
   */
  updateConfig(config: Partial<ExtendedTriggerConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Reset trigger state
   */
  reset(): void {
    const armingUntilMs = this.mode === 'LIVE' ? Date.now() + this.config.debounceMs : 0;
    
    this.state = {
      isInFreeFall: false,
      freeFallStartTime: null,
      freeFallDuration: 0,
      triggered: false,
      lastTriggerTime: null,
      armingUntilMs,
      peakFreeFallG: null,
      peakImpactG: null,
    };
  }

  /**
   * Set detection mode and reset arming
   */
  setMode(mode: DetectionMode): void {
    this.mode = mode;
    const armingUntilMs = mode === 'LIVE' ? Date.now() + this.config.debounceMs : 0;
    this.state.armingUntilMs = armingUntilMs;
    
    if (mode === 'LIVE') {
      console.log(`[LIVE] Mode set, arming until ${this.config.debounceMs}ms`);
    } else {
      console.log('[SIMULATION] Mode set, no arming');
    }
  }

  /**
   * Process accelerometer reading with debounce, cooldown, and anti-spike
   * Returns TriggerResult with detailed decision
   */
  processReading(data: AccelerometerData): TriggerResult {
    const now = Date.now();
    const { g, timestamp } = data;
    const { freeFallG, impactG, windowMs, freeFallMinDuration } = this.config;

    const result: TriggerResult = {
      triggered: false,
      timestamp,
      mode: this.mode,
      reason: '',
      peakFreeFallG: this.state.peakFreeFallG,
      peakImpactG: this.state.peakImpactG,
    };

    // CRITICAL: Only check arming in LIVE mode
    if (this.mode === 'LIVE' && now < this.state.armingUntilMs) {
      const remaining = this.state.armingUntilMs - now;
      result.reason = `IGNORED: Arming/debounce (${remaining}ms remaining)`;
      return result;
    }

    // Check cooldown period
    if (this.state.lastTriggerTime && (now - this.state.lastTriggerTime) < this.config.cooldownMs) {
      const elapsed = now - this.state.lastTriggerTime;
      result.reason = `IGNORED: Cooldown active (${elapsed}ms < ${this.config.cooldownMs}ms)`;
      return result;
    }

    // Detect free fall
    if (g < freeFallG) {
      if (!this.state.isInFreeFall) {
        this.state.isInFreeFall = true;
        this.state.freeFallStartTime = timestamp;
        this.state.peakFreeFallG = g;
        console.log(`[${this.mode}] Free fall detected at t=${timestamp}, g=${g.toFixed(3)}`);
      } else {
        // Update peak free fall
        if (g < (this.state.peakFreeFallG || Infinity)) {
          this.state.peakFreeFallG = g;
        }
      }
      this.state.freeFallDuration = timestamp - (this.state.freeFallStartTime || timestamp);
    } else if (this.state.isInFreeFall) {
      // We were in free fall, now check for impact
      const timeSinceFreeFall = this.state.freeFallStartTime
        ? timestamp - this.state.freeFallStartTime
        : 0;

      // Check if free fall duration meets minimum requirement
      if (this.state.freeFallDuration < freeFallMinDuration) {
        result.reason = `IGNORED: Free fall too brief (${this.state.freeFallDuration}ms < ${freeFallMinDuration}ms)`;
        this.state.isInFreeFall = false;
        this.state.freeFallStartTime = null;
        this.state.freeFallDuration = 0;
        this.state.peakFreeFallG = null;
        return result;
      }

      if (g > impactG && timeSinceFreeFall <= windowMs) {
        // TRIGGER!
        this.state.peakImpactG = g;
        result.triggered = true;
        result.reason = `TRIGGERED: Free fall (${this.state.freeFallDuration}ms, ${this.state.peakFreeFallG?.toFixed(3)}g) → Impact (${g.toFixed(3)}g) after ${timeSinceFreeFall}ms`;
        result.peakFreeFallG = this.state.peakFreeFallG;
        result.peakImpactG = g;

        console.log(`[${this.mode}] ${result.reason}`);
        
        this.state.triggered = true;
        this.state.lastTriggerTime = timestamp;
        this.state.isInFreeFall = false;
        
        if (this.onTrigger) {
          this.onTrigger(result);
        }
        
        return result;
      } else if (timeSinceFreeFall > windowMs) {
        // Free fall ended without impact within window
        result.reason = `IGNORED: No impact within window (${timeSinceFreeFall}ms > ${windowMs}ms)`;
        console.log(`[${this.mode}] ${result.reason}`);
        this.state.isInFreeFall = false;
        this.state.freeFallStartTime = null;
        this.state.freeFallDuration = 0;
        this.state.peakFreeFallG = null;
      }
    }

    return result;
  }

  /**
   * Check if already triggered
   */
  hasTriggered(): boolean {
    return this.state.triggered;
  }

  /**
   * Get current state (for debugging/simulation)
   */
  getState(): TriggerState {
    return { ...this.state };
  }

  /**
   * Get current mode
   */
  getMode(): DetectionMode {
    return this.mode;
  }

  /**
   * Get remaining arming time in ms (LIVE mode only)
   */
  getRemainingArmingTime(): number {
    if (this.mode !== 'LIVE') return 0;
    const remaining = this.state.armingUntilMs - Date.now();
    return Math.max(0, remaining);
  }

  /**
   * Get time since last trigger (for cooldown visualization)
   */
  getTimeSinceLastTrigger(): number | null {
    if (!this.state.lastTriggerTime) return null;
    return Date.now() - this.state.lastTriggerTime;
  }
}