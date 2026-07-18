/**
 * Permintaan runtime permission Bluetooth untuk Android.
 *
 * - Android 12+ (API 31): BLUETOOTH_SCAN + BLUETOOTH_CONNECT
 * - Android ≤ 11: ACCESS_FINE_LOCATION (wajib untuk BLE scan)
 * - iOS: izin diminta otomatis oleh sistem lewat Info.plist (config plugin),
 *   jadi tidak ada yang perlu dilakukan di sini.
 */

import { PermissionsAndroid, Platform } from 'react-native';

export async function requestBlePermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }

  // Platform.Version di Android = API level (number).
  const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : parseInt(Platform.Version, 10);

  if (apiLevel >= 31) {
    const result = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    ]);
    return (
      result['android.permission.BLUETOOTH_SCAN'] === PermissionsAndroid.RESULTS.GRANTED &&
      result['android.permission.BLUETOOTH_CONNECT'] === PermissionsAndroid.RESULTS.GRANTED
    );
  }

  const granted = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
  );
  return granted === PermissionsAndroid.RESULTS.GRANTED;
}
