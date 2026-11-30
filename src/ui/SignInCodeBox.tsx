import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { codeLabel, strings } from '@/strings';
import { useTheme, type Colors } from '@/theme/theme';
import { TOUCH_TARGET } from '@/ui/layout';

// The code a device sign-in waits on, with Copy and Cancel. Used on the account cards and on Pick (spec 020, research R7).
type Props = { title?: string; code: { code: string; hint: string | null }; onCancel?: () => void };

export function SignInCodeBox({ title, code, onCancel }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.flex}>
      {!!title && <Text style={styles.title}>{title}</Text>}
      <Text style={styles.code} accessibilityLabel={codeLabel(code.code)}>
        {code.code}
      </Text>
      {code.hint && <Text style={styles.hint}>{code.hint}</Text>}
      <Text style={styles.hint}>{strings.waitingForYou}</Text>
      <View style={styles.buttons}>
        <Pressable
          style={styles.button}
          accessibilityRole="button"
          accessibilityLabel={strings.copyCode}
          onPress={() => void Clipboard.setStringAsync(code.code)}
        >
          <Ionicons name="copy-outline" size={18} color={colors.text} />
          <Text style={styles.buttonText}>{strings.copyCode}</Text>
        </Pressable>
        <Pressable style={styles.button} accessibilityRole="button" accessibilityLabel={strings.cancel} onPress={onCancel}>
          <Ionicons name="close-outline" size={18} color={colors.text} />
          <Text style={styles.buttonText}>{strings.cancel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    flex: { flex: 1 },
    title: { fontSize: 15, fontWeight: '500', color: c.text },
    hint: { fontSize: 13, color: c.muted, marginTop: 2 },
    code: { fontSize: 32, fontWeight: '600', letterSpacing: 2, color: c.text, marginTop: 8 },
    buttons: { flexDirection: 'row', gap: 8, marginTop: 10 },
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, padding: 8, minHeight: TOUCH_TARGET, minWidth: TOUCH_TARGET, borderWidth: 1, borderColor: c.border, borderRadius: 8 },
    buttonText: { fontSize: 13, color: c.text },
  });
