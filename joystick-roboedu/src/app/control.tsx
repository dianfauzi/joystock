import { useRouter } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { JoystickPad } from '@/components/joystick-pad';
import { LampControl } from '@/components/lamp-control';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useBle } from '@/ble/use-ble';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export default function ControlScreen() {
  const router = useRouter();
  const theme = useTheme();
  const {
    status,
    connectedName,
    telemetry,
    sendJoystick,
    sendStop,
    setLamp,
    disconnectDevice,
  } = useBle();

  // Kunci landscape selama di layar ini; kembalikan portrait saat keluar.
  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    };
  }, []);

  // Kembali ke scan bila koneksi putus.
  useEffect(() => {
    if (status !== 'connected') {
      router.replace('/');
    }
  }, [status, router]);

  // Failsafe: STOP saat app ke background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') sendStop();
    });
    return () => sub.remove();
  }, [sendStop]);

  const handleDisconnect = async () => {
    await disconnectDevice();
    router.replace('/');
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        {/* Header status */}
        <View style={styles.header}>
          <View style={styles.statusRow}>
            <View style={[styles.dot, { backgroundColor: '#30a46c' }]} />
            <ThemedText type="smallBold">{connectedName ?? 'Terhubung'}</ThemedText>
            {telemetry?.battery != null && (
              <ThemedText type="small" themeColor="textSecondary">
                🔋 {telemetry.battery}%
              </ThemedText>
            )}
          </View>
          <Pressable
            onPress={handleDisconnect}
            style={({ pressed }) => [
              styles.disconnectBtn,
              { borderColor: theme.backgroundSelected },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="small" style={{ color: '#e5484d' }}>
              Putuskan
            </ThemedText>
          </Pressable>
        </View>

        {/* Area kontrol */}
        <View style={styles.controls}>
          <View style={styles.joystickArea}>
            <JoystickPad onChange={sendJoystick} onRelease={sendStop} />
            <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
              Geser untuk menggerakkan · lepas untuk berhenti
            </ThemedText>
          </View>

          <View style={styles.rightPanel}>
            <LampControl label="Lampu" onToggle={setLamp} />
          </View>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, paddingHorizontal: Spacing.four },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.two,
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  dot: { width: 10, height: 10, borderRadius: 5 },
  disconnectBtn: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.two,
    borderWidth: 1,
  },
  controls: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  joystickArea: { alignItems: 'center', gap: Spacing.three },
  hint: { textAlign: 'center' },
  rightPanel: { alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  pressed: { opacity: 0.6 },
});
