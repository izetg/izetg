import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { colors, spacing } from '../theme/colors';
import { useSettings } from '../context/SettingsContext';
import { useLogs } from '../context/LogContext';
import { ALL_SCENARIOS, runSimulation } from '../services/simulation';
import { TriggerEngine } from '../services/trigger';
import { SimulationScenario, SimulationResult } from '../types';

interface SimulationScreenProps {
  onClose: () => void;
}

const SimulationScreen: React.FC<SimulationScreenProps> = ({ onClose }) => {
  const { settings } = useSettings();
  const { addLog } = useLogs();
  const [selectedScenario, setSelectedScenario] = useState<SimulationScenario | null>(null);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [running, setRunning] = useState(false);
  const theme = colors.dark;

  // CRITICAL: Log when screen opens to verify no auto-trigger
  React.useEffect(() => {
    console.log('[SIMULATION SCREEN] Opened - NO auto-trigger, waiting for user action');
    // Reset any previous results
    setResult(null);
    setSelectedScenario(null);
    return () => {
      console.log('[SIMULATION SCREEN] Closed');
    };
  }, []);

  const getExpectedResult = (id: string): 'TRIGGER' | 'NO TRIGGER' => {
    return (id === 'drop-impact' || id === 'sudden-stop') ? 'TRIGGER' : 'NO TRIGGER';
  };

  const handleRunSimulation = async (scenario: SimulationScenario): Promise<void> => {
    setRunning(true);
    setSelectedScenario(scenario);
    setResult(null);
    
    try {
      console.log(`[SIMULATION] Starting: ${scenario.name}`);
      
      // Create engine in SIMULATION mode (armingUntilMs = 0)
      const engine = new TriggerEngine(settings.triggerConfig, undefined, 'SIMULATION');
      
      // Run simulation
      const simResult = runSimulation(scenario, (data) => {
        const result = engine.processReading(data);
        return {
          triggered: result.triggered,
          reason: result.reason,
        };
      });
      
      const resultData: SimulationResult = {
        triggered: simResult.triggered,
        triggerTime: simResult.triggerTime || undefined,
        threshold: { freeFallG: settings.triggerConfig.freeFallG, impactG: settings.triggerConfig.impactG },
        details: simResult.triggered 
          ? `Triggered at ${simResult.triggerTime}ms` 
          : simResult.readings[simResult.readings.length - 1]?.reason || 'No trigger detected',
      };
      
      setResult(resultData);
      
      // Log with source=simulation
      await addLog({ 
        timestamp: Date.now(), 
        type: 'SIMULATION', 
        detail: `[source=simulation] ${scenario.name}: ${simResult.triggered ? 'TRIGGERED' : 'NOT TRIGGERED'}` 
      });
      
      const expected = getExpectedResult(scenario.id);
      const actual = simResult.triggered ? 'TRIGGER' : 'NO TRIGGER';
      const passed = expected === actual;
      
      // Show latency in alert if triggered
      const latencyInfo = simResult.triggerTime ? `\nLatency: ${simResult.triggerTime}ms` : '';
      
      Alert.alert(
        passed ? 'Test Passed ✓' : 'Test Failed ✗', 
        `Expected: ${expected}\nActual: ${actual}${latencyInfo}\n\n${resultData.details}`
      );
      
      console.log(`[SIMULATION] Completed: ${passed ? 'PASS' : 'FAIL'}`);
    } catch (error) {
      Alert.alert('Error', `Simulation failed: ${error}`);
      console.error('[SIMULATION] Error:', error);
    } finally {
      setRunning(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose}><MaterialIcons name="close" size={28} color={theme.text} /></TouchableOpacity>
        <Text style={[styles.title, { color: theme.text }]}>Simulation</Text>
        <View style={styles.statusBadge}>
          <Text style={styles.statusText}>SAFE</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <Card style={styles.infoCard}>
          <MaterialIcons name="info-outline" size={24} color={theme.secondary} />
          <View style={{ flex: 1, marginLeft: spacing.md }}>
            <Text style={[styles.infoTitle, { color: theme.text }]}>Deterministic Testing</Text>
            <Text style={[styles.infoText, { color: theme.textSecondary }]}>
              Tests trigger logic without moving your device. Live sensors are PAUSED while in simulation mode.
              Press "Run Test" to execute scenarios.
            </Text>
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Current Thresholds</Text>
          <Text style={[styles.threshold, { color: theme.textSecondary }]}>
            Free Fall: <Text style={{ color: theme.primary }}>{settings.triggerConfig.freeFallG.toFixed(2)}g</Text> (min duration: 200ms)
          </Text>
          <Text style={[styles.threshold, { color: theme.textSecondary }]}>
            Impact: <Text style={{ color: theme.primary }}>{settings.triggerConfig.impactG.toFixed(2)}g</Text> (window: 1500ms)
          </Text>
          <Text style={[styles.threshold, { color: theme.textSecondary }]}>
            Debounce: <Text style={{ color: theme.warning }}>1500ms</Text> (no trigger in first 1.5s)
          </Text>
        </Card>

        <Text style={[styles.section, { color: theme.text }]}>Test Scenarios</Text>

        {ALL_SCENARIOS.map((scenario) => {
          const expected = getExpectedResult(scenario.id);
          const isSelected = selectedScenario?.id === scenario.id;
          return (
            <Card key={scenario.id} style={[styles.scenario, isSelected && { borderColor: theme.primary, borderWidth: 2 }]}>
              <Text style={[styles.scenarioName, { color: theme.text }]}>{scenario.name}</Text>
              <Text style={[styles.scenarioDesc, { color: theme.textSecondary }]}>{scenario.description}</Text>
              <Text style={[styles.expected, { color: theme.textSecondary }]}>Expected: <Text style={{ color: expected === 'TRIGGER' ? theme.warning : theme.success }}>{expected}</Text></Text>
              <Button title="Run Test" onPress={() => handleRunSimulation(scenario)} variant={expected === 'TRIGGER' ? 'danger' : 'secondary'}
                fullWidth loading={running && isSelected} disabled={running} style={{ marginTop: spacing.sm }} />
              {isSelected && result && (
                <View style={[styles.result, { backgroundColor: result.triggered ? 'rgba(239,83,80,0.1)' : 'rgba(102,187,106,0.1)' }]}>
                  <MaterialIcons name={result.triggered ? 'warning' : 'check-circle'} size={24} color={result.triggered ? theme.error : theme.success} />
                  <Text style={[styles.resultTitle, { color: result.triggered ? theme.error : theme.success }]}>{result.triggered ? 'TRIGGERED' : 'NOT TRIGGERED'}</Text>
                  <Text style={[styles.resultDetails, { color: theme.text }]}>{result.details}</Text>
                </View>
              )}
            </Card>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: '#3C3C3C' },
  title: { fontSize: 20, fontWeight: '600' },
  statusBadge: { 
    backgroundColor: '#4CAF50', 
    paddingHorizontal: 12, 
    paddingVertical: 4, 
    borderRadius: 12 
  },
  statusText: { 
    color: '#FFF', 
    fontSize: 12, 
    fontWeight: '700' 
  },
  scroll: { padding: spacing.md },
  infoCard: { flexDirection: 'row', marginBottom: spacing.md, backgroundColor: 'rgba(66,165,245,0.1)' },
  infoTitle: { fontSize: 16, fontWeight: '600', marginBottom: spacing.xs },
  infoText: { fontSize: 14, lineHeight: 20 },
  card: { marginBottom: spacing.md },
  cardTitle: { fontSize: 18, fontWeight: '600', marginBottom: spacing.md },
  threshold: { fontSize: 16, marginBottom: spacing.xs },
  section: { fontSize: 18, fontWeight: '600', marginVertical: spacing.md },
  scenario: { marginBottom: spacing.md },
  scenarioName: { fontSize: 16, fontWeight: '600' },
  scenarioDesc: { fontSize: 14, marginTop: spacing.xs, lineHeight: 20 },
  expected: { fontSize: 12, marginTop: spacing.sm },
  result: { marginTop: spacing.md, padding: spacing.md, borderRadius: 8 },
  resultTitle: { fontSize: 16, fontWeight: '700', marginLeft: spacing.sm },
  resultDetails: { fontSize: 14, marginTop: spacing.xs },
});

export default SimulationScreen;