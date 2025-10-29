import { TriggerConfig, AccelerometerData } from '../types';

interface TriggerState {
  isInFreeFall: boolean;
  freeFallStartTime: number | null;
  triggered: boolean;
}

export class TriggerEngine {
  private config: TriggerConfig;
  private state: TriggerState;
  private onTrigger?: () => void;

  constructor(config: TriggerConfig, onTrigger?: () => void) {
    this.config = config;
    this.onTrigger = onTrigger;
    this.state = {
      isInFreeFall: false,
      freeFallStartTime: null,
      triggered: false,
    };
  }

  /**
   * Update trigger configuration
   */
  updateConfig(config: TriggerConfig): void {
    this.config = config;
  }

  /**
   * Reset trigger state
   */
  reset(): void {
    this.state = {
      isInFreeFall: false,
      freeFallStartTime: null,
      triggered: false,
    };
  }

  /**
   * Process accelerometer reading
   * Returns true if trigger condition is met
   */
  processReading(data: AccelerometerData): boolean {
    const { g, timestamp } = data;
    const { freeFallG, impactG, windowMs } = this.config;

    // Detect free fall
    if (g < freeFallG) {
      if (!this.state.isInFreeFall) {
        this.state.isInFreeFall = true;
        this.state.freeFallStartTime = timestamp;
        console.log(`Free fall detected at t=${timestamp}, g=${g.toFixed(3)}`);
      }
    } else if (this.state.isInFreeFall) {
      // We were in free fall, now check for impact
      const timeSinceFreeFall = this.state.freeFallStartTime
        ? timestamp - this.state.freeFallStartTime
        : 0;

      if (g > impactG && timeSinceFreeFall <= windowMs) {
        // TRIGGER!
        console.log(
          `IMPACT DETECTED! g=${g.toFixed(3)} after ${timeSinceFreeFall}ms of free fall`
        );
        this.state.triggered = true;
        this.state.isInFreeFall = false;
        
        if (this.onTrigger) {
          this.onTrigger();
        }
        
        return true;
      } else if (timeSinceFreeFall > windowMs) {
        // Free fall ended without impact within window
        console.log(
          `Free fall ended without impact (${timeSinceFreeFall}ms elapsed)`
        );
        this.state.isInFreeFall = false;
        this.state.freeFallStartTime = null;
      }
    }

    return false;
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
}