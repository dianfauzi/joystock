import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useBle } from '@/ble/use-ble';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export default function ScanScreen() {
  const router = useRouter();
  const theme = useTheme();
  const {
    status,
    devices,
    error,
    bluetoothOn,
    lastDeviceId,
    startScanning,
    stopScanning,
    connectDevice,
  } = useBle();

  // Begitu terhubung, pindah ke layar kontrol.
  useEffect(() => {
    if (status === 'connected') {
      router.replace('/control');
    }
  }, [status, router]);

  const scanning = status === 'scanning';
  const connecting = status === 'connecting';

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <ThemedView style={styles.header}>
          <ThemedText type="subtitle">Robot RoboEdu</ThemedText>
          <ThemedText themeColor="textSecondary" type="small">
            {bluetoothOn
              ? 'Bluetooth aktif. Cari perangkat untuk mulai.'
              : 'Bluetooth mati — nyalakan lebih dulu.'}
          </ThemedText>
        </ThemedView>

        {error && (
          <ThemedView type="backgroundElement" style={styles.errorBox}>
            <ThemedText type="small" style={styles.errorText}>
              {error}
            </ThemedText>
          </ThemedView>
        )}

        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled">
          {devices.length === 0 && !scanning && (
            <ThemedText themeColor="textSecondary" type="small" style={styles.empty}>
              Belum ada perangkat. Tekan &quot;Cari perangkat&quot;.
            </ThemedText>
          )}

          {devices.map((device) => (
            <Pressable
              key={device.id}
              disabled={connecting}
              onPress={() => connectDevice(device.id)}
              style={({ pressed }) => [pressed && styles.pressed]}>
              <ThemedView type="backgroundElement" style={styles.deviceRow}>
                <ThemedView style={styles.deviceInfo}>
                  <ThemedText type="smallBold">{device.name}</ThemedText>
                  <ThemedText themeColor="textSecondary" type="small">
                    {device.id}
                    {device.rssi != null ? `  ·  ${device.rssi} dBm` : ''}
                  </ThemedText>
                </ThemedView>
                {connecting ? (
                  <ActivityIndicator color={theme.text} />
                ) : (
                  <ThemedText type="linkPrimary">Hubungkan</ThemedText>
                )}
              </ThemedView>
            </Pressable>
          ))}
        </ScrollView>

        <ThemedView style={styles.footer}>
          {lastDeviceId && status === 'idle' && (
            <Pressable
              onPress={() => connectDevice(lastDeviceId)}
              style={({ pressed }) => [
                styles.secondaryButton,
                { borderColor: theme.backgroundSelected },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="smallBold">Sambung ulang perangkat terakhir</ThemedText>
            </Pressable>
          )}

          <Pressable
            disabled={connecting}
            onPress={scanning ? stopScanning : startScanning}
            style={({ pressed }) => [
              styles.primaryButton,
              { backgroundColor: theme.text },
              (pressed || connecting) && styles.pressed,
            ]}>
            {scanning && <ActivityIndicator color={theme.background} />}
            <ThemedText type="smallBold" style={{ color: theme.background }}>
              {scanning ? 'Menghentikan…' : 'Cari perangkat'}
            </ThemedText>
          </Pressable>
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, paddingHorizontal: Spacing.three },
  header: { gap: Spacing.one, paddingVertical: Spacing.three },
  errorBox: { padding: Spacing.three, borderRadius: Spacing.two, marginBottom: Spacing.two },
  errorText: { color: '#e5484d' },
  list: { flex: 1 },
  listContent: { gap: Spacing.two, paddingVertical: Spacing.two },
  empty: { textAlign: 'center', paddingVertical: Spacing.five },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.three,
    borderRadius: Spacing.two,
    gap: Spacing.two,
  },
  deviceInfo: { flex: 1, gap: Spacing.half },
  footer: { gap: Spacing.two, paddingVertical: Spacing.three },
  primaryButton: {
    flexDirection: 'row',
    gap: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
  },
  secondaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
    borderWidth: 1,
  },
  pressed: { opacity: 0.6 },
});
