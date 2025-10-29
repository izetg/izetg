import { SimulationScenario, AccelerometerData } from '../types';

/**
 * Generate deterministic sensor sequences for testing
 */

// Scenario 1: Drop and Impact (should trigger)
export const dropAndImpact: SimulationScenario = {
  id: 'drop-impact',
  name: 'Drop and Impact',
  description: 'Simulates dropping phone - free fall followed by impact',
  sequence: [
    { tMs: 0, g: 1.0 },      // Normal (1g)
    { tMs: 100, g: 0.95 },   // Starting to fall
    { tMs: 200, g: 0.15 },   // Free fall (< 0.2g)
    { tMs: 300, g: 0.12 },   // Free fall continues
    { tMs: 400, g: 0.10 },   // Free fall continues
    { tMs: 500, g: 0.08 },   // Deep free fall
    { tMs: 600, g: 2.8 },    // IMPACT! (> 1.5g)
    { tMs: 700, g: 1.2 },    // Settling
    { tMs: 800, g: 1.0 },    // Back to normal
  ],
};

// Scenario 2: Sudden Stop (should trigger)
export const suddenStop: SimulationScenario = {
  id: 'sudden-stop',
  name: 'Sudden Stop',
  description: 'Simulates sudden deceleration after brief free fall',
  sequence: [
    { tMs: 0, g: 1.0 },
    { tMs: 50, g: 0.9 },
    { tMs: 100, g: 0.18 },   // Brief free fall
    { tMs: 150, g: 0.15 },
    { tMs: 200, g: 1.8 },    // Sharp stop/impact
    { tMs: 250, g: 1.1 },
    { tMs: 300, g: 1.0 },
  ],
};

// Scenario 3: Shake/Noise (should NOT trigger)
export const shakeNoise: SimulationScenario = {
  id: 'shake-noise',
  name: 'Shake/Vibration',
  description: 'Random movement without true free fall - should NOT trigger',
  sequence: [
    { tMs: 0, g: 1.0 },
    { tMs: 50, g: 1.3 },
    { tMs: 100, g: 0.8 },
    { tMs: 150, g: 1.2 },
    { tMs: 200, g: 0.9 },
    { tMs: 250, g: 1.4 },
    { tMs: 300, g: 0.7 },    // Brief dip but not sustained
    { tMs: 350, g: 1.1 },
    { tMs: 400, g: 0.95 },
    { tMs: 450, g: 1.0 },
  ],
};

// Scenario 4: False Positive Test - Phone at rest (should NOT trigger)
export const falsePositiveStill: SimulationScenario = {
  id: 'false-positive-still',
  name: 'Phone at Rest',
  description: 'Phone lying still - should NOT trigger',
  sequence: [
    { tMs: 0, g: 1.0 },
    { tMs: 100, g: 1.01 },
    { tMs: 200, g: 0.99 },
    { tMs: 300, g: 1.0 },
    { tMs: 400, g: 1.02 },
    { tMs: 500, g: 0.98 },
    { tMs: 600, g: 1.0 },
  ],
};

// Scenario 5: Walking (should NOT trigger)
export const walking: SimulationScenario = {
  id: 'walking',
  name: 'Walking',
  description: 'Normal walking motion - should NOT trigger',
  sequence: [
    { tMs: 0, g: 1.0 },
    { tMs: 100, g: 1.1 },
    { tMs: 200, g: 0.9 },
    { tMs: 300, g: 1.15 },
    { tMs: 400, g: 0.85 },
    { tMs: 500, g: 1.2 },
    { tMs: 600, g: 0.88 },
    { tMs: 700, g: 1.0 },
  ],
};

export const ALL_SCENARIOS: SimulationScenario[] = [
  dropAndImpact,
  suddenStop,
  shakeNoise,
  falsePositiveStill,
  walking,
];

/**
 * Simulate scenario with a trigger engine
 * Returns array of processed readings with trigger status
 * NOTE: This only runs when explicitly called - does NOT affect live detection
 */
export const runSimulation = (
  scenario: SimulationScenario,
  processFn: (data: AccelerometerData) => { triggered: boolean; reason?: string }
): {
  triggered: boolean;
  triggerTime: number | null;
  readings: Array<AccelerometerData & { triggered: boolean; reason?: string }>;
} => {
  let triggered = false;
  let triggerTime: number | null = null;
  const readings: Array<AccelerometerData & { triggered: boolean; reason?: string }> = [];

  console.log(`[SIMULATION] Starting scenario: ${scenario.name}`);

  for (const point of scenario.sequence) {
    const data: AccelerometerData = {
      g: point.g,
      timestamp: point.tMs,
    };

    const result = processFn(data);
    
    if (result.triggered && !triggered) {
      triggered = true;
      triggerTime = point.tMs;
      console.log(`[SIMULATION] Triggered at ${triggerTime}ms`);
    }

    readings.push({
      ...data,
      triggered: result.triggered,
      reason: result.reason,
    });
  }

  console.log(`[SIMULATION] Completed: ${triggered ? 'TRIGGERED' : 'NO TRIGGER'}`);
  return { triggered, triggerTime, readings };
};