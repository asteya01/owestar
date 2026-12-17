import { Camera } from 'expo-camera';
import * as Contacts from 'expo-contacts';
import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import * as LocalAuth from 'expo-local-authentication';
import type { PermissionKey } from '@owestar/core';

export type PermState = 'granted' | 'denied' | 'undetermined' | 'unavailable';
const map = (s: { granted: boolean; canAskAgain?: boolean; status?: string }): PermState => s.granted ? 'granted' : s.status === 'undetermined' ? 'undetermined' : 'denied';

export async function permissionState(k: PermissionKey): Promise<PermState> {
  try {
    switch (k) {
      case 'camera': return map(await Camera.getCameraPermissionsAsync());
      case 'photos': return map(await ImagePicker.getMediaLibraryPermissionsAsync());
      case 'notifications': return map(await Notifications.getPermissionsAsync());
      case 'contacts': return map(await Contacts.getPermissionsAsync());
      case 'faceid': return (await LocalAuth.hasHardwareAsync()) && (await LocalAuth.isEnrolledAsync()) ? 'granted' : 'unavailable';
      case 'internet': return 'granted';
    }
  } catch { return 'unavailable'; }
}
export async function askPermission(k: PermissionKey): Promise<PermState> {
  try {
    switch (k) {
      case 'camera': return map(await Camera.requestCameraPermissionsAsync());
      case 'photos': return map(await ImagePicker.requestMediaLibraryPermissionsAsync());
      case 'notifications': return map(await Notifications.requestPermissionsAsync());
      case 'contacts': return map(await Contacts.requestPermissionsAsync());
      default: return permissionState(k);
    }
  } catch { return 'unavailable'; }
}
