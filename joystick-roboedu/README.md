# 🎮 Joystick RoboEdu

Aplikasi mobile **joystick remote control** berbasis React Native (Expo) untuk mengendalikan robot RoboEdu melalui **Bluetooth Low Energy (BLE)**.

> Perangkat/robot memiliki firmware BLE sendiri — aplikasi ini bertindak sebagai *central* yang terhubung ke perangkat dan mengirim perintah joystick sesuai protokol firmware tersebut.

## ✨ Fitur (target)

- 🔍 Scan & pilih perangkat BLE (filter nama RoboEdu)
- 🔗 Kelola koneksi: connect, disconnect, auto-reconnect, indikator status
- 🕹️ Joystick virtual analog (axis X/Y) dengan respons 60 fps (Reanimated + Gesture Handler)
- 💡 Kontrol lampu robot (on/off, sesuai kemampuan firmware)
- 🔘 Tombol aksi tambahan (opsional, sesuai kemampuan robot)
- 🛑 Failsafe: otomatis kirim perintah STOP saat koneksi putus / app di-background
- 🌗 Mendukung light & dark mode

## 🧰 Stack

| Bagian | Teknologi |
|---|---|
| Framework | Expo SDK 57 · React Native 0.86 · React 19 |
| Routing | expo-router (file-based, typed routes) |
| Bahasa | TypeScript |
| Animasi & gesture | react-native-reanimated 4.5 · react-native-gesture-handler 2.32 |
| BLE | react-native-ble-plx |

## 🚀 Menjalankan

### Prasyarat

- Node.js LTS + npm
- Android Studio (SDK + platform tools) untuk build Android
- **HP fisik dengan BLE** — fitur Bluetooth tidak jalan di emulator maupun Expo Go

### Langkah

```bash
# 1. Install dependencies
npm install

# 2. Development build ke HP Android (wajib untuk BLE)
npx expo run:android

# Alternatif: hanya mengerjakan UI (tanpa BLE) bisa lewat Expo Go
npx expo start
```

> ⚠️ `react-native-ble-plx` adalah native module — setiap kali library native ditambah/diubah, jalankan ulang `npx expo run:android` (bukan sekadar reload).

### Perintah lain

```bash
npm run lint        # linting
npx tsc --noEmit    # type check
```

## 📁 Struktur Project

```
src/
  app/            # screens (expo-router): scan/connect, kontrol joystick
  ble/            # logika BLE: manager, protocol (UUID + format paket), hooks
  components/     # komponen UI: joystick pad, tombol, themed components
  constants/      # tema warna & font
  hooks/          # utility hooks
```

## 📡 Protokol BLE

Firmware robot memakai **Nordic UART Service (NUS)**:

| Peran | UUID | Properti |
|---|---|---|
| Service | `6e400001-b5a3-f393-e0a9-e50e24dcca9e` | — |
| App → robot (perintah joystick & lampu) | `6e400002-b5a3-f393-e0a9-e50e24dcca9e` | Write |
| Robot → app (balasan/telemetri) | `6e400003-b5a3-f393-e0a9-e50e24dcca9e` | Notify |

Encoder/decoder perintah dipusatkan di `src/ble/protocol.ts`; format string perintah mengikuti parser UART di firmware. Detail di [AGENTS.md](AGENTS.md) bagian *Protokol BLE*.

## 🗺️ Roadmap & Rencana Eksekusi

Lihat [PLANNING.md](PLANNING.md) untuk rencana implementasi bertahap (fase, deliverable, dan kriteria selesai).

## 📄 Lisensi

Lihat [LICENSE](LICENSE).
