import React, { useEffect, useMemo, useRef, useState, createContext, useContext } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { MaterialIcons } from '@expo/vector-icons';
import { colors, spacing } from '../theme/colors';

// ----------- Types -----------
type Mode = 'sim' | 'live';
type SimEvent = 'FALL' | 'SHAKE' | 'CANCEL';
type DetectorState = 'idle' | 'listening' | 'detected' | 'failed' | 'no_data';

interface SimulatorContextType {
  mode: Mode;
  setMode: (m: Mode) => void;
  emit: (e: SimEvent) => void;
  log: string[];
  clearLog: () => void;
}

// ----------- Simulator Context -----------
const SimCtx = createContext<SimulatorContextType>({
  mode: 'sim',
  setMode: () => {},
  emit: () => {},
  log: [],
  clearLog: () => {},
});

function useSimulator() {
  return useContext(SimCtx);
}

// ----------- Detector Hook -----------
function useFallDetector(
  mode: Mode,
  onDetect: (why: string) => void,
  onFail: (why: string) => void,
  pushLog: (l: string) => void
) {
  const [state, setState] = useState<DetectorState>('idle');
  const gotDataRef = useRef(false);
  const unsubRef = useRef<null | (() => void)>(null);
  const liveWindowRef = useRef<Array<{ t: number; mag: number }>>([]);
  
  // Sim detection lock and debounce
  const simArmedRef = useRef(false);        // Only armed after FALL button in Sim Mode
  const lastDetectAtRef = useRef(0);        // Debounce timestamp
  const DETECT_DEBOUNCE_MS = 2000;          // 2 second debounce

  // Pattern-matching tunables
  const PEAK_G = 2.2; // Peak threshold (>= 2.2g for impact)
  const CALM_G = 0.15; // Calm threshold (<= 0.15g for free fall)
  const CALM_MS = 600; // Minimum calm period duration
  const WINDOW_MS = 2500; // Pattern search window
  const SAMPLE_MS = 50; // ~20Hz sampling

  // Helper: Inject sample for simulation with lock check
  const injectSample = (mag: number) => {
    liveWindowRef.current.push({ t: Date.now(), mag });
    
    // Check pattern immediately after injection
    const cutoff = Date.now() - WINDOW_MS;
    liveWindowRef.current = liveWindowRef.current.filter((d) => d.t >= cutoff);
    
    const hasPeak = liveWindowRef.current.some((d) => d.mag >= PEAK_G);
    if (hasPeak) {
      const since = Date.now() - CALM_MS;
      const calmSlice = liveWindowRef.current.filter((d) => d.t >= since);
      if (calmSlice.length > 3) {
        const avg = calmSlice.reduce((s, d) => s + d.mag, 0) / calmSlice.length;
        if (avg <= CALM_G) {
          // Pattern matched - check lock and debounce
          const now = Date.now();
          
          // Debounce check
          if (now - lastDetectAtRef.current < DETECT_DEBOUNCE_MS) {
            pushLog(`[DEBOUNCE] Detection suppressed (${now - lastDetectAtRef.current}ms since last)`);
            return;
          }
          
          // Sim/Live lock check
          const canDetect = (mode === 'live') || (mode === 'sim' && simArmedRef.current);
          
          if (!canDetect) {
            pushLog(`[SIM LOCK] Detection blocked - not armed (press FALL button first)`);
            return;
          }
          
          // All checks passed - DETECT!
          lastDetectAtRef.current = now;
          pushLog(`[SIM] Pattern matched: peak detected, then calm (avg=${avg.toFixed(3)}g)`);
          setState('detected');
          onDetect('sim_fall_pattern_matched');
          
          // Disarm after detection
          simArmedRef.current = false;
        }
      }
    }
  };

  // Simulation triggers - Pattern-based with arming
  const simFall = () => {
    setState('listening');
    liveWindowRef.current = [];
    pushLog('[SIM] FALL button pressed - arming detection window (2s)');
    
    // ARM the sim detection
    simArmedRef.current = true;
    
    // Inject realistic fall pattern: impact → calm period
    pushLog('[SIM] FALL injected (impact+calm sequence)');
    injectSample(2.6); // Initial impact peak
    setTimeout(() => injectSample(0.08), 100);  // Free fall starts
    setTimeout(() => injectSample(0.10), 300);  // Free fall continues
    setTimeout(() => injectSample(0.12), 500);  // Free fall continues
    setTimeout(() => injectSample(0.09), 650);  // Still in free fall - should trigger
    
    // Auto-disarm after 2s
    setTimeout(() => {
      simArmedRef.current = false;
      pushLog('[SIM] Detection window closed (2s expired)');
    }, 2000);
  };

  const simShake = () => {
    setState('listening');
    liveWindowRef.current = [];
    simArmedRef.current = false; // Disarm
    pushLog('[SIM] SHAKE injected (noise only - no calm period)');
    
    // Inject shake pattern: random moderate movements, no calm
    for (let i = 0; i < 6; i++) {
      setTimeout(() => injectSample(1.2 + Math.random() * 0.7), i * 70);
    }
    
    // After shake sequence, mark as failed (no pattern match)
    setTimeout(() => {
      setState('failed');
      onFail('sim_shake_not_fall_pattern');
      pushLog('[SIM] No calm period detected - shake rejected');
    }, 900);
  };

  const simCancel = () => {
    pushLog('[SIM] CANCEL - reset to idle');
    setState('idle');
    liveWindowRef.current = [];
    simArmedRef.current = false; // Disarm
    lastDetectAtRef.current = 0; // Reset debounce
  };

  const handlers = useMemo(
    () => ({ simFall, simShake, simCancel }),
    []
  );

  // Live sensor listening
  useEffect(() => {
    if (mode !== 'live') return;

    setState('listening');
    gotDataRef.current = false;
    liveWindowRef.current = [];
    pushLog('[LIVE] Started listening to accelerometer');

    Accelerometer.setUpdateInterval(SAMPLE_MS);
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      gotDataRef.current = true;
      const mag = Math.sqrt(x * x + y * y + z * z);
      liveWindowRef.current.push({ t: Date.now(), mag });

      // Slide window
      const cutoff = Date.now() - WINDOW_MS;
      liveWindowRef.current = liveWindowRef.current.filter((d) => d.t >= cutoff);

      // Pattern: peak (>= PEAK_G) then calm (avg <= CALM_G for >= CALM_MS)
      const hasPeak = liveWindowRef.current.some((d) => d.mag >= PEAK_G);
      if (hasPeak) {
        const since = Date.now() - CALM_MS;
        const calmSlice = liveWindowRef.current.filter((d) => d.t >= since);
        if (calmSlice.length > 3) {
          const avg = calmSlice.reduce((s, d) => s + d.mag, 0) / calmSlice.length;
          if (avg <= CALM_G) {
            pushLog(`[LIVE] Pattern matched: peak detected, then calm (avg=${avg.toFixed(3)}g)`);
            setState('detected');
            onDetect('live_peak_then_calm');
            if (unsubRef.current) unsubRef.current();
          }
        }
      }
    });

    unsubRef.current = () => {
      sub && sub.remove();
      pushLog('[LIVE] Stopped listening');
    };

    // No data timeout
    const noDataTimer = setTimeout(() => {
      if (!gotDataRef.current) {
        setState('no_data');
        onFail('no_sensor_data_received');
        pushLog('[LIVE] No sensor data received in 3s');
      }
    }, 3000);

    return () => {
      clearTimeout(noDataTimer);
      unsubRef.current?.();
      unsubRef.current = null;
    };
  }, [mode]);

  return { state, ...handlers };
}

