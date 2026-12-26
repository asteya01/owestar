// Builds the Expo config for the iPhone and Android apps.
// The permission wording is NOT written here. It is read from config/permissions.config.json,
// so editing that one file changes what the phone shows and what you paste into the store forms.
const perms = require('../config/permissions.config.json');
const P = perms.permissions;

module.exports = function build(platform) {
  const ios = platform === 'ios';
  const common = {
    name: perms.app.name,
    slug: ios ? 'owestar' : 'owestar-android',
    version: '1.9.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'automatic',
    scheme: 'owestar',
    splash: { image: './assets/splash.png', resizeMode: 'contain', backgroundColor: '#050611' },
    assetBundlePatterns: ['**/*'],
    plugins: [
      'expo-font',
      ['expo-camera', { cameraPermission: P.camera.ios, recordAudioAndroid: false }],
      ['expo-image-picker', { photosPermission: P.photos.ios, cameraPermission: P.camera.ios }],
      ['expo-contacts', { contactsPermission: P.contacts.ios }],
      ['expo-local-authentication', { faceIDPermission: P.faceid.ios }],
      ['expo-notifications', { color: '#5E43C8' }],
    ],
    extra: { eas: { projectId: process.env.EAS_PROJECT_ID || '' } },
  };
  if (ios) return { expo: { ...common, ios: {
    bundleIdentifier: 'app.owestar.ios', buildNumber: '1', supportsTablet: true,
    infoPlist: {
      NSCameraUsageDescription: P.camera.ios, NSPhotoLibraryUsageDescription: P.photos.ios, NSContactsUsageDescription: P.contacts.ios,
      NSFaceIDUsageDescription: P.faceid.ios, NSMicrophoneUsageDescription: P.microphone.ios, ITSAppUsesNonExemptEncryption: false,
    },
    privacyManifests: { NSPrivacyAccessedAPITypes: [{ NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults', NSPrivacyAccessedAPITypeReasons: ['CA92.1'] }] },
  } } };
  return { expo: { ...common, android: {
    package: 'app.owestar.android', versionCode: 1,
    adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', backgroundColor: '#050611' },
    // Only the permissions the app really uses. Each one is explained in config/permissions.config.json.
    permissions: ['CAMERA', 'POST_NOTIFICATIONS', 'USE_BIOMETRIC', 'USE_FINGERPRINT', 'READ_CONTACTS', 'RECORD_AUDIO'],
    blockedPermissions: ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE'],
  } } };
};
