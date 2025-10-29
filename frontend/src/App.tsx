import React from 'react';
import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SettingsProvider } from './context/SettingsContext';
import { LogProvider } from './context/LogContext';
import HomeScreen from './screens/HomeScreen.tsx';

export default function App() {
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