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
      <Stack.Screen name="auth/register" options={{ title: 'Sign Up' }} />
      <Stack.Screen name="auth/login" options={{ title: 'Login' }} />
      <Stack.Screen name="home" options={{ headerShown: false }} />
      <Stack.Screen 
        name="contacts" 
        options={{ 
          title: 'Trusted Contacts',
          headerBackTitle: 'Back',
        }} 
      />
      <Stack.Screen 
        name="backup" 
        options={{ 
          title: 'Data Backup',
          headerBackTitle: 'Back',
        }} 
      />
      <Stack.Screen 
        name="settings" 
        options={{ 
          title: 'Settings',
          headerBackTitle: 'Back',
        }} 
      />
      <Stack.Screen 
        name="emergency" 
        options={{ 
          title: 'EMERGENCY', 
          presentation: 'modal',
          headerStyle: {
            backgroundColor: '#dc2626',
          },
        }} 
      />
    </Stack>
  );
}