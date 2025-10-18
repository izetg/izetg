import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useUserStore } from '../store/userStore';
import { backupAPI } from '../services/api';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Contacts from 'expo-contacts';

export default function Backup() {
  const { user } = useUserStore();
  const [loading, setLoading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<any[]>([]);

  const handlePickDocuments = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        multiple: true,
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets) {
        setSelectedFiles(result.assets);
        Alert.alert(
          'Dosyalar Seçildi',
          `${result.assets.length} dosya seçildi. Yedeklemeye hazır.`
        );
      }
    } catch (error) {
      Alert.alert('Hata', 'Dosya seçilemedi');
      console.error(error);
    }
  };

  const handleBackupFiles = async () => {
    if (!user || selectedFiles.length === 0) {
      Alert.alert('Hata', 'Lütfen önce dosya seçin');
      return;
    }

    setLoading(true);

    try {
      for (const file of selectedFiles) {
        // Read file as base64
        const base64 = await FileSystem.readAsStringAsync(file.uri, {
          encoding: FileSystem.EncodingType.Base64,
        });

        // Upload to backend
        await backupAPI.create({
          user_id: user.id,
          file_name: file.name,
          file_type: file.mimeType || 'application/octet-stream',
          file_data: base64,
        });
      }

      Alert.alert(
        'Başarılı',
        `${selectedFiles.length} dosya başarıyla yedeklendi!`
      );
      setSelectedFiles([]);
    } catch (error) {
      Alert.alert('Hata', 'Dosyalar yedeklenemedi');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickBackup = async () => {
    if (!user) return;

    Alert.alert(
      'Hızlı Yedekleme',
      'Uygulama verileriniz yedeklenecek. Devam etmek istiyor musunuz?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Yedekle',
          onPress: async () => {
            setLoading(true);
            try {
              // Backup user data as JSON
              const userData = JSON.stringify({
                user_info: {
                  name: user.name,
                  email: user.email,
                  phone: user.phone,
                },
                trusted_contacts: user.trusted_contacts,
                backup_date: new Date().toISOString(),
              });

              const base64Data = btoa(userData);

              await backupAPI.create({
                user_id: user.id,
                file_name: `quick_backup_${Date.now()}.json`,
                file_type: 'application/json',
                file_data: base64Data,
              });

              Alert.alert('Başarılı', 'Hızlı yedekleme tamamlandı!');
            } catch (error) {
              Alert.alert('Hata', 'Yedekleme başarısız oldu');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.description}>
          Önemli dosyalarınızı güvenli bulut depolamaya yedekleyin. Acil durumlarda bu veriler korunacaktır.
        </Text>

        {/* Quick Backup */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="flash" size={24} color="#ef4444" />
            <Text style={styles.sectionTitle}>Hızlı Yedekleme</Text>
          </View>
          <Text style={styles.sectionDescription}>
            Uygulama verilerinizi ve güvenilir kişilerinizi anlık yedekleyin.
          </Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleQuickBackup}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Ionicons name="cloud-upload" size={20} color="#ffffff" />
                <Text style={styles.primaryButtonText}>Hızlı Yedekle</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* File Backup */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="document" size={24} color="#ef4444" />
            <Text style={styles.sectionTitle}>Dosya Yedekleme</Text>
          </View>
          <Text style={styles.sectionDescription}>
            Telefonunuzdaki önemli dosyaları seçin ve yedekleyin.
          </Text>

          {selectedFiles.length > 0 && (
            <View style={styles.selectedFiles}>
              <Text style={styles.selectedFilesTitle}>
                Seçili Dosyalar ({selectedFiles.length}):
              </Text>
              {selectedFiles.map((file, index) => (
                <View key={index} style={styles.fileItem}>
                  <Ionicons name="document-text" size={20} color="#9ca3af" />
                  <Text style={styles.fileName} numberOfLines={1}>
                    {file.name}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.buttonGroup}>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={handlePickDocuments}
            >
              <Ionicons name="folder-open" size={20} color="#ffffff" />
              <Text style={styles.secondaryButtonText}>Dosya Seç</Text>
            </TouchableOpacity>

            {selectedFiles.length > 0 && (
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={handleBackupFiles}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <>
                    <Ionicons name="cloud-upload" size={20} color="#ffffff" />
                    <Text style={styles.primaryButtonText}>Yedekle</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Info Box */}
        <View style={styles.infoBox}>
          <Ionicons name="information-circle" size={24} color="#3b82f6" />
          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>Otomatik Yedekleme</Text>
            <Text style={styles.infoText}>
              Acil durum tetiklendiğinde, seçtiğiniz tüm dosyalar otomatik olarak yedeklenecek ve güvenli bir şekilde saklanacaktır.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  scrollContent: {
    padding: 24,
  },
  description: {
    fontSize: 14,
    color: '#9ca3af',
    marginBottom: 32,
    lineHeight: 20,
  },
  section: {
    backgroundColor: '#1f2937',
    borderRadius: 16,
    padding: 24,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#374151',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
    marginLeft: 12,
  },
  sectionDescription: {
    fontSize: 14,
    color: '#9ca3af',
    marginBottom: 20,
    lineHeight: 20,
  },
  primaryButton: {
    backgroundColor: '#ef4444',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#374151',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    flex: 1,
  },
  secondaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonGroup: {
    flexDirection: 'row',
    gap: 12,
  },
  selectedFiles: {
    backgroundColor: '#111827',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  selectedFilesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#d1d5db',
    marginBottom: 12,
  },
  fileItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 8,
  },
  fileName: {
    fontSize: 14,
    color: '#9ca3af',
    flex: 1,
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.2)',
  },
  infoContent: {
    marginLeft: 12,
    flex: 1,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3b82f6',
    marginBottom: 4,
  },
  infoText: {
    fontSize: 12,
    color: '#9ca3af',
    lineHeight: 18,
  },
});
