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
import * as FileSystem from 'expo-file-system/legacy';
import * as Contacts from 'expo-contacts';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';

export default function Backup() {
  const { user } = useUserStore();
  const [loading, setLoading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<any[]>([]);

  const handlePickDocuments = async () => {
    // Show picker options
    Alert.alert(
      'Select Backup Type',
      'Choose what you want to backup:',
      [
        {
          text: 'Photos & Videos (Multiple)',
          onPress: () => handlePickImages(),
        },
        {
          text: 'Documents & Files',
          onPress: () => handlePickFiles(),
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ]
    );
  };

  const handlePickImages = async () => {
    if (Platform.OS === 'web') {
      Alert.alert(
        'Web Test Mode',
        'Multiple image selection not available in web. Testing with sample images.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Add Sample Images',
            onPress: () => {
              const mockImages = [
                { name: 'photo_1.jpg', mimeType: 'image/jpeg', uri: 'mock://img1', size: 2048 },
                { name: 'photo_2.jpg', mimeType: 'image/jpeg', uri: 'mock://img2', size: 1850 },
                { name: 'photo_3.png', mimeType: 'image/png', uri: 'mock://img3', size: 3200 },
                { name: 'video_1.mp4', mimeType: 'video/mp4', uri: 'mock://vid1', size: 5120 },
              ];
              setSelectedFiles([...selectedFiles, ...mockImages]);
              Alert.alert('Success', `${mockImages.length} sample images added!`);
            },
          },
        ]
      );
      return;
    }

    try {
      // Request permissions
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Media library access is required to select photos.');
        return;
      }

      // Launch image picker with multiple selection
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        allowsMultipleSelection: true,
        quality: 0.8,
        selectionLimit: 20, // Max 20 images at once
      });

      if (!result.canceled && result.assets) {
        const newFiles = result.assets.map((asset, index) => ({
          name: asset.fileName || `media_${Date.now()}_${index}.${asset.type === 'video' ? 'mp4' : 'jpg'}`,
          mimeType: asset.type === 'video' ? 'video/mp4' : 'image/jpeg',
          uri: asset.uri,
          size: asset.fileSize || 0,
        }));
        
        setSelectedFiles([...selectedFiles, ...newFiles]);
        Alert.alert('Success', `${newFiles.length} photo(s) selected!`);
      }
    } catch (error) {
      Alert.alert('Error', 'Could not select images');
      console.error(error);
    }
  };

  const handlePickFiles = async () => {
    if (Platform.OS === 'web') {
      Alert.alert(
        'Web Test Mode',
        'File selection is limited in web browser. Testing with sample files.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Add Sample Files',
            onPress: () => {
              const mockFiles = [
                { name: 'important_notes.txt', mimeType: 'text/plain', uri: 'mock://file1', size: 1024 },
                { name: 'documents.pdf', mimeType: 'application/pdf', uri: 'mock://file2', size: 2048 },
              ];
              setSelectedFiles([...selectedFiles, ...mockFiles]);
              Alert.alert('Success', `${mockFiles.length} sample files added!`);
            },
          },
        ]
      );
      return;
    }

    try {
      // Note: DocumentPicker on some Android versions doesn't support true multiple selection
      // We'll call it repeatedly to allow selecting multiple files
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets) {
        // Check file size (max 10MB per file to avoid MongoDB limit)
        const maxSize = 10 * 1024 * 1024; // 10MB
        const validFiles = result.assets.filter(asset => {
          if (asset.size && asset.size > maxSize) {
            Alert.alert('File Too Large', `${asset.name} is too large (max 10MB per file)`);
            return false;
          }
          return true;
        });

        if (validFiles.length > 0) {
          setSelectedFiles([...selectedFiles, ...validFiles]);
          Alert.alert(
            'Success',
            `${validFiles.length} file(s) added!\n\nTip: Click "Select Files" again to add more files.`
          );
        }
      }
    } catch (error) {
      Alert.alert('Error', 'Could not select file');
      console.error(error);
    }
  };

  const handleRemoveFile = (index: number) => {
    const newFiles = selectedFiles.filter((_, i) => i !== index);
    setSelectedFiles(newFiles);
  };

  const handleClearAllFiles = () => {
    Alert.alert(
      'Clear All',
      'Remove all selected files?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => setSelectedFiles([]),
        },
      ]
    );
  };

  const handleBackupFiles = async () => {
    if (!user || selectedFiles.length === 0) {
      Alert.alert('Error', 'Please select files first');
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
          'Test Successful! ✅',
          `${selectedFiles.length} sample files backed up.\n\nOn real mobile device, this will backup the actual content of your selected files.`
        );
        setSelectedFiles([]);
        setLoading(false);
        return;
      }

      // Mobile platform - real file backup with size check
      const maxSize = 10 * 1024 * 1024; // 10MB limit per file
      let successCount = 0;
      let errorCount = 0;
      const errors: string[] = [];

      for (const file of selectedFiles) {
        try {
          // Check file size
          if (file.size && file.size > maxSize) {
            errors.push(`${file.name}: File too large (max 10MB)`);
            errorCount++;
            continue;
          }

          // Read file as base64
          const base64 = await FileSystem.readAsStringAsync(file.uri, {
            encoding: 'base64',
          });

          // Double-check base64 size (roughly file size * 1.37)
          const estimatedSize = base64.length;
          if (estimatedSize > 12 * 1024 * 1024) {
            errors.push(`${file.name}: Encoded data too large`);
            errorCount++;
            continue;
          }

          // Upload to backend
          await backupAPI.create({
            user_id: user.id,
            file_name: file.name,
            file_type: file.mimeType || 'application/octet-stream',
            file_data: base64,
          });

          successCount++;
        } catch (error) {
          console.error(`Failed to backup ${file.name}:`, error);
          errors.push(`${file.name}: ${error instanceof Error ? error.message : 'Unknown error'}`);
          errorCount++;
        }
      }

      // Show results
      if (successCount > 0 && errorCount === 0) {
        Alert.alert('Success', `${successCount} file(s) successfully backed up!`);
        setSelectedFiles([]);
      } else if (successCount > 0 && errorCount > 0) {
        Alert.alert(
          'Partial Success',
          `${successCount} file(s) backed up successfully.\n${errorCount} file(s) failed:\n\n${errors.slice(0, 3).join('\n')}${errors.length > 3 ? '\n...' : ''}`
        );
        // Remove only successful files
        setSelectedFiles(selectedFiles.slice(successCount));
      } else {
        Alert.alert(
          'Backup Failed',
          `Could not backup files:\n\n${errors.slice(0, 3).join('\n')}${errors.length > 3 ? '\n...' : ''}\n\nTip: Try smaller files (max 10MB each)`
        );
      }
    } catch (error) {
      Alert.alert('Error', 'Could not backup files');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickBackup = async () => {
    if (!user) return;

    Alert.alert(
      'Quick Backup',
      'Your app data will be backed up. Do you want to continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Backup',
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

              Alert.alert('Success', 'Quick backup completed!');
            } catch (error) {
              Alert.alert('Error', 'Backup failed');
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

      // Use mock data on web platform
      if (Platform.OS === 'web') {
        Alert.alert(
          'Web Test Mode',
          'Real contact access is not available in web browser. Testing with sample data. Full functionality on real device.',
          [
            { text: 'Cancel', style: 'cancel', onPress: () => setLoading(false) },
            {
              text: 'Test',
              onPress: async () => {
                try {
                  // Mock contacts data for web testing
                  const mockContacts = [
                    {
                      name: 'John Smith',
                      phone_numbers: ['+1 555 111 2233'],
                      emails: ['john@example.com'],
                    },
                    {
                      name: 'Sarah Johnson',
                      phone_numbers: ['+1 555 444 5566', '+1 212 123 4567'],
                      emails: ['sarah@example.com'],
                    },
                    {
                      name: 'Michael Brown',
                      phone_numbers: ['+1 555 777 8899'],
                      emails: [],
                    },
                    {
                      name: 'Emily Davis',
                      phone_numbers: ['+1 555 999 0011'],
                      emails: ['emily@example.com', 'emily.work@company.com'],
                    },
                    {
                      name: 'David Wilson',
                      phone_numbers: ['+1 555 222 3344'],
                      emails: ['david@example.com'],
                    },
                  ];

                  // Create backup with mock data
                  const contactsData = JSON.stringify({
                    total_contacts: mockContacts.length,
                    contacts: mockContacts,
                    backup_date: new Date().toISOString(),
                    platform: 'web_test',
                    note: 'This is sample data. Real device will backup actual contacts.',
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
                    'Test Successful! ✅',
                    `${mockContacts.length} sample contacts backed up.\n\nOn real mobile device, this will backup all your phone contacts.`
                  );
                } catch (error) {
                  Alert.alert('Error', 'Test backup failed');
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
          'Permission Required',
          'Contact access permission is required.'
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
        Alert.alert('Info', 'No contacts found in your phone.');
        setLoading(false);
        return;
      }

      // Format contacts for backup
      const formattedContacts = data.map((contact) => ({
        name: contact.name || 'Unnamed',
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
        'Success',
        `${formattedContacts.length} contacts successfully backed up!`
      );
    } catch (error) {
      console.error('Contact backup error:', error);
      Alert.alert('Error', 'Could not backup contacts');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteContacts = async () => {
    // Mock test on web platform
    if (Platform.OS === 'web') {
      Alert.alert(
        'Web Test Mode',
        '⚠️ Real contact deletion is not possible in web browser.\n\nOn real mobile device, this will delete ALL contacts from your phone.\n\nDo you want to test?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Test',
            style: 'destructive',
            onPress: () => {
              Alert.alert(
                'Test Successful! ✅',
                'Web test mode: Contact deletion simulated.\n\nOn real mobile device, this will delete all contacts from your phone.\n\n⚠️ Be careful when using on real device!'
              );
            },
          },
        ]
      );
      return;
    }

    // Mobile platform - real contact deletion
    Alert.alert(
      'Delete Contacts',
      '⚠️ WARNING: This will delete ALL contacts from your phone. This action cannot be undone!\n\nAre you sure you want to continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);

              // Request contacts permission
              const { status } = await Contacts.requestPermissionsAsync();
              
              if (status !== 'granted') {
                Alert.alert(
                  'Permission Required',
                  'Contact access permission is required.'
                );
                return;
              }

              // Get all contacts
              const { data } = await Contacts.getContactsAsync({
                fields: [Contacts.Fields.ID],
              });

              if (data.length === 0) {
                Alert.alert('Info', 'No contacts to delete.');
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
                'Completed',
                `${deletedCount} contacts deleted from phone.`
              );
            } catch (error) {
              console.error('Contact deletion error:', error);
              Alert.alert('Error', 'Could not delete contacts');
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
          Backup your important files to secure cloud storage. This data will be protected in emergencies.
        </Text>

        {/* Quick Backup */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="flash" size={24} color="#ef4444" />
            <Text style={styles.sectionTitle}>Quick Backup</Text>
          </View>
          <Text style={styles.sectionDescription}>
            Instantly backup your app data and trusted contacts.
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
                <Text style={styles.primaryButtonText}>Quick Backup</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Contacts Backup */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="people" size={24} color="#ef4444" />
            <Text style={styles.sectionTitle}>Contacts Backup</Text>
          </View>
          <Text style={styles.sectionDescription}>
            Backup all contacts from your phone to secure cloud storage.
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
                  <Text style={styles.primaryButtonText}>Backup Contacts</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dangerButton}
              onPress={handleDeleteContacts}
              disabled={loading}
            >
              <Ionicons name="trash" size={20} color="#ffffff" />
              <Text style={styles.dangerButtonText}>Delete Contacts</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.warningBox}>
            <Ionicons name="warning" size={20} color="#f59e0b" />
            <Text style={styles.warningText}>
              Contact deletion is irreversible. Backup is recommended first.
            </Text>
          </View>
        </View>

        {/* File Backup */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="document" size={24} color="#ef4444" />
            <Text style={styles.sectionTitle}>File Backup</Text>
          </View>
          <Text style={styles.sectionDescription}>
            Select and backup important files from your phone.
          </Text>

          {selectedFiles.length > 0 && (
            <View style={styles.selectedFiles}>
              <View style={styles.selectedFilesHeader}>
                <Text style={styles.selectedFilesTitle}>
                  Selected Files ({selectedFiles.length}):
                </Text>
                <TouchableOpacity onPress={handleClearAllFiles}>
                  <Text style={styles.clearAllText}>Clear All</Text>
                </TouchableOpacity>
              </View>
              <ScrollView style={styles.fileList} nestedScrollEnabled>
                {selectedFiles.map((file, index) => (
                  <View key={index} style={styles.fileItem}>
                    <View style={styles.fileInfo}>
                      <Ionicons 
                        name={
                          file.mimeType?.includes('image') ? 'image' :
                          file.mimeType?.includes('video') ? 'videocam' :
                          file.mimeType?.includes('pdf') ? 'document-text' :
                          'document'
                        } 
                        size={20} 
                        color="#ef4444" 
                      />
                      <Text style={styles.fileName} numberOfLines={1}>
                        {file.name}
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => handleRemoveFile(index)}>
                      <Ionicons name="close-circle" size={24} color="#6b7280" />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            </View>
          )}

          <View style={styles.buttonGroup}>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={handlePickDocuments}
            >
              <Ionicons name="folder-open" size={20} color="#ffffff" />
              <Text style={styles.secondaryButtonText}>Select Files</Text>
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
                    <Text style={styles.primaryButtonText}>Backup</Text>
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
            <Text style={styles.infoTitle}>Automatic Backup</Text>
            <Text style={styles.infoText}>
              When emergency is triggered, all your selected files will be automatically backed up and stored securely.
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
    maxHeight: 200,
  },
  selectedFilesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  selectedFilesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#d1d5db',
  },
  clearAllText: {
    fontSize: 14,
    color: '#ef4444',
    fontWeight: '600',
  },
  fileList: {
    maxHeight: 150,
  },
  fileItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1f2937',
  },
  fileInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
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
