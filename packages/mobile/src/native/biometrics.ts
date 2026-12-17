import * as LocalAuth from 'expo-local-authentication';
export async function canUseBiometrics(): Promise<boolean> {
  try { return (await LocalAuth.hasHardwareAsync()) && (await LocalAuth.isEnrolledAsync()); } catch { return false; }
}
/** Face ID / fingerprint, with the device passcode as the fallback so nobody is locked out. */
export async function unlock(reason = 'Unlock Owestar'): Promise<boolean> {
  try { const r = await LocalAuth.authenticateAsync({ promptMessage: reason, fallbackLabel: 'Use passcode', cancelLabel: 'Cancel' }); return r.success; } catch { return false; }
}
