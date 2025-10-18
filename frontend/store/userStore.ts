import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface TrustedContact {
  id: string;
  name: string;
  phone: string;
  email?: string;
}

interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  pin: string;
  trusted_contacts: TrustedContact[];
  is_monitoring: boolean;
  created_at: string;
}

interface UserState {
  user: User | null;
  isLoggedIn: boolean;
  setUser: (user: User | null) => void;
  logout: () => void;
  loadUser: () => Promise<void>;
  updateMonitoring: (status: boolean) => void;
  addContact: (contact: TrustedContact) => void;
  removeContact: (contactId: string) => void;
}

export const useUserStore = create<UserState>((set, get) => ({
  user: null,
  isLoggedIn: false,

  setUser: async (user) => {
    if (user) {
      await AsyncStorage.setItem('user', JSON.stringify(user));
      set({ user, isLoggedIn: true });
    } else {
      await AsyncStorage.removeItem('user');
      set({ user: null, isLoggedIn: false });
    }
  },

  logout: async () => {
    await AsyncStorage.removeItem('user');
    set({ user: null, isLoggedIn: false });
  },

  loadUser: async () => {
    try {
      const userData = await AsyncStorage.getItem('user');
      if (userData) {
        const user = JSON.parse(userData);
        set({ user, isLoggedIn: true });
      }
    } catch (error) {
      console.error('Error loading user:', error);
    }
  },

  updateMonitoring: (status: boolean) => {
    const { user } = get();
    if (user) {
      const updatedUser = { ...user, is_monitoring: status };
      set({ user: updatedUser });
      AsyncStorage.setItem('user', JSON.stringify(updatedUser));
    }
  },

  addContact: (contact: TrustedContact) => {
    const { user } = get();
    if (user) {
      const updatedUser = {
        ...user,
        trusted_contacts: [...user.trusted_contacts, contact],
      };
      set({ user: updatedUser });
      AsyncStorage.setItem('user', JSON.stringify(updatedUser));
    }
  },

  removeContact: (contactId: string) => {
    const { user } = get();
    if (user) {
      const updatedUser = {
        ...user,
        trusted_contacts: user.trusted_contacts.filter((c) => c.id !== contactId),
      };
      set({ user: updatedUser });
      AsyncStorage.setItem('user', JSON.stringify(updatedUser));
    }
  },
}));
