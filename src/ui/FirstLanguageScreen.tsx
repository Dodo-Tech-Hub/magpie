import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DirectionalIcon } from '@/ui/DirectionalIcon';
import { LANGUAGES, useDirection, useTexts } from '@/strings';
import { useLanguage } from '@/strings/LanguageProvider';
import { useTheme } from '@/theme/theme';
import { layout, TOUCH_TARGET } from '@/ui/layout';

export function FirstLanguageScreen() {
  const { colors } = useTheme();
  const { setChoice } = useLanguage();
  const strings = useTexts();
  const direction = useDirection();
  const options = [{ code: 'auto', name: strings.auto }, ...LANGUAGES];

  return (
    <ScrollView testID="language-screen" style={[layout.column, { direction }]} contentContainerStyle={styles.content}>
      <Ionicons name="language-outline" size={40} color={colors.primary} />
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{strings.chooseLanguage}</Text>
      <Text style={[styles.subtitle, { color: colors.muted }]}>{strings.changeLanguageLater}</Text>
      {options.map(({ code, name }) => (
        <Pressable
          key={code}
          accessibilityRole="button"
          accessibilityLabel={name}
          accessibilityHint={code === 'auto' ? strings.followPhone : undefined}
          onPress={() => setChoice(code)}
          style={({ pressed }) => [styles.row, { borderColor: colors.border, backgroundColor: pressed ? colors.primarySoft : colors.background }]}
        >
          <View style={styles.label}>
            <Text style={[styles.name, { color: colors.text }]}>{name}</Text>
            {code === 'auto' && <Text style={{ color: colors.muted }}>{strings.followPhone}</Text>}
          </View>
          <DirectionalIcon name="chevron-forward" size={20} color={colors.muted} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontSize: 28, fontWeight: '600' },
  subtitle: { fontSize: 16, marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: TOUCH_TARGET, padding: 16, borderWidth: 1, borderRadius: 12, gap: 12 },
  label: { flex: 1, gap: 4 },
  name: { fontSize: 18, fontWeight: '500' },
});
