import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Slider from '@react-native-community/slider';
import { MaterialIcons } from '@expo/vector-icons';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { colors, spacing } from '../theme/colors';
import { useSettings } from '../context/SettingsContext';
import { destroyMasterKey } from '../services/keyManager';
import { vaultWipeAll } from '../services/vault';
import { useLogs } from '../context/LogContext';

interface SettingsScreenProps {
  onClose: () => void;
}

const SettingsScreen: React.FC<SettingsScreenProps> = ({ onClose }) => {
  const { settings, updateSettings } = useSettings();
  const { addLog } = useLogs();
  const [localFreeFallG, setLocalFreeFallG] = useState(settings.triggerConfig.freeFallG);
  const [localImpactG, setLocalImpactG] = useState(settings.triggerConfig.impactG);
  
  const theme = colors.dark;

  const handleSaveThresholds = async (): Promise<void> => {
    await updateSettings({
      triggerConfig: {
        ...settings.triggerConfig,
        freeFallG: localFreeFallG,
        impactG: localImpactG,
      },
    });
    Alert.alert('Saved', 'Threshold settings updated');
  };

  const handleDestroyKey = (): void => {
    Alert.alert(
      'Destroy Master Key',
      'This will make ALL encrypted vault data permanently unreadable. This action cannot be undone!',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Destroy Key',
          style: 'destructive',
          onPress: async () => {
            try {
              await destroyMasterKey();
              await addLog({
                timestamp: Date.now(),
                type: 'KEY_DESTROY',
                detail: 'Master key destroyed',
              });
              Alert.alert('Success', 'Master key has been destroyed');
            } catch (error) {
              Alert.alert('Error', `Failed to destroy key: ${error}`);
            }
          },
        },
      ]
    );
  };

  const handleWipeVault = (): void => {
    Alert.alert(
      'Wipe Vault',
      'This will delete all encrypted files in the vault and destroy the master key. Cannot be undone!',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Wipe Vault',
          style: 'destructive',
          onPress: async () => {
            try {
              const count = await vaultWipeAll();
              await addLog({
                timestamp: Date.now(),
                type: 'VAULT_WIPE',
                detail: `Wiped ${count} vault files`,
                itemCount: count,
              });
              Alert.alert('Success', `Wiped ${count} files from vault`);
            } catch (error) {
              Alert.alert('Error', `Failed to wipe vault: ${error}`);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <MaterialIcons name="close" size={28} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.text }]}>Settings</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Card style={styles.card}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Appearance</Text>
          
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={[styles.settingLabel, { color: theme.text }]}>Dark Mode</Text>
              <Text style={[styles.settingDesc, { color: theme.textSecondary }]}>
                Currently: {settings.darkMode}
              </Text>
            </View>
            <Switch
              value={settings.darkMode === 'dark'}
              onValueChange={(value) =>
                updateSettings({ darkMode: value ? 'dark' : 'light' })
              }
            />
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Panic Behavior</Text>
          
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={[styles.settingLabel, { color: theme.text }]}>Auto-Panic on Trigger</Text>
              <Text style={[styles.settingDesc, { color: theme.textSecondary }]}>
                Automatically wipe when fall is detected
              </Text>
            </View>
            <Switch
              value={settings.autoPanicOnTrigger}
              onValueChange={(value) => updateSettings({ autoPanicOnTrigger: value })}
            />
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Detection Thresholds</Text>
          
          <View style={styles.sliderContainer}>
            <View style={styles.sliderHeader}>
              <Text style={[styles.sliderLabel, { color: theme.text }]}>Free Fall Threshold</Text>
              <Text style={[styles.sliderValue, { color: theme.primary }]}>
                {localFreeFallG.toFixed(2)}g
              </Text>
            </View>
            <Slider
              style={styles.slider}
              minimumValue={0.1}
              maximumValue={0.5}
              step={0.05}
              value={localFreeFallG}
              onValueChange={setLocalFreeFallG}
              minimumTrackTintColor={theme.primary}
              maximumTrackTintColor={theme.disabled}
            />
            <Text style={[styles.sliderDesc, { color: theme.textSecondary }]}>
              Lower = more sensitive (0.1 - 0.5)
            </Text>
          </View>

          <View style={styles.sliderContainer}>
            <View style={styles.sliderHeader}>
              <Text style={[styles.sliderLabel, { color: theme.text }]}>Impact Threshold</Text>
              <Text style={[styles.sliderValue, { color: theme.primary }]}>
                {localImpactG.toFixed(2)}g
              </Text>
            </View>
            <Slider
              style={styles.slider}
              minimumValue={1.0}
              maximumValue={3.0}
              step={0.1}
              value={localImpactG}
              onValueChange={setLocalImpactG}
              minimumTrackTintColor={theme.primary}
              maximumTrackTintColor={theme.disabled}
            />
            <Text style={[styles.sliderDesc, { color: theme.textSecondary }]}>
              Higher = harder impact needed (1.0 - 3.0)
            </Text>
          </View>

          <Button
            title="Save Thresholds"
            onPress={handleSaveThresholds}
            variant="secondary"
            fullWidth
          />
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Danger Zone</Text>
          
          <Button
            title="Destroy Master Key"
            onPress={handleDestroyKey}
            variant="danger"
            fullWidth
            style={styles.dangerButton}
            icon={<MaterialIcons name="vpn-key" size={20} color="#FFF" />}
          />
          
          <Button
            title="Wipe Vault"
            onPress={handleWipeVault}
            variant="danger"
            fullWidth
            style={styles.dangerButton}
            icon={<MaterialIcons name="delete-forever" size={20} color="#FFF" />}
          />
        </Card>

        <View style={styles.infoCard}>
          <MaterialIcons name="info-outline" size={24} color={theme.textSecondary} />
          <Text style={[styles.infoText, { color: theme.textSecondary }]}>
            Changes to thresholds will apply to the next detection session.
            Destroying the master key makes all vault data permanently unreadable.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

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
  closeButton: {
    padding: spacing.xs,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
  },
  placeholder: {
    width: 36,
  },
  scrollContent: {
    padding: spacing.md,
  },
  card: {
    marginBottom: spacing.md,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: spacing.md,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  settingInfo: {
    flex: 1,
    marginRight: spacing.md,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  settingDesc: {
    fontSize: 14,
    marginTop: spacing.xs,
  },
  sliderContainer: {
    marginBottom: spacing.lg,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sliderLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  sliderValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  slider: {
    width: '100%',
    height: 40,
  },
  sliderDesc: {
    fontSize: 12,
    marginTop: spacing.xs,
  },
  dangerButton: {
    marginTop: spacing.sm,
  },
  infoCard: {
    flexDirection: 'row',
    padding: spacing.md,
    backgroundColor: 'rgba(255, 152, 0, 0.1)',
    borderRadius: 8,
    marginTop: spacing.md,
  },
  infoText: {
    flex: 1,
    marginLeft: spacing.sm,
    fontSize: 14,
    lineHeight: 20,
  },
});

export default SettingsScreen;