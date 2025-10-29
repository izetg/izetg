import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import { MaterialIcons } from '@expo/vector-icons';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { colors, spacing } from '../theme/colors';
import { useSettings } from '../context/SettingsContext';
import { useLogs } from '../context/LogContext';
import { getTargets, addTarget, clearTargets } from '../services/storage';
import { wipeTargets } from '../services/wipe';
import { vaultFastWipe } from '../services/vault';
import { startAccelerometer, stopAccelerometer, isAccelerometerAvailable } from '../services/sensors';
import { TriggerEngine } from '../services/trigger';
import { TargetFile } from '../types';
import SettingsScreen from './SettingsScreen';
import LogScreen from './LogScreen';
import SimulationScreen from './SimulationScreen';
import SimpleSimulationScreen from './SimpleSimulationScreen';

const HomeScreen: React.FC = () => {
  const { settings } = useSettings();
  const { addLog } = useLogs();
  const [targets, setTargets] = useState<TargetFile[]>([]);
  const [isDetecting, setIsDetecting] = useState(false);
  const [sensorAvailable, setSensorAvailable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [showSimulation, setShowSimulation] = useState(false);
  const [showSimpleTest, setShowSimpleTest] = useState(false);
  const triggerEngineRef = useRef<TriggerEngine | null>(null);

  const theme = colors.dark;

  useEffect(() => {
    loadTargets();
    checkSensor();
  }, []);

  // CRITICAL: Stop live detection when entering simulation
  const handleOpenSimulation = (): void => {
    if (isDetecting) {
      console.log('[NAVIGATION] Pausing live detection for simulation');
      stopAccelerometer();
      // Keep isDetecting true so we can resume later
    }
    setShowSimulation(true);
  };

  // Resume live detection when closing simulation
  const handleCloseSimulation = (): void => {
    setShowSimulation(false);
    if (isDetecting && triggerEngineRef.current) {
      console.log('[NAVIGATION] Resuming live detection');
      startAccelerometer((data) => {
        triggerEngineRef.current?.processReading(data);
      });
    }
  };

  const checkSensor = async (): Promise<void> => {
    const available = await isAccelerometerAvailable();
    setSensorAvailable(available);
    if (!available) {
      Alert.alert('Sensor Unavailable', 'Accelerometer is not available on this device.');
    }
  };

  const loadTargets = async (): Promise<void> => {
    const loaded = await getTargets();
    setTargets(loaded);
  };

  const handleSelectFiles = async (): Promise<void> => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        multiple: true,
        copyToCacheDirectory: false,
      });

      if (!result.canceled && result.assets) {
        for (const asset of result.assets) {
          const target: TargetFile = {
            uri: asset.uri,
            name: asset.name,
            addedAt: Date.now(),
          };
          await addTarget(target);
        }
        await loadTargets();
        Alert.alert('Success', `Added ${result.assets.length} file(s) to targets`);
      }
    } catch (error) {
      console.error('Error selecting files:', error);
      Alert.alert('Error', 'Failed to select files');
    }
  };

  const handlePanicWipe = async (): Promise<void> => {
    Alert.alert(
      'PANIC WIPE',
      'This will DELETE all selected files and destroy encryption keys. This action is IRREVERSIBLE!',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'WIPE NOW',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              const wipeResult = await wipeTargets(targets);
              await vaultFastWipe();
              await clearTargets();
              await loadTargets();

              await addLog({
                timestamp: Date.now(),
                type: 'PANIC',
                detail: `Wiped ${wipeResult.deleted}/${wipeResult.total} files`,
                itemCount: wipeResult.deleted,
              });

              Alert.alert(
                'Wipe Complete',
                `Deleted: ${wipeResult.deleted}\nFailed: ${wipeResult.failed}\nVault key destroyed.`,
              );
            } catch (error) {
              Alert.alert('Error', `Panic wipe failed: ${error}`);
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleStartDetection = async (): Promise<void> => {
    if (!sensorAvailable) {
      Alert.alert('Error', 'Accelerometer not available');
      return;
    }

    try {
      const engine = new TriggerEngine(settings.triggerConfig, async (result) => {
        console.log('[LIVE] TRIGGER ACTIVATED!', result.reason);
        stopDetection();
        
        await addLog({
          timestamp: Date.now(),
          type: 'TRIGGER',
          detail: `[source=live] ${result.reason || 'Fall/impact detected'}`,
        });

        if (settings.autoPanicOnTrigger) {
          handlePanicWipe();
        } else {
          Alert.alert(
            'Trigger Detected!',
            `Fall/impact detected.\n\n${result.reason}\n\nWipe data now?`,
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Wipe', style: 'destructive', onPress: handlePanicWipe },
            ]
          );
        }
      }, 'LIVE');

      triggerEngineRef.current = engine;

      startAccelerometer((data) => {
        engine.processReading(data);
      });

      setIsDetecting(true);

      await addLog({
        timestamp: Date.now(),
        type: 'DETECTION_START',
        detail: '[source=live] Fall detection started - arming for 1.5s',
      });

      Alert.alert('Detection Started', 'Monitoring for falls/impacts\n\nArming: 1.5s (no trigger during this period)');
    } catch (error) {
      Alert.alert('Error', `Failed to start detection: ${error}`);
    }
  };

  const stopDetection = (): void => {
    stopAccelerometer();
    setIsDetecting(false);
    triggerEngineRef.current = null;

    addLog({
      timestamp: Date.now(),
      type: 'DETECTION_STOP',
      detail: 'Fall detection stopped',
    });
  };

  const handleStopDetection = (): void => {
    stopDetection();
    Alert.alert('Detection Stopped', 'No longer monitoring sensors');
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <MaterialIcons name="security" size={48} color={theme.primary} />
          <Text style={[styles.title, { color: theme.text }]}>VanishKey</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Panic Data Protection
          </Text>
        </View>

        <Card style={styles.card}>
          <Button
            title="PANIC — WIPE NOW"
            onPress={handlePanicWipe}
            variant="danger"
            fullWidth
            loading={loading}
            icon={<MaterialIcons name="warning" size={24} color="#FFF" />}
          />
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Fall Detection</Text>
          <View style={styles.statusRow}>
            <Text style={[styles.statusLabel, { color: theme.textSecondary }]}>Status:</Text>
            <View style={[styles.statusBadge, { backgroundColor: isDetecting ? theme.success : theme.disabled }]}>
              <Text style={styles.statusText}>{isDetecting ? 'ACTIVE' : 'INACTIVE'}</Text>
            </View>
          </View>
          
          {!isDetecting ? (
            <Button
              title="Start Detection"
              onPress={handleStartDetection}
              variant="secondary"
              fullWidth
              icon={<MaterialIcons name="play-arrow" size={24} color="#FFF" />}
            />
          ) : (
            <Button
              title="Stop Detection"
              onPress={handleStopDetection}
              variant="outline"
              fullWidth
              icon={<MaterialIcons name="stop" size={24} color={theme.secondary} />}
            />
          )}
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Target Files</Text>
          <Text style={[styles.infoText, { color: theme.textSecondary }]}>
            {targets.length} file(s) selected for panic deletion
          </Text>
          
          <Button
            title="Select Files"
            onPress={handleSelectFiles}
            variant="outline"
            fullWidth
            style={styles.actionButton}
            icon={<MaterialIcons name="folder-open" size={24} color={theme.primary} />}
          />

          {targets.length > 0 && (
            <View style={styles.targetList}>
              {targets.slice(0, 3).map((target, index) => (
                <View key={index} style={[styles.targetItem, { borderColor: theme.border }]}>
                  <MaterialIcons name="insert-drive-file" size={20} color={theme.textSecondary} />
                  <Text style={[styles.targetName, { color: theme.textSecondary }]} numberOfLines={1}>
                    {target.name}
                  </Text>
                </View>
              ))}
              {targets.length > 3 && (
                <Text style={[styles.moreText, { color: theme.textSecondary }]}>
                  +{targets.length - 3} more
                </Text>
              )}
            </View>
          )}
        </Card>

        <View style={styles.actionGrid}>
          <TouchableOpacity
            style={[styles.gridButton, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => setShowSettings(true)}
          >
            <MaterialIcons name="settings" size={32} color={theme.primary} />
            <Text style={[styles.gridButtonText, { color: theme.text }]}>Settings</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.gridButton, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => setShowLogs(true)}
          >
            <MaterialIcons name="list" size={32} color={theme.secondary} />
            <Text style={[styles.gridButtonText, { color: theme.text }]}>Logs</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.gridButton, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={handleOpenSimulation}
          >
            <MaterialIcons name="science" size={32} color={theme.warning} />
            <Text style={[styles.gridButtonText, { color: theme.text }]}>Simulation</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.gridButton, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => setShowSimpleTest(true)}
          >
            <MaterialIcons name="bug-report" size={32} color={theme.success} />
            <Text style={[styles.gridButtonText, { color: theme.text }]}>Simple Test</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal visible={showSettings} animationType="slide" presentationStyle="pageSheet">
        <SettingsScreen onClose={() => setShowSettings(false)} />
      </Modal>

      <Modal visible={showLogs} animationType="slide" presentationStyle="pageSheet">
        <LogScreen onClose={() => setShowLogs(false)} />
      </Modal>

      <Modal visible={showSimulation} animationType="slide" presentationStyle="pageSheet">
        <SimulationScreen onClose={handleCloseSimulation} />
      </Modal>

      <Modal visible={showSimpleTest} animationType="slide" presentationStyle="pageSheet">
        <SimpleSimulationScreen onClose={() => setShowSimpleTest(false)} />
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
  },
  header: {
    alignItems: 'center',
    marginVertical: spacing.lg,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    marginTop: spacing.sm,
  },
  subtitle: {
    fontSize: 16,
    marginTop: spacing.xs,
  },
  card: {
    marginBottom: spacing.md,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  statusLabel: {
    fontSize: 16,
    marginRight: spacing.sm,
  },
  statusBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 12,
  },
  statusText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 12,
  },
  infoText: {
    fontSize: 14,
    marginBottom: spacing.md,
  },
  actionButton: {
    marginTop: spacing.sm,
  },
  targetList: {
    marginTop: spacing.md,
  },
  targetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  targetName: {
    marginLeft: spacing.sm,
    flex: 1,
    fontSize: 14,
  },
  moreText: {
    fontSize: 14,
    marginTop: spacing.sm,
    fontStyle: 'italic',
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  gridButton: {
    width: '48%',
    aspectRatio: 1,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  gridButtonText: {
    marginTop: spacing.sm,
    fontSize: 14,
    fontWeight: '600',
  },
});

export default HomeScreen;
