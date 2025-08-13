import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.lovable.97c60a9a8ed1418c83be9b888fc17ed4',
  appName: 'servicebok-garagemaster',
  webDir: 'dist',
  server: {
    url: 'https://97c60a9a-8ed1-418c-83be-9b888fc17ed4.lovableproject.com?forceHideBadge=true',
    cleartext: true
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#ffffff',
      showSpinner: false
    }
  }
};

export default config;