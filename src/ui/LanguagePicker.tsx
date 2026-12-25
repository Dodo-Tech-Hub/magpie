import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LANGUAGES, useTexts } from '@/strings';
import { useLanguage } from '@/strings/LanguageProvider';
import { useTheme } from '@/theme/theme';
import { TOUCH_TARGET } from '@/ui/layout';

export function LanguagePicker() {
  const { choice, setChoice } = useLanguage();
  const { colors } = useTheme();
  const strings = useTexts();
  const [open, setOpen] = useState(false);
  const options = [{ code: 'auto', name: strings.auto }, ...LANGUAGES];
  const selected = options.find((option) => option.code === choice)!.name;

  return (
    <View>
      <View style={styles.heading}>
        <Ionicons name="language-outline" size={16} color={colors.muted} />
        <Text style={{ color: colors.muted, fontSize: 13 }}>{strings.language}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${strings.language}: ${selected}`}
        accessibilityState={{ expanded: open }}
        style={[styles.row, styles.button, { borderColor: colors.border }]}
        onPress={() => setOpen(!open)}
      >
        <Text style={[styles.name, { color: colors.text }]}>{selected}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.text} />
      </Pressable>
      {open && (
        <View accessibilityRole="radiogroup" accessibilityLabel={strings.language}>
          {options.map(({ code, name }) => (
            <Pressable
              key={code}
              accessibilityRole="radio"
              accessibilityLabel={name}
              accessibilityState={{ checked: code === choice }}
              style={styles.row}
              onPress={() => {
                setChoice(code);
                setOpen(false);
              }}
            >
              <Text style={[styles.name, { color: colors.text }]}>{name}</Text>
              {code === choice && <Ionicons name="checkmark" size={18} color={colors.primary} />}
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: TOUCH_TARGET, padding: 10 },
  button: { borderWidth: 1, borderRadius: 8 },
  name: { flex: 1, fontSize: 14 },
});
