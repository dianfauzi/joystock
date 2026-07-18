/**
 * Protokol BLE — Nordic UART Service (NUS).
 *
 * SATU-SATUNYA tempat definisi UUID dan format perintah. Firmware robot RoboEdu
 * memakai NUS, jadi komunikasi = "serial di atas BLE": app menulis string perintah
 * ke characteristic WRITE, dan menerima balasan lewat characteristic NOTIFY.
 *
 * ⚠️ UUID di bawah sudah pasti (NUS standar). Yang HARUS dicocokkan dengan parser
 *    UART firmware adalah FORMAT STRING perintah (lihat COMMAND di bawah). Kalau
 *    firmware memakai format lain, cukup ubah fungsi di file ini — kode lain tidak
 *    perlu disentuh.
 */

import { fromByteArray, toByteArray } from 'base64-js';

// --- UUID Nordic UART Service ------------------------------------------------

export const NUS = {
  /** Service utama */
  SERVICE: '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
  /** App MENULIS perintah ke sini (Write). Dari sisi firmware ini "RX". */
  WRITE: '6e400002-b5a3-f393-e0a9-e50e24dcca9e',
  /** App MENERIMA notify dari sini (Notify). Dari sisi firmware ini "TX". */
  NOTIFY: '6e400003-b5a3-f393-e0a9-e50e24dcca9e',
} as const;

/**
 * Prefix nama perangkat saat advertising, dipakai untuk memfilter hasil scan.
 * Kosongkan ('') untuk menampilkan semua perangkat yang punya NUS.
 * TODO: sesuaikan dengan nama yang di-set firmware (cek via nRF Connect).
 */
export const DEVICE_NAME_PREFIX = 'RoboEdu';

// --- Rentang nilai axis ------------------------------------------------------

/** Nilai joystick dinormalisasi & dikirim dalam rentang ini. */
export const AXIS_MIN = -100;
export const AXIS_MAX = 100;

// --- Encoder perintah (app → robot) -----------------------------------------
//
// Format string default (ubah agar cocok dengan parser firmware):
//   Joystick : "J,<x>,<y>\n"   x,y ∈ [-100..100]
//   Stop     : "S\n"
//   Lampu    : "L,<ch>,<0|1>\n"  ch = index lampu (default 0)

function clampAxis(v: number): number {
  const n = Math.round(v);
  if (n < AXIS_MIN) return AXIS_MIN;
  if (n > AXIS_MAX) return AXIS_MAX;
  return n;
}

/** Perintah gerak joystick. x = kiri/kanan, y = mundur/maju. */
export function joystickCommand(x: number, y: number): string {
  return `J,${clampAxis(x)},${clampAxis(y)}\n`;
}

/** Perintah berhenti / netral (failsafe). */
export function stopCommand(): string {
  return 'S\n';
}

/** Perintah lampu on/off. `channel` untuk robot dengan >1 lampu. */
export function lampCommand(on: boolean, channel = 0): string {
  return `L,${channel},${on ? 1 : 0}\n`;
}

// --- Helper base64 (react-native-ble-plx menerima/mengembalikan base64) ------
//
// Perintah murni ASCII, jadi konversi char↔byte manual — tidak bergantung pada
// TextEncoder/TextDecoder yang belum tentu ada di semua runtime Hermes.

/** String perintah → base64 siap dikirim ke characteristic. */
export function toBase64(command: string): string {
  const bytes = new Uint8Array(command.length);
  for (let i = 0; i < command.length; i++) {
    bytes[i] = command.charCodeAt(i) & 0xff;
  }
  return fromByteArray(bytes);
}

/** base64 dari notify → string mentah (di-decode sebagai ASCII/Latin-1). */
export function fromBase64(value: string): string {
  const bytes = toByteArray(value);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

// --- Decoder notify (robot → app), opsional ---------------------------------

export type Telemetry = {
  /** Persentase baterai bila firmware mengirimkannya. */
  battery?: number;
  /** Baris mentah untuk keperluan debug. */
  raw: string;
};

/**
 * Parse pesan notify dari firmware. Formatnya bergantung firmware; default hanya
 * meneruskan raw + mengenali pola "B,<persen>". Sesuaikan bila perlu.
 */
export function decodeNotification(base64: string): Telemetry {
  const raw = fromBase64(base64).trim();
  const battery = raw.match(/^B,(\d+)/);
  return {
    raw,
    battery: battery ? Number(battery[1]) : undefined,
  };
}
