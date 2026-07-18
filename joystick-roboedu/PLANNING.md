# PLANNING.md — Rencana Eksekusi Joystick RoboEdu

Rencana implementasi bertahap aplikasi joystick remote BLE. Setiap fase punya deliverable dan kriteria selesai (✅) yang jelas, sehingga bisa dikerjakan dan diuji satu per satu.

> **Status kode (per 18 Jul 2026):** Fase 1–5 sudah **diimplementasikan** dan lolos `npx tsc --noEmit` + `npm run lint`. Yang belum bisa dicentang penuh adalah verifikasi runtime (butuh HP Android fisik + `npx expo run:android`) dan konfirmasi format perintah dari firmware. File BLE ada di `src/ble/` (`protocol.ts`, `manager.ts`, `permissions.ts`, `ble-context.tsx`, `use-ble.ts`); layar di `src/app/` (`index.tsx` scan, `control.tsx` kontrol); komponen di `src/components/` (`joystick-pad.tsx`, `lamp-control.tsx`).

## Gambaran Arsitektur

```
┌─────────────────────────────┐   Nordic UART Service    ┌──────────────────┐
│  App (Expo / React Native)  │ ───────────────────────▶ │  Robot RoboEdu   │
│                             │  Write 6e400002 (perintah │  (firmware NUS)  │
│  UI (screens/components)    │   joystick & lampu)       │                  │
│    │ hook: useBle()         │ ◀─────────────────────── │                  │
│  src/ble/ (manager+protocol)│  Notify 6e400003 (balasan)└──────────────────┘
└─────────────────────────────┘
```

Firmware memakai **Nordic UART Service (NUS)** — service `6e400001-b5a3-f393-e0a9-e50e24dcca9e`; app menulis perintah ke char `...0002` (Write) dan menerima data lewat char `...0003` (Notify). UUID lengkap ada di [AGENTS.md](AGENTS.md).

Prinsip utama:
1. **Protokol terpusat** — UUID NUS & format perintah (joystick + lampu) hanya ada di `src/ble/protocol.ts`, format string dicocokkan dengan parser UART di firmware.
2. **UI tidak tahu BLE** — komponen hanya memakai hook `useBle()`; library BLE tidak diimpor di luar `src/ble/`.
3. **Failsafe** — perintah STOP dikirim saat jari lepas, koneksi putus, atau app di-background.

---

## Fase 0 — Persiapan & Informasi Firmware

**Tujuan:** semua ketidakpastian protokol dibereskan sebelum menulis kode.

- [x] Service & characteristic diketahui: **Nordic UART Service** (`6e400001...`, Write `6e400002...`, Notify `6e400003...`) — sudah dicatat di [AGENTS.md](AGENTS.md)
- [ ] Kumpulkan dari kode firmware (parser UART-nya):
  - Nama advertising device (mis. `RoboEdu-XXXX`)
  - **Format string perintah joystick** — mis. `J,<x>,<y>\n`? byte mentah? rentang nilai axis?
  - **Format string perintah lampu** — mis. `L,1` / `L,0`? per-lampu? RGB?
  - Frekuensi update yang aman untuk firmware (Hz)
  - Apakah firmware mengirim balasan/telemetri lewat notify
- [ ] Lengkapi baris TODO di tabel **Protokol BLE** [AGENTS.md](AGENTS.md)
- [ ] Pastikan lingkungan build Android siap: Android Studio + SDK, HP fisik dengan USB debugging
- [ ] (Opsional tapi disarankan) Verifikasi dengan app **nRF Connect**: connect ke perangkat, tulis manual perintah contoh ke `6e400002`, pastikan robot/lampu bereaksi

✅ **Selesai jika:** format perintah joystick & lampu terkonfirmasi (idealnya sudah dicoba via nRF Connect) dan `npx expo run:android` berhasil menjalankan template app di HP fisik.

---

## Fase 1 — Setup BLE & Izin

**Tujuan:** app punya fondasi BLE yang benar di level native.

- [ ] `npx expo install react-native-ble-plx`
- [ ] Tambah config plugin di `app.json`:
  ```json
  ["react-native-ble-plx", {
    "isBackgroundEnabled": false,
    "neverForLocation": true,
    "bluetoothAlwaysPermission": "Aplikasi memakai Bluetooth untuk terhubung ke robot RoboEdu."
  }]
  ```
  (`neverForLocation: true` hanya bila scan tidak dipakai untuk lokasi — standar untuk kasus ini)
- [x] Buat `src/ble/manager.ts` — singleton `BleManager`
- [x] Buat helper permintaan runtime permission Android (`src/ble/permissions.ts`: 12+ `BLUETOOTH_SCAN`/`BLUETOOTH_CONNECT`; ≤11 `ACCESS_FINE_LOCATION`)
- [ ] Rebuild: `npx expo run:android` *(butuh mesin dengan HP terpasang)*

✅ **Selesai jika:** app bisa membaca state adapter Bluetooth (PoweredOn/Off) dan dialog izin muncul dengan benar di Android 12+. *(kode siap; verifikasi runtime menunggu HP fisik)*

---

## Fase 2 — Scan & Koneksi

**Tujuan:** user bisa menemukan dan terhubung ke perangkat.

