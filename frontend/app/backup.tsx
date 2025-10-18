import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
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
    // Web platformunda mock test
    if (Platform.OS === 'web') {
      Alert.alert(
        'Web Test Modu',
        'Web tarayıcısında dosya seçimi sınırlıdır. Örnek dosyalarla test yapılacak.',
        [
          { text: 'Vazgeç', style: 'cancel' },
          {
            text: 'Örnek Dosya Ekle',
            onPress: () => {
              // Mock file data for web
              const mockFiles = [
                {
                  name: 'önemli_notlar.txt',
                  mimeType: 'text/plain',
                  uri: 'mock://file1',
                  size: 1024,
                },
                {
                  name: 'belgeler.pdf',
                  mimeType: 'application/pdf',
                  uri: 'mock://file2',
                  size: 2048,
                },
              ];
              setSelectedFiles(mockFiles);
              Alert.alert(
                'Örnek Dosyalar Eklendi',
                `${mockFiles.length} örnek dosya seçildi. "Yedekle" butonuna basarak test edebilirsiniz.`
              );
            },
          },
        ]
      );
      return;
    }

    // Mobile platform - real file picker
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
      // Web platform - mock file backup
      if (Platform.OS === 'web') {
        for (const file of selectedFiles) {
          // Create mock base64 data
          const mockContent = `Mock file content for: ${file.name}`;
          const base64 = btoa(unescape(encodeURIComponent(mockContent)));

          await backupAPI.create({
            user_id: user.id,
            file_name: file.name,
            file_type: file.mimeType || 'application/octet-stream',
            file_data: base64,
          });
        }

        Alert.alert(
          'Test Başarılı! ✅',
          `${selectedFiles.length} örnek dosya yedeklendi.\n\nGerçek mobil cihazda bu işlem seçtiğiniz dosyaların gerçek içeriğini yedekleyecektir.`
        );
        setSelectedFiles([]);
        setLoading(false);
        return;
      }

      // Mobile platform - real file backup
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

              // Unicode-safe base64 encoding
              const base64Data = btoa(unescape(encodeURIComponent(userData)));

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

  const handleBackupContacts = async () => {
    if (!user) return;

    try {
      setLoading(true);

      // Web platformunda mock data kullan
      if (Platform.OS === 'web') {
        Alert.alert(
          'Web Test Modu',
          'Web tarayıcısında gerçek rehber erişimi yok. Örnek verilerle test yapılacak. Gerçek cihazda tam işlevsellik sağlanır.',
          [
            { text: 'Vazgeç', style: 'cancel', onPress: () => setLoading(false) },
            {
              text: 'Test Yap',
              onPress: async () => {
                try {
                  // Mock contacts data for web testing
                  const mockContacts = [
                    {
                      name: 'Ahmet Yılmaz',
                      phone_numbers: ['+90 555 111 2233'],
                      emails: ['ahmet@example.com'],
                    },
                    {
                      name: 'Ayşe Demir',
                      phone_numbers: ['+90 555 444 5566', '+90 212 123 4567'],
                      emails: ['ayse@example.com'],
                    },
                    {
                      name: 'Mehmet Kaya',
                      phone_numbers: ['+90 555 777 8899'],
                      emails: [],
                    },
                    {
                      name: 'Fatma Şahin',
                      phone_numbers: ['+90 555 999 0011'],
                      emails: ['fatma@example.com', 'fatma.work@company.com'],
                    },
                    {
                      name: 'Can Öztürk',
                      phone_numbers: ['+90 555 222 3344'],
                      emails: ['can@example.com'],
                    },
                  ];

                  // Create backup with mock data
                  const contactsData = JSON.stringify({
                    total_contacts: mockContacts.length,
                    contacts: mockContacts,
                    backup_date: new Date().toISOString(),
                    platform: 'web_test',
                    note: 'Bu örnek veridir. Gerçek cihazda gerçek rehber verileri kullanılır.',
                  });

                  // Unicode-safe base64 encoding
                  const base64Data = btoa(unescape(encodeURIComponent(contactsData)));

                  await backupAPI.create({
                    user_id: user.id,
                    file_name: `contacts_backup_web_test_${Date.now()}.json`,
                    file_type: 'application/json',
                    file_data: base64Data,
                  });

                  Alert.alert(
                    'Test Başarılı! ✅',
                    `${mockContacts.length} örnek kişi yedeklendi.\n\nGerçek mobil cihazda bu işlem telefonunuzdaki tüm kişileri yedekleyecektir.`
                  );
                } catch (error) {
                  Alert.alert('Hata', 'Test yedeklemesi başarısız oldu');
                } finally {
                  setLoading(false);
                }
              },
            },
          ]
        );
        return;
      }

      // Mobile platform - use real contacts
      const { status } = await Contacts.requestPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert(
          'İzin Gerekli',
          'Rehber erişimi için izin vermeniz gerekiyor.'
        );
        setLoading(false);
        return;
      }

      // Get all contacts
      const { data } = await Contacts.getContactsAsync({
        fields: [
          Contacts.Fields.Name,
          Contacts.Fields.PhoneNumbers,
          Contacts.Fields.Emails,
        ],
      });

      if (data.length === 0) {
        Alert.alert('Bilgi', 'Rehberinizde hiç kişi bulunamadı.');
        setLoading(false);
        return;
      }

      // Format contacts for backup
      const formattedContacts = data.map((contact) => ({
        name: contact.name || 'İsimsiz',
        phone_numbers: contact.phoneNumbers?.map((p) => p.number) || [],
        emails: contact.emails?.map((e) => e.email) || [],
      }));

      // Create backup
      const contactsData = JSON.stringify({
        total_contacts: formattedContacts.length,
        contacts: formattedContacts,
        backup_date: new Date().toISOString(),
        platform: Platform.OS,
      });

      // Unicode-safe base64 encoding
      const base64Data = btoa(unescape(encodeURIComponent(contactsData)));

      await backupAPI.create({
        user_id: user.id,
        file_name: `contacts_backup_${Date.now()}.json`,
        file_type: 'application/json',
        file_data: base64Data,
      });

      Alert.alert(
        'Başarılı',
        `${formattedContacts.length} kişi başarıyla yedeklendi!`
      );
    } catch (error) {
      console.error('Contact backup error:', error);
      Alert.alert('Hata', 'Rehber yedeklenemedi');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteContacts = async () => {
    // Web platformunda mock test yap
    if (Platform.OS === 'web') {
      Alert.alert(
        'Web Test Modu',
        '⚠️ Web tarayıcısında gerçek rehber silme işlemi yapılamaz.\n\nGerçek mobil cihazda bu işlem telefonunuzdaki TÜM kişileri silecektir.\n\nTest yapmak ister misiniz?',
        [
          { text: 'Vazgeç', style: 'cancel' },
          {
            text: 'Test Yap',
            style: 'destructive',
            onPress: () => {
              Alert.alert(
                'Test Başarılı! ✅',
                'Web test modu: Rehber silme işlemi simüle edildi.\n\nGerçek mobil cihazda bu işlem telefonunuzdaki tüm kişileri silecektir.\n\n⚠️ Gerçek cihazda kullanırken dikkatli olun!'
              );
            },
          },
        ]
      );
      return;
    }

    // Mobile platform - real contact deletion
    Alert.alert(
      'Rehberi Sil',
      '⚠️ DİKKAT: Bu işlem telefonunuzdaki TÜM rehber kişilerini silecektir. Bu işlem geri alınamaz!\n\nDevam etmek istediğinizden emin misiniz?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Evet, Sil',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);

              // Request contacts permission
              const { status } = await Contacts.requestPermissionsAsync();
              
              if (status !== 'granted') {
                Alert.alert(
                  'İzin Gerekli',
                  'Rehber erişimi için izin vermeniz gerekiyor.'
                );
                return;
              }

              // Get all contacts
              const { data } = await Contacts.getContactsAsync({
                fields: [Contacts.Fields.ID],
              });

              if (data.length === 0) {
                Alert.alert('Bilgi', 'Silinecek kişi bulunamadı.');
                return;
              }

              // Delete all contacts one by one
              let deletedCount = 0;
              for (const contact of data) {
                try {
                  await Contacts.removeContactAsync(contact.id);
                  deletedCount++;
                } catch (error) {
                  console.error('Failed to delete contact:', contact.id);
                }
              }

              Alert.alert(
                'Tamamlandı',
                `${deletedCount} kişi rehberden silindi.`
              );
            } catch (error) {
              console.error('Contact deletion error:', error);
              Alert.alert('Hata', 'Rehber silinemedi');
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

        {/* Contacts Backup */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="people" size={24} color="#ef4444" />
            <Text style={styles.sectionTitle}>Rehber Yedekleme</Text>
          </View>
          <Text style={styles.sectionDescription}>
            Telefonunuzdaki tüm kişileri güvenli bulut depolamaya yedekleyin.
          </Text>

          <View style={styles.buttonGroup}>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleBackupContacts}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <>
                  <Ionicons name="cloud-upload" size={20} color="#ffffff" />
                  <Text style={styles.primaryButtonText}>Rehberi Yedekle</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dangerButton}
              onPress={handleDeleteContacts}
              disabled={loading}
            >
              <Ionicons name="trash" size={20} color="#ffffff" />
              <Text style={styles.dangerButtonText}>Rehberi Sil</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.warningBox}>
            <Ionicons name="warning" size={20} color="#f59e0b" />
            <Text style={styles.warningText}>
              Rehber silme işlemi geri alınamaz. Önce yedekleme yapmanız önerilir.
            </Text>
          </View>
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
  dangerButton: {
    backgroundColor: '#dc2626',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    flex: 1,
  },
  dangerButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  warningBox: {
    flexDirection: 'row',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.2)',
    gap: 8,
  },
  warningText: {
    fontSize: 12,
    color: '#f59e0b',
    flex: 1,
    lineHeight: 18,
  },
});
