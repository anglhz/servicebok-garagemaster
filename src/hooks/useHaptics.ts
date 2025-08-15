import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export const useHaptics = () => {
  const impactLight = async () => {
    try {
      await Haptics.impact({ style: ImpactStyle.Light });
    } catch (error) {
      // Haptics not available (web)
    }
  };

  const impactMedium = async () => {
    try {
      await Haptics.impact({ style: ImpactStyle.Medium });
    } catch (error) {
      // Haptics not available (web)
    }
  };

  const impactHeavy = async () => {
    try {
      await Haptics.impact({ style: ImpactStyle.Heavy });
    } catch (error) {
      // Haptics not available (web)
    }
  };

  const notificationSuccess = async () => {
    try {
      await Haptics.notification({ type: NotificationType.Success });
    } catch (error) {
      // Haptics not available (web)
    }
  };

  const notificationError = async () => {
    try {
      await Haptics.notification({ type: NotificationType.Error });
    } catch (error) {
      // Haptics not available (web)
    }
  };

  return {
    impactLight,
    impactMedium,
    impactHeavy,
    notificationSuccess,
    notificationError
  };
};