import React, { useMemo } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { cancelReminder } from '@/reminders/reminder';
import { PLATFORMS } from '@/platforms/platforms';
import { useApp } from '@/state/AppState';
import { deleteAll, listUnfinished } from '@/store/progressStore';
import { useTexts } from '@/strings';
import { PRIVACY_POLICY_URL } from '@/strings/names';
import { useLanguage } from '@/strings/LanguageProvider';
import { LanguagePicker } from '@/ui/LanguagePicker';
import { AccessNote } from '@/ui/AccessNote';
import { useTheme, type Colors, type ThemeChoice } from '@/theme/theme';
import { MAX_CONTENT_WIDTH, TOUCH_TARGET } from '@/ui/layout';

type Icon = keyof typeof Ionicons.glyphMap;

const CHOICES: { choice: ThemeChoice; label: 'light' | 'dark' | 'auto'; icon: Icon }[] = [
  { choice: 'light', label: 'light', icon: 'sunny-outline' },
  { choice: 'dark', label: 'dark', icon: 'moon-outline' },
  { choice: 'system', label: 'auto', icon: 'phone-portrait-outline' },
];

// Each option is one stacked block, so a future option is one more block.
export function SettingsView() {
  const { dispatch } = useApp();
  const { colors, choice, setChoice, resetChoice } = useTheme();
  const { resetChoice: resetLanguage } = useLanguage();
  const strings = useTexts();
  const { width, fontScale } = useWindowDimensions();
  const stackChoices = Math.min(width, MAX_CONTENT_WIDTH) / fontScale < 260;
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const removeAll = () =>
    Alert.alert(strings.deleteAll, strings.deleteAllAsk, [
      { text: strings.cancel, style: 'cancel' },
      {
        text: strings.deleteProgress,
        style: 'destructive',
        onPress: async () => {
          for (const p of await listUnfinished()) await cancelReminder(p.id);
          await deleteAll();
          for (const p of PLATFORMS) await p.driver.signOut();
          resetChoice();
          resetLanguage();
          dispatch({ type: 'reset' });
        },
      },
    ]);

  return (
    <ScrollView>
      <Text style={styles.heading}>{strings.settings}</Text>
      <View style={styles.block}>
        <Text style={styles.label}>{strings.look}</Text>
        <View style={[styles.choices, stackChoices && styles.stacked]} accessibilityRole="radiogroup">
          {CHOICES.map((c) => {
            const on = c.choice === choice;
            const color = on ? colors.onPrimary : colors.text;
            return (
              <Pressable
                key={c.choice}
                style={[styles.choice, stackChoices && styles.fullWidth, on && styles.chosen]}
                accessibilityRole="radio"
                accessibilityLabel={strings[c.label]}
                accessibilityState={{ checked: on }}
                onPress={() => setChoice(c.choice)}
              >
                <Ionicons name={c.icon} size={18} color={color} />
                <Text style={[styles.choiceText, { color }]}>{strings[c.label]}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={styles.block}>
        <LanguagePicker />
      </View>
      <View style={styles.block}>
        <Pressable
          style={styles.deleteAll}
          accessibilityRole="button"
          accessibilityLabel={strings.deleteAll}
          onPress={removeAll}
        >
          <Ionicons name="trash-outline" size={18} color={colors.danger} />
          <Text style={styles.deleteText}>{strings.deleteAll}</Text>
        </Pressable>
      </View>
      <View style={styles.block}>
        <Pressable
          style={styles.deleteAll}
          accessibilityRole="link"
          accessibilityLabel={strings.privacyPolicy}
          onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
        >
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.text} />
          <Text style={styles.linkText}>{strings.privacyPolicy}</Text>
        </Pressable>
      </View>
      {PLATFORMS.filter((p) => p.ready && p.driver.removeAccessUrl).map((p) => (
        <View key={p.id} style={styles.block}>
          <AccessNote driver={p.driver} />
        </View>
      ))}
      <View style={styles.block}>
        {PLATFORMS.filter((p) => p.ready).map((p) => (
          <Text key={p.id} style={styles.notice}>
            {p.driver.words.notAffiliated}
          </Text>
        ))}
      </View>
    </ScrollView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    heading: { fontSize: 18, fontWeight: '500', color: c.text, padding: 14 },
    block: { padding: 14, borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border },
    label: { fontSize: 13, color: c.muted, marginBottom: 8 },
    stacked: { flexDirection: 'column' },
    fullWidth: { flex: 0 },
    choices: { flexDirection: 'row', gap: 8 },
    choice: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: TOUCH_TARGET, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: c.border },
    chosen: { backgroundColor: c.primary, borderColor: c.primary },
    choiceText: { flexShrink: 1, fontSize: 14 },
    deleteAll: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: TOUCH_TARGET },
    notice: { fontSize: 13, color: c.muted },
    deleteText: { flexShrink: 1, color: c.danger, fontSize: 14 },
    linkText: { flexShrink: 1, color: c.text, fontSize: 14 },
  });
