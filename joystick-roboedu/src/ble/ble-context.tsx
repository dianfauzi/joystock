/**
 * Provider status BLE untuk UI. Komponen memakai hook useBle() dari sini dan
 * tidak pernah menyentuh manager/library secara langsung.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { State } from 'react-native-ble-plx';

import * as ble from './manager';
import { requestBlePermissions } from './permissions';
import {
  DEVICE_NAME_PREFIX,
  joystickCommand,
  lampCommand,
  stopCommand,
  type Telemetry,
} from './protocol';

const LAST_DEVICE_KEY = 'roboedu.lastDeviceId';
/** Interval minimum antar-perintah joystick (ms) → ~25 Hz. */
const JOYSTICK_MIN_INTERVAL_MS = 40;

export type ConnectionStatus =
  | 'unknown'
  | 'poweredOff'
  | 'idle'
  | 'scanning'
  | 'connecting'
  | 'connected';

export type ScannedDevice = {
  id: string;
  name: string;
  rssi: number | null;
};

export type BleContextValue = {
  status: ConnectionStatus;
  devices: ScannedDevice[];
  connectedName: string | null;
  lastDeviceId: string | null;
  telemetry: Telemetry | null;
  error: string | null;
  bluetoothOn: boolean;
  startScanning: () => Promise<void>;
  stopScanning: () => void;
  connectDevice: (id: string) => Promise<void>;
  disconnectDevice: () => Promise<void>;
  sendJoystick: (x: number, y: number) => void;
  sendStop: () => void;
  setLamp: (on: boolean, channel?: number) => void;
};

export const BleContext = createContext<BleContextValue | null>(null);

export function BleProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<ConnectionStatus>('unknown');
  const [devices, setDevices] = useState<ScannedDevice[]>([]);
  const [connectedName, setConnectedName] = useState<string | null>(null);
  const [lastDeviceId, setLastDeviceId] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<Telemetry | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bluetoothOn, setBluetoothOn] = useState(false);

  // Throttle joystick tanpa memicu re-render.
  const lastSentAt = useRef(0);
  const lastCommand = useRef<string>('');
  const seenIds = useRef<Set<string>>(new Set());

  // Pantau state adapter Bluetooth.
  useEffect(() => {
    const sub = ble.onBluetoothStateChange((state) => {
      const on = state === State.PoweredOn;
      setBluetoothOn(on);
      setStatus((prev) => {
        if (!on) return 'poweredOff';
        if (prev === 'poweredOff' || prev === 'unknown') return 'idle';
        return prev;
      });
    });
    return () => sub.remove();
  }, []);

  // Muat id perangkat terakhir untuk reconnect cepat.
  useEffect(() => {
    AsyncStorage.getItem(LAST_DEVICE_KEY).then((id) => id && setLastDeviceId(id));
  }, []);

  const stopScanning = useCallback(() => {
    ble.stopScan();
    setStatus((prev) => (prev === 'scanning' ? 'idle' : prev));
  }, []);

  const startScanning = useCallback(async () => {
    setError(null);
    const granted = await requestBlePermissions();
    if (!granted) {
      setError('Izin Bluetooth ditolak. Aktifkan di pengaturan aplikasi.');
      return;
    }
    if (!bluetoothOn) {
      setError('Bluetooth mati. Nyalakan Bluetooth lalu coba lagi.');
      return;
    }

    seenIds.current.clear();
    setDevices([]);
    setStatus('scanning');

    ble.startScan(
      (device) => {
        const name = device.name ?? device.localName ?? '';
        if (DEVICE_NAME_PREFIX && !name.startsWith(DEVICE_NAME_PREFIX)) return;
        if (seenIds.current.has(device.id)) return;
        seenIds.current.add(device.id);
        setDevices((prev) => [
          ...prev,
          { id: device.id, name: name || 'Perangkat tanpa nama', rssi: device.rssi },
        ]);
      },
      (err) => {
        setError(err.message);
        setStatus('idle');
      },
    );

    // Auto-stop scan setelah 12 detik.
    setTimeout(() => stopScanning(), 12000);
  }, [bluetoothOn, stopScanning]);

  const connectDevice = useCallback(async (id: string) => {
    setError(null);
    setStatus('connecting');
    try {
      const device = await ble.connect(id);
      setConnectedName(device.name ?? device.localName ?? 'RoboEdu');
      setStatus('connected');

      await AsyncStorage.setItem(LAST_DEVICE_KEY, id);
      setLastDeviceId(id);

      ble.subscribeNotifications(setTelemetry);
      ble.onDisconnected(() => {
        setStatus('idle');
        setConnectedName(null);
        setTelemetry(null);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal terhubung.');
      setStatus('idle');
    }
  }, []);

  const disconnectDevice = useCallback(async () => {
    try {
      await ble.sendCommand(stopCommand());
    } catch {
      // abaikan — mungkin sudah terputus
    }
    await ble.disconnect();
    setStatus('idle');
    setConnectedName(null);
    setTelemetry(null);
  }, []);

  const sendStop = useCallback(() => {
    lastCommand.current = '';
    ble.sendCommand(stopCommand()).catch(() => {});
  }, []);

  const sendJoystick = useCallback((x: number, y: number) => {
    const command = joystickCommand(x, y);
    if (command === lastCommand.current) return; // dedup nilai sama

    const now = Date.now();
    const isNeutral = x === 0 && y === 0;
    // Selalu kirim posisi netral segera (failsafe); selain itu throttle.
    if (!isNeutral && now - lastSentAt.current < JOYSTICK_MIN_INTERVAL_MS) return;

    lastSentAt.current = now;
    lastCommand.current = command;
    ble.sendCommand(command).catch(() => {});
  }, []);

  const setLamp = useCallback((on: boolean, channel = 0) => {
    ble.sendCommand(lampCommand(on, channel)).catch(() => {});
  }, []);

  const value = useMemo<BleContextValue>(
    () => ({
      status,
      devices,
      connectedName,
      lastDeviceId,
      telemetry,
      error,
      bluetoothOn,
      startScanning,
      stopScanning,
      connectDevice,
      disconnectDevice,
      sendJoystick,
      sendStop,
      setLamp,
    }),
    [
      status,
      devices,
      connectedName,
      lastDeviceId,
      telemetry,
      error,
      bluetoothOn,
      startScanning,
      stopScanning,
      connectDevice,
      disconnectDevice,
      sendJoystick,
      sendStop,
      setLamp,
    ],
  );

  return <BleContext.Provider value={value}>{children}</BleContext.Provider>;
}
