import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { SettingsProvider } from '../src/context/SettingsContext';
import { LogProvider } from '../src/context/LogContext';
import HomeScreen from '../src/screens/HomeScreen';

export default function Index() {
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <LogProvider>
          <HomeScreen />
          <StatusBar style="auto" />
        </LogProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}
