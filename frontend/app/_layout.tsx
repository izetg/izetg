import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { useUserStore } from '../store/userStore';

export default function RootLayout() {
  const loadUser = useUserStore((state) => state.loadUser);

  useEffect(() => {
    loadUser();
  }, []);

  return (
    <Stack
      screenOptions={{
        headerStyle: {
          backgroundColor: '#1a1a1a',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="auth/register" options={{ title: 'Kayıt Ol' }} />
      <Stack.Screen name="auth/login" options={{ title: 'Giriş Yap' }} />
      <Stack.Screen name="home" options={{ headerShown: false }} />
      <Stack.Screen name="contacts" options={{ title: 'Güvenilir Kişiler' }} />
      <Stack.Screen name="backup" options={{ title: 'Veri Yedekleme' }} />
      <Stack.Screen name="settings" options={{ title: 'Ayarlar' }} />
      <Stack.Screen 
        name="emergency" 
        options={{ 
          title: 'ACİL DURUM', 
          presentation: 'modal',
          headerStyle: {
            backgroundColor: '#dc2626',
          },
        }} 
      />
    </Stack>
  );
}