// ----------- UI Components -----------
function ModeToggle() {
  const { mode, setMode } = useSimulator();
  const theme = colors.dark;

  return (
    <View style={styles.modeToggle}>
      <Pressable
        onPress={() => setMode('sim')}
        style={[
          styles.modeButton,
          {
            backgroundColor: mode === 'sim' ? theme.primary : theme.surface,
            borderColor: mode === 'sim' ? theme.primary : theme.border,
          },
        ]}
      >
        <Text style={[styles.modeButtonText, { color: mode === 'sim' ? '#FFF' : theme.text }]}>
          Sim Mode
        </Text>
      </Pressable>
      <Pressable
        onPress={() => setMode('live')}
        style={[
          styles.modeButton,
          {
            backgroundColor: mode === 'live' ? theme.secondary : theme.surface,
            borderColor: mode === 'live' ? theme.secondary : theme.border,
          },
        ]}
      >
        <Text style={[styles.modeButtonText, { color: mode === 'live' ? '#FFF' : theme.text }]}>
          Live Mode
        </Text>
      </Pressable>
    </View>
  );
}

function SimPanel() {
  const { mode, emit } = useSimulator();
  const theme = colors.dark;
  const disabled = mode !== 'sim';

  return (
    <View style={[styles.simPanel, disabled && styles.simPanelDisabled]}>
      <Text style={[styles.sectionTitle, { color: theme.text }]}>Simulation Events</Text>
      <View style={styles.simButtons}>
        <Pressable
          onPress={() => !disabled && emit('FALL')}
          disabled={disabled}
          style={[styles.simButton, { backgroundColor: theme.success }]}
        >
          <MaterialIcons name="arrow-downward" size={20} color="#FFF" />
          <Text style={styles.simButtonText}>FALL</Text>
        </Pressable>
        <Pressable
          onPress={() => !disabled && emit('SHAKE')}
          disabled={disabled}
          style={[styles.simButton, { backgroundColor: theme.warning }]}
        >
          <MaterialIcons name="vibration" size={20} color="#FFF" />
          <Text style={styles.simButtonText}>SHAKE</Text>
        </Pressable>
        <Pressable
          onPress={() => !disabled && emit('CANCEL')}
          disabled={disabled}
          style={[styles.simButton, { backgroundColor: theme.disabled }]}
        >
          <MaterialIcons name="cancel" size={20} color="#FFF" />
          <Text style={styles.simButtonText}>CANCEL</Text>
        </Pressable>
      </View>
      {disabled && (
        <Text style={[styles.disabledText, { color: theme.textSecondary }]}>
          Simulation events only work in Sim Mode
        </Text>
      )}
    </View>
  );
}

