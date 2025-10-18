import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Animated,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useUserStore } from '../store/userStore';
import { authAPI } from '../services/api';

export default function Home() {
  const { user, isLoggedIn, updateMonitoring, logout } = useUserStore();
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [pulseAnim] = useState(new Animated.Value(1));

  useEffect(() => {
    if (!isLoggedIn || !user) {
      router.replace('/');
      return;
    }
    setIsMonitoring(user.is_monitoring || false);
  }, [isLoggedIn, user]);

  useEffect(() => {
    // Pulse animation for panic button
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.05,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const handleToggleMonitoring = async () => {
    if (!user) return;

    try {
      const newStatus = !isMonitoring;
      await authAPI.toggleMonitoring(user.id, newStatus);
      setIsMonitoring(newStatus);
      updateMonitoring(newStatus);
      Alert.alert(
        'Başarılı',
        newStatus ? 'İzleme aktif edildi' : 'İzleme durduruldu'
      );
    } catch (error) {
      Alert.alert('Hata', 'İzleme durumu değiştirilemedi');
    }
  };

  const handlePanicButton = () => {
    Alert.alert(
      'ACİL DURUM',
      'Acil durum protokolünü başlatmak istediğinizden emin misiniz?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Evet, Başlat',
          style: 'destructive',
          onPress: () => router.push('/emergency'),
        },
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert(''Çıkış', 'Hesabınızdan çıkış yapmak istiyor musunuz?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Çıkış Yap',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/');
        },
      },
    ]);
  };

  if (!user) return null;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Merhaba,</Text>
            <Text style={styles.userName}>{user.name}</Text>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
            <Ionicons name="log-out-outline" size={24} color="#ef4444" />
          </TouchableOpacity>
        </View>

        {/* Status Card */}
        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <Ionicons
              name={isMonitoring ? 'shield-checkmark' : 'shield-outline'}
              size={32}
              color={isMonitoring ? '#10b981' : '#6b7280'}
            />
            <Text style={styles.statusTitle}>
              {isMonitoring ? 'Korunuyorsunuz' : 'İzleme Kapalı'}
            </Text>
          </View>
          <Text style={styles.statusDescription}>
            {isMonitoring
              ? 'Sistem aktif olarak sizi izliyor ve acil durumlarda otomatik müdahale edecek.'
              : 'İzlemeyi aktif ederek kendinizi koruma altına alın.'}
          </Text>
          <TouchableOpacity
            style={[
              styles.toggleButton,
              isMonitoring && styles.toggleButtonActive,
            ]}
            onPress={handleToggleMonitoring}
          >
            <Text
              style={[
                styles.toggleButtonText,
                isMonitoring && styles.toggleButtonTextActive,
              ]}
            >
              {isMonitoring ? 'İzlemeyi Durdur' : 'İzlemeyi Başlat'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Panic Button */}
        <View style={styles.panicSection}>
          <Text style={styles.sectionTitle}>Acil Durum</Text>
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <TouchableOpacity
              style={styles.panicButton}
              onPress={handlePanicButton}
              activeOpacity={0.8}
            >
              <Ionicons name="alert-circle" size={64} color="#ffffff" />
              <Text style={styles.panicButtonText}>PANİK BUTONU</Text>
              <Text style={styles.panicButtonSubtext}>
                Acil durumda buraya basın
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <Text style={styles.sectionTitle}>Hızlı Erişim</Text>
          <View style={styles.actionGrid}>
            <ActionCard
              icon="people"
              title="Güvenilir Kişiler"
              subtitle={`${user.trusted_contacts?.length || 0} kişi`}
              onPress={() => router.push('/contacts')}
            />
            <ActionCard
              icon="cloud-upload"
              title="Veri Yedekleme"
              subtitle="Dosyalarınızı yedekleyin"
              onPress={() => router.push('/backup')}
            />
            <ActionCard
              icon="settings"
              title="Ayarlar"
              subtitle="Uygulamayı yapılandırın"
              onPress={() => router.push('/settings')}
            />
            <ActionCard
              icon="document-text"
              title="Geçmiş"
              subtitle="Acil durum logları"
              onPress={() => Alert.alert('Yakında', 'Bu özellik yakında eklenecek')}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const ActionCard = ({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: any;
  title: string;
  subtitle: string;
  onPress: () => void;
}) => (
  <TouchableOpacity style={styles.actionCard} onPress={onPress}>
    <Ionicons name={icon} size={32} color="#ef4444" />
    <Text style={styles.actionTitle}>{title}</Text>
    <Text style={styles.actionSubtitle}>{subtitle}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  scrollContent: {
    padding: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 32,
  },
  greeting: {
    fontSize: 16,
    color: '#9ca3af',
  },
  userName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    marginTop: 4,
  },
  logoutButton: {
    padding: 8,
  },
  statusCard: {
    backgroundColor: '#1f2937',
    borderRadius: 16,
    padding: 24,
    marginBottom: 32,
    borderWidth: 1,
    borderColor: '#374151',
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
    marginLeft: 12,
  },
  statusDescription: {
    fontSize: 14,
    color: '#9ca3af',
    lineHeight: 20,
    marginBottom: 20,
  },
  toggleButton: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#10b981',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  toggleButtonActive: {
    backgroundColor: '#10b981',
  },
  toggleButtonText: {
    color: '#10b981',
    fontSize: 16,
    fontWeight: '600',
  },
  toggleButtonTextActive: {
    color: '#ffffff',
  },
  panicSection: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 16,
  },
  panicButton: {
    backgroundColor: '#dc2626',
    borderRadius: 24,
    padding: 48,
    alignItems: 'center',
    shadowColor: '#dc2626',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 12,
  },
  panicButtonText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    marginTop: 16,
  },
  panicButtonSubtext: {
    fontSize: 14,
    color: '#fecaca',
    marginTop: 8,
  },
  quickActions: {
    marginBottom: 32,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  actionCard: {
    backgroundColor: '#1f2937',
    borderRadius: 16,
    padding: 20,
    width: '47%',
    borderWidth: 1,
    borderColor: '#374151',
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    marginTop: 12,
  },
  actionSubtitle: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 4,
  },
});
