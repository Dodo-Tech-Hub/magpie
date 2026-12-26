import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DirectionalIcon } from '@/ui/DirectionalIcon';
import { useApp, type State, type Step } from '@/state/AppState';
import { useDirection, useTexts, type Texts } from '@/strings';
import { useTheme, type Colors } from '@/theme/theme';
import { layout, TOUCH_TARGET, useTwoPane } from '@/ui/layout';

type Icon = keyof typeof Ionicons.glyphMap;
type StepState = keyof Texts['stepStates'];

const STEPS: { step: Step; label: 'stepFrom' | 'stepPick' | 'stepTo'; icon: Icon }[] = [
  { step: 'from', label: 'stepFrom', icon: 'person-outline' },
  { step: 'pick', label: 'stepPick', icon: 'list-outline' },
  { step: 'to', label: 'stepTo', icon: 'person-add-outline' },
];

// Current wins over done and locked so the user always sees where they are.
// While Settings is open no step is current.
function stateOf(step: Step, s: State): StepState {
  if (s.step === step && !s.settingsOpen) return 'current';
  if (step === 'from') return s.oldAccount ? 'done' : 'notStarted';
  if (step === 'to') return s.newAccount ? 'done' : 'notStarted';
  if (!s.oldAccount) return 'locked';
  return s.moveState === 'done' ? 'done' : 'notStarted';
}

export function TopBar() {
  const { state, dispatch } = useApp();
  const { colors } = useTheme();
  const strings = useTexts();
  const rtl = useDirection() === 'rtl';
  const styles = useMemo(() => makeStyles(colors), [colors]);
  // As wide as the two panes below it, when they show.
  const wide = useTwoPane() && !state.settingsOpen;
  return (
    <View style={styles.bar}>
      <View style={[wide ? layout.panes : layout.column, styles.row]} testID="bar-content">
        <Pressable
          style={styles.gear}
          accessibilityRole="button"
          accessibilityLabel={strings.home}
          onPress={() => dispatch({ type: 'goHome' })}
        >
          <Ionicons name="home-outline" size={24} color={colors.text} />
        </Pressable>
        <View style={styles.tabs} accessibilityRole="tablist">
          {STEPS.map(({ step, label, icon }) => {
            const st = stateOf(step, state);
            const current = st === 'current';
            const locked = step === 'pick' && !state.oldAccount;
            const shown: Icon = locked ? 'lock-closed-outline' : st === 'done' ? 'checkmark-circle' : icon;
            const color = current ? colors.primary : st === 'done' ? colors.success : colors.muted;
            return (
              <Pressable
                key={step}
                style={[styles.step, current && styles.current]}
                accessibilityRole="tab"
                accessibilityLabel={strings[label]}
                accessibilityValue={{ text: strings.stepStates[st] }}
                accessibilityState={{ selected: current }}
                onPress={() => dispatch({ type: 'setStep', step })}
              >
                <DirectionalIcon name={shown} size={22} color={color} />
                <Text style={[styles.label, { color }, current && styles.labelCurrent]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={rtl ? 1.6 : undefined}>
                  {strings[label]}
                </Text>
              </Pressable>
            );
          })}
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
    row: { flex: 0, flexDirection: 'row' },
    tabs: { flex: 1, flexDirection: 'row' },
    step: { flex: 1, alignItems: 'center', paddingVertical: 10, minHeight: TOUCH_TARGET, borderBottomWidth: 2, borderColor: 'transparent' },
    current: { borderColor: c.primary },
    label: { maxWidth: '95%', fontSize: 12, marginTop: 2 },
    labelCurrent: { fontWeight: '500' },
    gear: { width: 52, minHeight: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
  });