- [x] `src/ble/ble-context.tsx` + `src/ble/use-ble.ts` — provider status: `unknown | poweredOff | idle | scanning | connecting | connected`
- [x] Screen `src/app/index.tsx` → halaman scan:
  - Tombol scan, daftar perangkat (filter prefix nama dari protocol.ts), indikator RSSI
  - Tap perangkat → connect → discover services → navigasi ke screen kontrol
- [x] Tangani kasus: Bluetooth mati (pesan), izin ditolak (pesan), timeout scan (12 detik auto-stop), koneksi gagal
- [x] Simpan ID perangkat terakhir (AsyncStorage) untuk tombol *reconnect* cepat

✅ **Selesai jika:** dari HP fisik bisa scan → connect ke perangkat RoboEdu → status "connected" tampil, dan disconnect terdeteksi (cabut daya perangkat → app kembali ke halaman scan dengan pesan). *(kode siap; verifikasi runtime menunggu HP fisik)*

---

## Fase 3 — Protokol & Pengiriman Perintah

**Tujuan:** app bisa mengirim perintah UART yang dimengerti firmware.

- [x] `src/ble/protocol.ts`:
  - Konstanta UUID NUS (service `6e400001...`, write `6e400002...`, notify `6e400003...`)
  - `joystickCommand(x, y)` + `toBase64()` — string sesuai parser firmware (format default `J,x,y\n`)
  - `stopCommand()` — perintah netral/berhenti (`S\n`)
  - `lampCommand(on, channel)` — on/off per channel (`L,ch,0|1\n`)
  - `decodeNotification()` — parse notify dari `6e400003` (mengenali pola baterai `B,<persen>`)
- [x] Fungsi kirim di manager: coba `writeWithoutResponse` bila char mendukung, fallback `write` + **throttle ~25 Hz** + *dedup* (di `ble-context.tsx`). Perintah netral (STOP) dikirim segera tanpa throttle. Perintah lampu langsung tanpa throttle.
- [x] Request MTU 185 saat connect (perintah UART pendek, aman)
- [ ] Uji manual dengan robot nyata (butuh HP fisik + robot) sebelum dianggap final

✅ **Selesai jika:** robot bergerak & lampu menyala sesuai harapan, dan robot berhenti saat STOP dikirim. *(kode siap; verifikasi runtime menunggu HP + robot)*

---

## Fase 4 — UI Joystick

**Tujuan:** joystick analog yang halus dan responsif.

- [x] `src/components/joystick-pad.tsx`:
  - `Gesture.Pan()` + `useSharedValue` — knob mengikuti jari, dibatasi radius lingkaran
  - Normalisasi output ke -100..100, *deadzone* 8% di tengah
  - Lepas jari → knob spring balik ke tengah + kirim STOP
  - Callback via `runOnJS`, hanya saat nilai integer berubah (dedup di worklet)
- [x] `src/components/lamp-control.tsx` — kontrol lampu:
  - Tombol toggle on/off, optimistic update, haptic feedback
  - Mendukung `channel` untuk robot >1 lampu (default single)
- [x] Screen kontrol `src/app/control.tsx`:
  - Orientasi landscape (`expo-screen-orientation`, lock saat masuk & reset portrait saat keluar)
  - Joystick (kiri) + panel lampu (kanan) + indikator koneksi + baterai + tombol Putuskan
- [x] Failsafe `AppState`: app ke background → kirim STOP

✅ **Selesai jika:** robot bergerak proporsional mengikuti joystick tanpa lag, lampu bisa dikontrol dari screen yang sama, dan robot selalu berhenti saat jari dilepas / app diminimize / koneksi putus. *(kode siap; verifikasi runtime menunggu HP + robot)*

---

## Fase 5 — Polish & Rilis

**Tujuan:** app stabil dan siap dipakai.

- [x] Reconnect cepat ke perangkat terakhir (tombol di halaman scan; id disimpan di AsyncStorage)
- [x] Tampilan telemetri baterai bila firmware mengirim notify (di header control screen)
- [x] Haptic feedback ringan pada tombol lampu (`expo-haptics`)
- [x] Tema light/dark konsisten (pakai `themed-*` + `useTheme`)
- [x] `npm run lint` & `npx tsc --noEmit` bersih
- [ ] (Opsional) Auto-reconnect otomatis tanpa tap saat app dibuka
- [ ] Build rilis: `eas build -p android --profile preview` (APK untuk dibagikan) — butuh setup EAS

✅ **Selesai jika:** APK preview terpasang di HP lain dan bisa mengendalikan robot end-to-end tanpa langkah developer. *(menunggu build EAS + verifikasi HP)*

---

## Risiko & Catatan

| Risiko | Mitigasi |
|---|---|
| Format paket tidak cocok dengan firmware | Fase 0 wajib selesai dulu; uji dengan tombol debug (Fase 3) sebelum joystick |
| BLE tidak bisa diuji di Expo Go/emulator | Selalu pakai `npx expo run:android` + HP fisik |
| Flood perintah membuat firmware kewalahan | Throttle 20–50 Hz + dedup nilai sama |
| Robot terus jalan saat koneksi putus | Idealnya firmware juga punya timeout failsafe sendiri; app selalu kirim STOP saat sempat |
| Izin Android 12+ vs ≤11 berbeda | Helper permission per-versi di Fase 1 |
