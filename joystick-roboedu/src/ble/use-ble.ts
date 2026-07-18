import { useContext } from 'react';

import { BleContext, type BleContextValue } from './ble-context';

/** Akses status & aksi BLE. Harus dipakai di dalam <BleProvider>. */
export function useBle(): BleContextValue {
  const ctx = useContext(BleContext);
  if (!ctx) {
    throw new Error('useBle harus dipakai di dalam <BleProvider>.');
  }
  return ctx;
}
