import React from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { colors, spacing } from '../theme/colors';
import { useLogs } from '../context/LogContext';
import { clearLogs } from '../services/storage';
import { LogEntry } from '../types';

interface LogScreenProps {
  onClose: () => void;
}

const LogScreen: React.FC<LogScreenProps> = ({ onClose }) => {
  const { logs, refreshLogs, loading } = useLogs();
  const theme = colors.dark;

  const getLogIcon = (type: LogEntry['type']): string => {
    const icons = {
      PANIC: 'warning', TRIGGER: 'notifications-active', IMPORT: 'file-upload',
      VAULT_WIPE: 'delete-sweep', KEY_DESTROY: 'vpn-key-off', DETECTION_START: 'play-circle-filled',
      DETECTION_STOP: 'stop-circle', SIMULATION: 'science'
    };
    return icons[type] || 'info';
  };

  const getLogColor = (type: LogEntry['type']): string => {
    if (['PANIC', 'VAULT_WIPE', 'KEY_DESTROY'].includes(type)) return theme.error;
    if (type === 'TRIGGER') return theme.warning;
    if (type === 'DETECTION_START') return theme.success;
    return theme.secondary;
  };

  const formatTimestamp = (ts: number): string => {
    return new Date(ts).toLocaleString('en-US', {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  };

  const handleClearLogs = (): void => {
    Alert.alert('Clear All Logs', 'Delete all log entries?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: async () => {
        await clearLogs();
        await refreshLogs();
        Alert.alert('Success', 'All logs cleared');
      }}
    ]);
  };

  const renderLogItem = ({ item }: { item: LogEntry }): JSX.Element => (
    <Card style={styles.logCard}>
      <View style={styles.logHeader}>
        <MaterialIcons name={getLogIcon(item.type) as any} size={24} color={getLogColor(item.type)} />
        <View style={styles.logContent}>
          <View style={styles.logTitleRow}>
            <Text style={[styles.logType, { color: theme.text }]}>{item.type}</Text>
            {item.itemCount && <Text style={[styles.logCount, { color: theme.textSecondary }]}>({item.itemCount})</Text>}
          </View>
          <Text style={[styles.logDetail, { color: theme.textSecondary }]}>{item.detail}</Text>
          <Text style={[styles.logTime, { color: theme.textSecondary }]}>{formatTimestamp(item.timestamp)}</Text>
        </View>
      </View>
    </Card>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose}><MaterialIcons name="close" size={28} color={theme.text} /></TouchableOpacity>
        <Text style={[styles.title, { color: theme.text }]}>Logs</Text>
        <TouchableOpacity onPress={refreshLogs}><MaterialIcons name="refresh" size={28} color={theme.text} /></TouchableOpacity>
      </View>

      {logs.length === 0 ? (
        <View style={styles.empty}>
          <MaterialIcons name="inbox" size={64} color={theme.textSecondary} />
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>No logs yet</Text>
        </View>
      ) : (
        <FlatList data={logs} renderItem={renderLogItem} keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list} refreshing={loading} onRefresh={refreshLogs} />
      )}

      <View style={styles.footer}>
        <Button title="Clear All Logs" onPress={handleClearLogs} variant="danger" fullWidth disabled={logs.length === 0} />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: '#3C3C3C' },
  title: { fontSize: 20, fontWeight: '600' },
  list: { padding: spacing.md },
  logCard: { marginBottom: spacing.sm },
  logHeader: { flexDirection: 'row' },
  logContent: { flex: 1, marginLeft: spacing.md },
  logTitleRow: { flexDirection: 'row', alignItems: 'center' },
  logType: { fontSize: 16, fontWeight: '600' },
  logCount: { fontSize: 14, marginLeft: spacing.sm },
  logDetail: { fontSize: 14, marginTop: spacing.xs },
  logTime: { fontSize: 12, marginTop: spacing.xs },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  emptyText: { fontSize: 16, marginTop: spacing.md },
  footer: { padding: spacing.md, borderTopWidth: 1, borderTopColor: '#3C3C3C' },
});

export default LogScreen;