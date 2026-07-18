import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type LampControlProps = {
  /** Channel lampu (untuk robot dengan >1 lampu). */
  channel?: number;
  label?: string;
  /** Kirim perintah lampu. */
  onToggle: (on: boolean, channel: number) => void;
};

export function LampControl({ channel = 0, label = 'Lampu', onToggle }: LampControlProps) {
  const theme = useTheme();
  const [on, setOn] = useState(false);

  const toggle = () => {
    const next = !on;
    setOn(next); // optimistic
    onToggle(next, channel);
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  return (
    <Pressable onPress={toggle} style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView
        style={[
          styles.button,
          {
            backgroundColor: on ? '#f5a623' : theme.backgroundElement,
            borderColor: on ? '#f5a623' : theme.backgroundSelected,
          },
        ]}>
        <ThemedText type="smallBold" style={{ color: on ? '#1a1a1a' : theme.text }}>
          {on ? '💡' : '🔌'} {label}
        </ThemedText>
        <ThemedText type="small" style={{ color: on ? '#1a1a1a' : theme.textSecondary }}>
          {on ? 'NYALA' : 'MATI'}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 120,
    alignItems: 'center',
    gap: Spacing.half,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.four,
    borderRadius: Spacing.two,
    borderWidth: 2,
  },
  pressed: { opacity: 0.7 },
});
