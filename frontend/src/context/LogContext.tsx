import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { LogEntry } from '../types';
import { getLogs, addLog as addLogToStorage } from '../services/storage';

interface LogContextType {
  logs: LogEntry[];
  addLog: (log: Omit<LogEntry, 'id'>) => Promise<void>;
  refreshLogs: () => Promise<void>;
  loading: boolean;
}

const LogContext = createContext<LogContextType | undefined>(undefined);

export const LogProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async (): Promise<void> => {
    try {
      const loaded = await getLogs();
      setLogs(loaded);
    } catch (error) {
      console.error('Error loading logs:', error);
    } finally {
      setLoading(false);
    }
  };

  const addLog = async (log: Omit<LogEntry, 'id'>): Promise<void> => {
    await addLogToStorage(log);
    await loadLogs();
  };

  const refreshLogs = async (): Promise<void> => {
    setLoading(true);
    await loadLogs();
  };

  return (
    <LogContext.Provider value={{ logs, addLog, refreshLogs, loading }}>
      {children}
    </LogContext.Provider>
  );
};

export const useLogs = (): LogContextType => {
  const context = useContext(LogContext);
  if (!context) {
    throw new Error('useLogs must be used within LogProvider');
  }
  return context;
};