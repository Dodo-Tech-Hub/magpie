import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { ltr } from '@/strings/direction';
import { useDirection, useTexts } from '@/strings';
import { useTheme, type Colors } from '@/theme/theme';
import { TOUCH_TARGET } from '@/ui/layout';

// The code a device sign-in waits on, with Copy and Cancel. Used on the account cards and on Pick (spec 020, research R7).
type Props = { title?: string; code: { role: 'old' | 'new'; code: string; showHint: boolean; seconds: number }; onCancel?: () => void };

export function SignInCodeBox({ title, code, onCancel }: Props) {
  const { colors } = useTheme();
  const strings = useTexts();
  const rtl = useDirection() === 'rtl';
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.flex}>
      {!!title && <Text style={styles.title}>{title}</Text>}
      <Text style={styles.code} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={strings.codeLabel(code.code)}>
        {rtl ? ltr(code.code) : code.code}
      </Text>
      {code.showHint && <Text style={styles.hint}>{strings.signInCodeHint(code.role)}</Text>}
      <Text style={styles.hint}>{code.seconds ? strings.browserCountdown(code.seconds) : strings.waitingForYou}</Text>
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
    code: { writingDirection: 'ltr', fontSize: 32, fontWeight: '600', letterSpacing: 2, color: c.text, marginTop: 8 },
    buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
    button: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, padding: 8, minHeight: TOUCH_TARGET, minWidth: TOUCH_TARGET, borderWidth: 1, borderColor: c.border, borderRadius: 8 },
    buttonText: { flexShrink: 1, fontSize: 13, color: c.text },
  });
