/**
 * Wrapper singleton di atas react-native-ble-plx.
 *
 * Semua interaksi library BLE terjadi di sini. Komponen UI TIDAK boleh mengimpor
 * 'react-native-ble-plx' langsung — cukup pakai hook useBle() (lihat ble-context).
 */

import {
  BleManager,
  Device,
  State,
  type Characteristic,
  type Subscription,
} from 'react-native-ble-plx';

import { NUS, decodeNotification, toBase64, type Telemetry } from './protocol';

/** Satu instance BleManager untuk seluruh aplikasi. */
export const bleManager = new BleManager();

let activeDevice: Device | null = null;
let supportsWriteWithoutResponse = false;
let notifySubscription: Subscription | null = null;

// --- State adapter -----------------------------------------------------------

export async function getBluetoothState(): Promise<State> {
  return bleManager.state();
}

export function onBluetoothStateChange(listener: (state: State) => void): Subscription {
  return bleManager.onStateChange(listener, true);
}

// --- Scan --------------------------------------------------------------------

export type ScanListener = (device: Device) => void;

/**
 * Mulai scan perangkat yang mengiklankan NUS. Setiap perangkat unik diteruskan
 * ke `onDevice`. Panggil stopScan() untuk berhenti.
 */
export function startScan(onDevice: ScanListener, onError?: (error: Error) => void): void {
  bleManager.startDeviceScan([NUS.SERVICE], { allowDuplicates: false }, (error, device) => {
    if (error) {
      onError?.(error);
      return;
    }
    if (device) {
      onDevice(device);
    }
  });
}

export function stopScan(): void {
  bleManager.stopDeviceScan();
}

// --- Koneksi -----------------------------------------------------------------

export async function connect(deviceId: string): Promise<Device> {
  stopScan();

  const device = await bleManager.connectToDevice(deviceId, { requestMTU: 185 });
  await device.discoverAllServicesAndCharacteristics();

  activeDevice = device;
  supportsWriteWithoutResponse = await detectWriteWithoutResponse(device);

  return device;
}

async function detectWriteWithoutResponse(device: Device): Promise<boolean> {
  try {
    const characteristics = await device.characteristicsForService(NUS.SERVICE);
    const writeChar = characteristics.find(
      (c: Characteristic) => c.uuid.toLowerCase() === NUS.WRITE.toLowerCase(),
    );
    return writeChar?.isWritableWithoutResponse ?? false;
  } catch {
    return false;
  }
}

export function onDisconnected(listener: () => void): Subscription | null {
  if (!activeDevice) return null;
  return activeDevice.onDisconnected(() => {
    activeDevice = null;
    listener();
  });
}

export async function disconnect(): Promise<void> {
  notifySubscription?.remove();
  notifySubscription = null;
  if (activeDevice) {
    const id = activeDevice.id;
    activeDevice = null;
    try {
      await bleManager.cancelDeviceConnection(id);
    } catch {
      // sudah terputus — abaikan
    }
  }
}

export function getActiveDevice(): Device | null {
  return activeDevice;
}

// --- Kirim perintah ----------------------------------------------------------

/**
 * Kirim satu perintah (string dari protocol.ts). Memakai writeWithoutResponse
 * bila characteristic mendukungnya (latensi lebih rendah untuk stream joystick),
 * kalau tidak fallback ke write biasa.
 */
export async function sendCommand(command: string): Promise<void> {
  const device = activeDevice;
  if (!device) return;

  const payload = toBase64(command);
  if (supportsWriteWithoutResponse) {
    await device.writeCharacteristicWithoutResponseForService(NUS.SERVICE, NUS.WRITE, payload);
  } else {
    await device.writeCharacteristicWithResponseForService(NUS.SERVICE, NUS.WRITE, payload);
  }
}

// --- Notify (robot → app) ----------------------------------------------------

export function subscribeNotifications(onData: (telemetry: Telemetry) => void): void {
  if (!activeDevice) return;
  notifySubscription?.remove();
  notifySubscription = activeDevice.monitorCharacteristicForService(
    NUS.SERVICE,
    NUS.NOTIFY,
    (error, characteristic) => {
      if (error || !characteristic?.value) return;
      onData(decodeNotification(characteristic.value));
    },
  );
}
