import { useEffect } from 'react';
import { App } from '@capacitor/app';
import { useNavigate } from 'react-router-dom';

export const useNativeApp = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const setupAppHandlers = async () => {
      // Handle hardware back button
      App.addListener('backButton', ({ canGoBack }) => {
        if (canGoBack) {
          navigate(-1);
        } else {
          App.exitApp();
        }
      });

      // Handle app state changes
      App.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          // App is now active - could refresh data here
          console.log('App became active');
        }
      });
    };

    setupAppHandlers();

    return () => {
      App.removeAllListeners();
    };
  }, [navigate]);
};