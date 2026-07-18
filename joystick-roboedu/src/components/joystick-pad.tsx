import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useTheme } from '@/hooks/use-theme';

type JoystickPadProps = {
  /** Diameter area dasar joystick (px). */
  size?: number;
  /** Diameter knob (px). */
  knobSize?: number;
  /** Deadzone di tengah sebagai fraksi radius (0..1). */
  deadzone?: number;
  /** Dipanggil dengan nilai axis -100..100 (y positif = maju). */
  onChange: (x: number, y: number) => void;
  /** Dipanggil saat jari dilepas (kirim STOP). */
  onRelease: () => void;
};

export function JoystickPad({
  size = 220,
  knobSize = 88,
  deadzone = 0.08,
  onChange,
  onRelease,
}: JoystickPadProps) {
  const theme = useTheme();
  const maxRadius = (size - knobSize) / 2;

  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  // Nilai integer terakhir yang dikirim, untuk menekan panggilan berulang.
  const lastX = useSharedValue(0);
  const lastY = useSharedValue(0);

  const emit = (x: number, y: number) => {
    onChange(x, y);
  };

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      'worklet';
      let dx = e.translationX;
      let dy = e.translationY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > maxRadius) {
        const k = maxRadius / dist;
        dx *= k;
        dy *= k;
      }
      tx.value = dx;
      ty.value = dy;

      // Normalisasi + deadzone.
      let nx = dx / maxRadius;
      let ny = -dy / maxRadius; // layar y ke bawah → maju = ke atas
      const mag = Math.sqrt(nx * nx + ny * ny);
      if (mag < deadzone) {
        nx = 0;
        ny = 0;
      }
      const ix = Math.round(nx * 100);
      const iy = Math.round(ny * 100);
      if (ix !== lastX.value || iy !== lastY.value) {
        lastX.value = ix;
        lastY.value = iy;
        runOnJS(emit)(ix, iy);
      }
    })
    .onFinalize(() => {
      'worklet';
      tx.value = withSpring(0, { damping: 15, stiffness: 200 });
      ty.value = withSpring(0, { damping: 15, stiffness: 200 });
      lastX.value = 0;
      lastY.value = 0;
      runOnJS(onRelease)();
    });

  const knobStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <View
        style={[
          styles.base,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: theme.backgroundElement,
            borderColor: theme.backgroundSelected,
          },
        ]}>
        <Animated.View
          style={[
            styles.knob,
            {
              width: knobSize,
              height: knobSize,
              borderRadius: knobSize / 2,
              backgroundColor: theme.text,
            },
            knobStyle,
          ]}
        />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  knob: {
    opacity: 0.9,
  },
});
