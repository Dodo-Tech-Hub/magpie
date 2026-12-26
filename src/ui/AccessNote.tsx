import React, { useMemo } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { DirectionalIcon } from '@/ui/DirectionalIcon';
import type { Driver } from '@/platforms/driver';
import { useTexts } from '@/strings';
import { useTheme, type Colors } from '@/theme/theme';
import { TOUCH_TARGET } from '@/ui/layout';

export function AccessNote({ driver }: { driver: Driver }) {
  const { colors } = useTheme();
  useTexts(); // driver.words follows the language, so redraw when it changes
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { accessNote, accessButton } = driver.words;
  const url = driver.removeAccessUrl;
  if (!accessNote && !(url && accessButton)) return null;
  return (
    <View style={styles.box}>
      {accessNote && <Text style={styles.text}>{accessNote}</Text>}
      {url && accessButton && (
        <Pressable
          style={styles.button}
          accessibilityRole="button"
          accessibilityLabel={accessButton}
          onPress={() => void Linking.openURL(url)}
        >
          <DirectionalIcon name="open-outline" size={18} color={colors.text} />
          <Text style={styles.buttonText}>{accessButton}</Text>
        </Pressable>
      )}
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    box: { paddingHorizontal: 14, paddingVertical: 8, gap: 8 },
    text: { fontSize: 13, color: c.muted },
    button: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', padding: 8, minHeight: TOUCH_TARGET, borderWidth: 1, borderColor: c.border, borderRadius: 8 },
    buttonText: { flexShrink: 1, fontSize: 13, color: c.text },
  });
