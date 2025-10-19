import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useUserStore } from '../store/userStore';
import { emergencyAPI, notificationAPI } from '../services/api';
import * as Location from 'expo-location';

export default function Emergency() {
  const { user } = useUserStore();
  const [countdown, setCountdown] = useState(10);
  const [isProcessing, setIsProcessing] = useState(false);
  const [emergencyId, setEmergencyId] = useState<string | null>(null);

  useEffect(() => {
    if (countdown > 0 && !isProcessing) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    } else if (countdown === 0 && !isProcessing) {
      triggerEmergency();
    }
  }, [countdown, isProcessing]);

  const triggerEmergency = async () => {
    if (!user) return;

    setIsProcessing(true);

    try {
      // Get location
      let location = null;
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({});
          location = {
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
          };
        }
      } catch (error) {
        console.log('Location error:', error);
      }

      // Trigger emergency
      const emergency = await emergencyAPI.trigger({
        user_id: user.id,
        trigger_type: 'manual',
        location,
      });

      setEmergencyId(emergency.id);

      // Send notifications
      await notificationAPI.send({
        user_id: user.id,
        message: `${user.name} acil durum sinyali gönderdi!`,
        emergency_type: 'manual',
      });

      Alert.alert(
        'Acil Durum Başlatıldı',
        'Güvenilir kişilerinize bildirim gönderildi. Verileriniz yedeklendi.',
        [
          {
            text: 'Tamam',
            onPress: () => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace('/home');
              }
            },
          },
        ]
      );
    } catch (error: any) {
      Alert.alert('Hata', 'Acil durum protokolü başlatılamadı');
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCancel = () => {
    Alert.alert(
      'İptal Et',
      'Acil durumu iptal etmek istediğinizden emin misiniz?',
      [
        { text: 'Hayır', style: 'cancel' },
        {
          text: 'Evet, İptal Et',
          onPress: () => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/home');
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {!isProcessing ? (
          <>
            <View style={styles.countdownContainer}>
              <Text style={styles.countdownNumber}>{countdown}</Text>
              <Text style={styles.countdownLabel}>saniye</Text>
            </View>

            <Ionicons
              name="alert-circle"
              size={100}
              color="#ffffff"
              style={styles.icon}
            />

            <Text style={styles.title}>EMERGENCY PROTOCOL</Text>
            <Text style={styles.description}>
              Emergency protocol is starting...
            </Text>

            <View style={styles.infoBox}>
              <Text style={styles.infoText}>• Trusted contacts will be notified</Text>
              <Text style={styles.infoText}>• Your location will be shared</Text>
              <Text style={styles.infoText}>• Your data will be backed up</Text>
            </View>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleCancel}
            >
              <Text style={styles.cancelButtonText}>CANCEL</Text>
            </TouchableOpacity>
          </>
        ) : (
          <View style={styles.processingContainer}>
            <ActivityIndicator size="large" color="#ffffff" />
            <Text style={styles.processingText}>İşleniyor...</Text>
            <Text style={styles.processingSubtext}>
              Bildirimler gönderiliyor ve veriler yedekleniyor
            </Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#dc2626',
  },
  content: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  countdownContainer: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
    borderWidth: 4,
    borderColor: '#ffffff',
  },
  countdownNumber: {
    fontSize: 64,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  countdownLabel: {
    fontSize: 16,
    color: '#ffffff',
  },
  icon: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 12,
  },
  description: {
    fontSize: 16,
    color: '#fecaca',
    textAlign: 'center',
    marginBottom: 32,
  },
  infoBox: {
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 12,
    padding: 20,
    marginBottom: 32,
    width: '100%',
  },
  infoText: {
    fontSize: 14,
    color: '#ffffff',
    marginBottom: 8,
  },
  cancelButton: {
    backgroundColor: '#ffffff',
    paddingVertical: 16,
    paddingHorizontal: 48,
    borderRadius: 12,
  },
  cancelButtonText: {
    color: '#dc2626',
    fontSize: 18,
    fontWeight: 'bold',
  },
  processingContainer: {
    alignItems: 'center',
  },
  processingText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    marginTop: 24,
  },
  processingSubtext: {
    fontSize: 14,
    color: '#fecaca',
    marginTop: 12,
    textAlign: 'center',
  },
});
