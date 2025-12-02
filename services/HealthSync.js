import { Platform, Alert } from 'react-native';
import GoogleFitService from './GoogleFitService';
import AppleHealthService from './AppleHealthService';

export async function connectHealth() {
  if (Platform.OS === 'ios') return AppleHealthService.connect();
  
  // Add user guidance for Android
  return new Promise((resolve) => {
    Alert.alert(
      'Connect Google Fit',
      'You will be redirected to Google to sign in. If the browser doesn\'t load properly, try again or check your internet connection.',
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve({ success: false, message: 'Cancelled by user' }) },
        { 
          text: 'Continue', 
          onPress: async () => {
            const result = await GoogleFitService.connectToGoogleFit();
            resolve(result);
          }
        }
      ]
    );
  });
}

export async function getAllHealthData() {
  if (Platform.OS === 'ios') return AppleHealthService.getAllHealthData();
  return GoogleFitService.getAllHealthData();
}