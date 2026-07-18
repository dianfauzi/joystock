# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

# Tentang Project

**joystick-roboedu** — aplikasi mobile remote control (React Native / Expo) untuk mengendalikan robot RoboEdu melalui **Bluetooth Low Energy (BLE)**: joystick analog untuk gerak + kontrol lampu. Firmware perangkat memakai **Nordic UART Service (NUS)**, jadi semua perintah dikirim sebagai data UART lewat characteristic NUS (lihat bagian Protokol BLE di bawah).

## Stack Teknologi

- **Expo SDK 57** (React Native 0.86, React 19.2) dengan **expo-router** (file-based routing, typed routes aktif)
- **TypeScript** strict, path alias `@/*` → `src/*`
- **react-native-reanimated 4.5** + **react-native-worklets** — animasi joystick di UI thread
- **react-native-gesture-handler 2.32** — gesture pad joystick
- **React Compiler** aktif (`experiments.reactCompiler`) — hindari memoisasi manual yang tidak perlu
- BLE: **react-native-ble-plx** (direncanakan; butuh development build, TIDAK jalan di Expo Go)

## Perintah Penting

```powershell
npm install                 # install dependencies
npx expo start              # dev server (UI saja; BLE tidak jalan di Expo Go)
npx expo run:android        # development build Android (WAJIB untuk testing BLE)
npm run lint                # ESLint via expo lint
npx tsc --noEmit            # type check
```

> **Penting:** Fitur BLE hanya bisa diuji di HP fisik dengan development build (`npx expo run:android`), bukan di Expo Go maupun emulator.

## Struktur Direktori

```
src/
  app/            # expo-router screens (_layout.tsx, index.tsx, dst.)
  components/     # komponen UI (joystick pad, tombol, themed-*)
  ble/            # (direncanakan) semua logika BLE: manager, protocol, hooks
  constants/      # theme.ts — warna & font
  hooks/          # use-color-scheme, use-theme
```

## Arsitektur BLE (aturan desain)

- Semua kode BLE terisolasi di `src/ble/` — komponen UI tidak boleh mengimpor `react-native-ble-plx` langsung.
  - `src/ble/manager.ts` — singleton BleManager: scan, connect, disconnect, monitor state
  - `src/ble/protocol.ts` — SATU-SATUNYA tempat definisi UUID NUS dan encoder/decoder perintah (joystick, lampu). Jika format perintah firmware berubah, hanya file ini yang disentuh.
  - `src/ble/ble-context.tsx` + `use-ble.ts` — provider & hook status koneksi untuk UI
- Pengiriman data joystick di-throttle (± 10–30 Hz; char NUS bertipe `Write` dengan response, jadi jangan flood) dan hanya kirim saat nilai berubah. Perintah lampu dikirim sekali per aksi (bukan di-stream).
- Failsafe: saat disconnect, app ke background, atau jari dilepas dari pad → kirim perintah STOP/netral ke perangkat.

## Protokol BLE — Nordic UART Service (NUS)

Firmware memakai **Nordic UART Service**: komunikasi dua arah gaya serial/UART di atas BLE.

| Item | Nilai |
|---|---|
| Service UUID | `6e400001-b5a3-f393-e0a9-e50e24dcca9e` |
| Char RX — app **menulis** ke sini (app → device) | `6e400002-b5a3-f393-e0a9-e50e24dcca9e` — properti **Write** |
| Char TX — app **menerima notify** dari sini (device → app) | `6e400003-b5a3-f393-e0a9-e50e24dcca9e` — properti **Notify** |
| Nama device (advertising / prefix filter) | `RoboEdu` — _TODO: konfirmasi, ada di `protocol.ts` → `DEVICE_NAME_PREFIX`_ |
| Format perintah joystick | **default** `J,<x>,<y>\n` (x,y ∈ -100..100) — _TODO: cocokkan parser firmware_ |
| Format perintah lampu | **default** `L,<ch>,<0\|1>\n` (ch = index lampu) — _TODO: cocokkan firmware_ |
| Format perintah stop | **default** `S\n` |
| Rentang nilai axis | -100..100 (`AXIS_MIN`/`AXIS_MAX` di `protocol.ts`) |

> ⚠️ UUID sudah pasti (NUS standar). Format perintah di atas adalah **default yang sudah diimplementasikan** di `src/ble/protocol.ts` — bila parser UART firmware berbeda, ubah HANYA fungsi `joystickCommand`/`lampCommand`/`stopCommand` di file itu. Properti char WRITE terdaftar `Write` (with response); `manager.ts` otomatis memakai `writeWithoutResponse` bila firmware ternyata mengizinkannya (latensi lebih rendah untuk stream joystick).

## Izin Platform

- **Android 12+**: `BLUETOOTH_SCAN` (pakai `neverForLocation` bila firmware tidak butuh lokasi), `BLUETOOTH_CONNECT`
- **Android ≤ 11**: `ACCESS_FINE_LOCATION` wajib untuk scan
- **iOS**: `NSBluetoothAlwaysUsageDescription` (via config plugin)
- Konfigurasi lewat config plugin `react-native-ble-plx` di `app.json`; jangan edit folder `android/`/`ios/` manual kecuali terpaksa.

## Konvensi Kode

- Nama file kebab-case (`joystick-pad.tsx`), komponen PascalCase.
- Gunakan `themed-text` / `themed-view` dan warna dari `src/constants/theme.ts` agar dark mode konsisten.
- Gesture joystick pakai `Gesture.Pan()` + `useSharedValue` Reanimated; kalkulasi posisi di worklet, kirim nilai ke JS via `runOnJS` yang sudah di-throttle.
- Screen kontrol joystick sebaiknya landscape; orientation di-handle per-screen (`expo-screen-orientation`), `app.json` tetap `portrait` sebagai default.

## Referensi

- Rencana eksekusi lengkap: [PLANNING.md](PLANNING.md)