// ----------- Main Component -----------
interface SimpleSimulationScreenProps {
  onClose: () => void;
}

export default function SimpleSimulationScreen({ onClose }: SimpleSimulationScreenProps) {
  const [mode, setMode] = useState<Mode>('sim');
  const [status, setStatus] = useState<DetectorState>('idle');
  const [log, setLog] = useState<string[]>([]);
  const theme = colors.dark;

  const pushLog = (l: string) =>
    setLog((prev) => [`${new Date().toLocaleTimeString()}: ${l}`, ...prev].slice(0, 200));

  const onDetect = (why: string) => {
    pushLog(`✅ DETECTED: ${why}`);
    setStatus('detected');
  };

  const onFail = (why: string) => {
    pushLog(`❌ FAILED: ${why}`);
    setStatus(why === 'no_sensor_data_received' ? 'no_data' : 'failed');
  };

  const { state, simFall, simShake, simCancel } = useFallDetector(mode, onDetect, onFail, pushLog);

  const emit = (e: SimEvent) => {
    if (e === 'FALL') simFall();
    if (e === 'SHAKE') simShake();
    if (e === 'CANCEL') simCancel();
  };

  useEffect(() => setStatus(state), [state]);

  const value = useMemo(
    () => ({
      mode,
      setMode,
      emit,
      log,
      clearLog: () => setLog([]),
    }),
    [mode, log]
  );

  const bannerConfig = {
    idle: { color: theme.surface, text: 'Ready', icon: 'fiber-manual-record' },
    listening: { color: theme.secondary, text: 'Listening...', icon: 'fiber-manual-record' },
    detected: { color: theme.success, text: 'Fall Detected ✅', icon: 'check-circle' },
    failed: { color: theme.error, text: 'Test Failed ❌', icon: 'error' },
    no_data: { color: theme.warning, text: 'No Sensor Data ⚠️', icon: 'warning' },
  }[status];

  return (
    <SimCtx.Provider value={value}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}>
            <MaterialIcons name="close" size={28} color={theme.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme.text }]}>Simple Test</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          <ModeToggle />

          <View
            style={[
              styles.statusBanner,
              { backgroundColor: bannerConfig.color, borderColor: bannerConfig.color },
            ]}
          >
            <MaterialIcons name={bannerConfig.icon as any} size={24} color="#FFF" />
            <Text style={styles.statusText}>{bannerConfig.text}</Text>
          </View>

          <SimPanel />

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          <View>
            <View style={styles.logHeader}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Event Log</Text>
              <Pressable onPress={() => value.clearLog()} style={styles.clearButton}>
                <Text style={[styles.clearButtonText, { color: theme.secondary }]}>Clear</Text>
              </Pressable>
            </View>
            <View style={[styles.logContainer, { borderColor: theme.border, backgroundColor: theme.card }]}>
              <ScrollView style={styles.logScroll}>
                {log.length === 0 ? (
                  <Text style={[styles.emptyLog, { color: theme.textSecondary }]}>No events yet</Text>
                ) : (
                  log.map((l, i) => (
                    <Text key={i} style={[styles.logEntry, { color: theme.text }]}>
                      {l}
                    </Text>
                  ))
                )}
              </ScrollView>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </SimCtx.Provider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#3C3C3C',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
  },
  headerSpacer: {
    width: 28,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
  },
  modeToggle: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  modeButton: {
    flex: 1,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
  },
  modeButtonText: {
    fontWeight: '600',
    fontSize: 16,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 2,
    gap: spacing.sm,
  },
  statusText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 16,
  },
  sectionTitle: {
    fontWeight: '600',
    fontSize: 16,
    marginBottom: spacing.sm,
  },
  simPanel: {
    opacity: 1,
  },
  simPanelDisabled: {
    opacity: 0.4,
  },
  simButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  simButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    borderRadius: 12,
    gap: spacing.xs,
  },
  simButtonText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 14,
  },
  disabledText: {
    fontSize: 12,
    marginTop: spacing.sm,
    fontStyle: 'italic',
  },
  divider: {
    height: 1,
    marginVertical: spacing.sm,
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  clearButton: {
    padding: spacing.xs,
  },
  clearButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  logContainer: {
    height: 240,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  logScroll: {
    padding: spacing.md,
  },
  logEntry: {
    fontSize: 12,
    marginBottom: spacing.xs,
    fontFamily: 'monospace',
  },
  emptyLog: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
});
