import { useState, useEffect } from 'react';
import { AppSettings } from '../types';
import { getSettings, updateSettings } from '../services/storage';

export const useVanishSettings = () => {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async (): Promise<void> => {
    try {
      const loaded = await getSettings();
      setSettings(loaded);
    } catch (error) {
      console.error('Error loading settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveUpdatedSettings = async (partial: Partial<AppSettings>): Promise<void> => {
    if (!settings) return;
    
    const updated = await updateSettings(partial);
    setSettings(updated);
  };

  return {
    settings,
    loading,
    updateSettings: saveUpdatedSettings,
    refresh: loadSettings,
  };
};