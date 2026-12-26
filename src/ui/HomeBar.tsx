import React, { useMemo } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { DirectionalIcon } from '@/ui/DirectionalIcon';
import { useApp } from '@/state/AppState';
import { useTexts } from '@/strings';
import { APP_NAME } from '@/strings/names';
import { useTheme, type Colors } from '@/theme/theme';
import { layout } from '@/ui/layout';

// Top bar for Home: the app icon, and the gear (or a back arrow while Settings is open).
export function HomeBar() {
  const { state, dispatch } = useApp();
  const { colors, look } = useTheme();
  const strings = useTexts();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.bar}>
      <View style={[layout.column, styles.row]} testID="bar-content">
        <View style={styles.title} accessible accessibilityRole="header" accessibilityLabel={APP_NAME}>
          <Image
            source={require('../../assets/android-icon-monochrome.png')}
            style={[styles.icon, { tintColor: look === 'dark' ? '#fff' : '#000' }]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        </View>
        <Pressable
          style={styles.gear}
          accessibilityRole="button"
          accessibilityLabel={state.settingsOpen ? strings.back : strings.settings}
          onPress={() => dispatch({ type: state.settingsOpen ? 'closeSettings' : 'openSettings' })}
        >
          <DirectionalIcon name={state.settingsOpen ? 'arrow-back' : 'settings-outline'} size={24} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    bar: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.border },
    // flex 0 cancels the column's flex 1, so the bar keeps its own height.
    row: { flex: 0, flexDirection: 'row', alignItems: 'center' },
    title: { flex: 1, paddingHorizontal: 16, alignItems: 'flex-start' },
    icon: { width: 100, height: 100, margin: -10 },
    gear: { width: 52, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  });
