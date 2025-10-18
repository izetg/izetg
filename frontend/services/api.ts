import axios from 'axios';

const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL + '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

// User & Auth APIs
export const authAPI = {
  register: async (userData: {
    name: string;
    email: string;
    phone: string;
    pin: string;
  }) => {
    const response = await api.post('/auth/register', userData);
    return response.data;
  },

  login: async (email: string, pin: string) => {
    const response = await api.post('/auth/login', { email, pin });
    return response.data;
  },

  getUser: async (userId: string) => {
    const response = await api.get(`/users/${userId}`);
    return response.data;
  },

  toggleMonitoring: async (userId: string, isMonitoring: boolean) => {
    const response = await api.put(`/users/${userId}/monitoring`, null, {
      params: { is_monitoring: isMonitoring },
    });
    return response.data;
  },
};

// Trusted Contacts APIs
export const contactsAPI = {
  add: async (userId: string, contact: {
    id: string;
    name: string;
    phone: string;
    email?: string;
  }) => {
    const response = await api.post(`/users/${userId}/contacts`, contact);
    return response.data;
  },

  getAll: async (userId: string) => {
    const response = await api.get(`/users/${userId}/contacts`);
    return response.data;
  },

  delete: async (userId: string, contactId: string) => {
    const response = await api.delete(`/users/${userId}/contacts/${contactId}`);
    return response.data;
  },
};

// Backup APIs
export const backupAPI = {
  create: async (backupData: {
    user_id: string;
    file_name: string;
    file_type: string;
    file_data: string;
  }) => {
    const response = await api.post('/backup', backupData);
    return response.data;
  },

  getAll: async (userId: string) => {
    const response = await api.get(`/backup/${userId}`);
    return response.data;
  },

  deleteAll: async (userId: string) => {
    const response = await api.delete(`/backup/${userId}`);
    return response.data;
  },
};

// Emergency APIs
export const emergencyAPI = {
  trigger: async (emergencyData: {
    user_id: string;
    trigger_type: string;
    sensor_data?: any;
    location?: any;
  }) => {
    const response = await api.post('/emergency/trigger', emergencyData);
    return response.data;
  },

  cancel: async (emergencyId: string) => {
    const response = await api.post(`/emergency/cancel/${emergencyId}`);
    return response.data;
  },

  getLogs: async (userId: string) => {
    const response = await api.get(`/emergency/${userId}`);
    return response.data;
  },
};

// Sensor APIs
export const sensorAPI = {
  log: async (sensorData: {
    user_id: string;
    accelerometer?: any;
    gyroscope?: any;
    location?: any;
  }) => {
    const response = await api.post('/sensors/log', sensorData);
    return response.data;
  },

  getData: async (userId: string, limit: number = 100) => {
    const response = await api.get(`/sensors/${userId}`, { params: { limit } });
    return response.data;
  },
};

// Notification APIs
export const notificationAPI = {
  send: async (notificationData: {
    user_id: string;
    message: string;
    emergency_type: string;
  }) => {
    const response = await api.post('/notify/send', notificationData);
    return response.data;
  },
};

// Health Check
export const healthCheck = async () => {
  const response = await api.get('/health');
  return response.data;
};

export default api;
