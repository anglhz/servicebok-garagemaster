import { useState, useEffect } from 'react';
import { Network } from '@capacitor/network';

const STORAGE_KEY = 'servicebok_vehicles';
const LAST_SYNC_KEY = 'servicebok_last_sync';

export interface CachedVehicle {
  id: string;
  registration_number: string;
  make?: string;
  model?: string;
  year?: number;
  last_service?: string;
  cached_at: string;
}

export const useOfflineStorage = () => {
  const [isOnline, setIsOnline] = useState(true);
  const [lastSync, setLastSync] = useState<Date | null>(null);

  useEffect(() => {
    const checkNetworkStatus = async () => {
      const status = await Network.getStatus();
      setIsOnline(status.connected);
    };

    const setupNetwork = async () => {
      const networkListener = await Network.addListener('networkStatusChange', (status) => {
        setIsOnline(status.connected);
      });

      checkNetworkStatus();

      // Load last sync time
      const syncTime = localStorage.getItem(LAST_SYNC_KEY);
      if (syncTime) {
        setLastSync(new Date(syncTime));
      }

      return networkListener;
    };

    let listener: any;
    setupNetwork().then(l => listener = l);

    return () => {
      if (listener) {
        listener.remove();
      }
    };
  }, []);

  const cacheVehicles = (vehicles: any[]) => {
    const cachedVehicles: CachedVehicle[] = vehicles.map(vehicle => ({
      ...vehicle,
      cached_at: new Date().toISOString()
    }));
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedVehicles));
    const now = new Date();
    localStorage.setItem(LAST_SYNC_KEY, now.toISOString());
    setLastSync(now);
  };

  const getCachedVehicles = (): CachedVehicle[] => {
    const cached = localStorage.getItem(STORAGE_KEY);
    return cached ? JSON.parse(cached) : [];
  };

  const clearCache = () => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LAST_SYNC_KEY);
    setLastSync(null);
  };

  const hasCachedData = () => {
    return localStorage.getItem(STORAGE_KEY) !== null;
  };

  return {
    isOnline,
    lastSync,
    cacheVehicles,
    getCachedVehicles,
    clearCache,
    hasCachedData
  };
};