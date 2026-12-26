import React, { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTexts } from '@/strings';
import { useTheme, type Colors } from '@/theme/theme';
import { TOUCH_TARGET } from '@/ui/layout';

// The Reload button of Pick (spec 020, contracts/reload-ui.md). busy: a reload is running.
type Props = { busy: boolean; disabled: boolean; hint: string; onPress: () => void };

export function ReloadButton({ busy, disabled, hint, onPress }: Props) {
  const { colors } = useTheme();
  const strings = useTexts();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const label = busy ? strings.reloading : strings.reload;
  const off = busy || disabled;
  return (
    <Pressable
      style={[styles.button, off && styles.off]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
    >
      {busy ? <ActivityIndicator size="small" color={colors.text} /> : <Ionicons name="refresh" size={18} color={colors.text} />}
      <Text style={styles.text} adjustsFontSizeToFit>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    button: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10, minHeight: TOUCH_TARGET, minWidth: TOUCH_TARGET, borderWidth: 1, borderColor: c.border, borderRadius: 8 },
    text: { maxHeight: 52, flexShrink: 1, fontSize: 14, color: c.text },
    off: { opacity: 0.5 },
  });
