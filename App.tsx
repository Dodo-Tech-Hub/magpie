import React, { useEffect } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { initReminders, onReminderTapped } from '@/reminders/reminder';
import { AppStateProvider, useApp } from '@/state/AppState';
import { refreshReminders } from '@/state/refreshReminders';
import { useDirection, useTexts } from '@/strings';
import { openProgress } from '@/state/flows';
import { initStore } from '@/store/progressStore';
import { FirstLanguageScreen } from '@/ui/FirstLanguageScreen';
import { LanguageProvider, useLanguage } from '@/strings/LanguageProvider';
import { ThemeProvider, useTheme } from '@/theme/theme';
import { FlowView } from '@/ui/FlowView';
import { HomeBar } from '@/ui/HomeBar';
import { HomeView } from '@/ui/HomeView';
import { layout } from '@/ui/layout';
import { TopBar } from '@/ui/TopBar';
import { SettingsView } from '@/ui/SettingsView';

function Screen() {
  const { state, dispatch } = useApp();
  const { colors } = useTheme();
  const strings = useTexts();
  const direction = useDirection();
  const previous = React.useRef(strings);
  useEffect(() => {
    if (previous.current !== strings) dispatch({ type: 'languageChanged' });
    previous.current = strings;
    void refreshReminders();
  }, [strings, dispatch]);
  // Tapping a reminder opens that progress. Unknown IDs are ignored (constitution III.8).
  useEffect(() => onReminderTapped((id) => void openProgress(dispatch, id)), [dispatch]);
  // Android back: close Settings, else go Home, else let the system handle it (FR-010).
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (state.settingsOpen) dispatch({ type: 'closeSettings' });
      else if (state.platform !== null) dispatch({ type: 'goHome' });
      else return false;
      return true;
    });
    return () => sub.remove();
  }, [state.settingsOpen, state.platform, dispatch]);
  return (
    <View style={[styles.flex, { backgroundColor: colors.background, direction }]} testID="root">
      {state.platform === null ? <HomeBar /> : <TopBar />}
      {state.platform !== null && !state.settingsOpen ? (
        <FlowView />
      ) : (
        <View style={layout.column} testID="body">
          {state.settingsOpen ? <SettingsView /> : <HomeView />}
        </View>
      )}
    </View>
  );
}

function Shell() {
  const { colors, look } = useTheme();
  const { choice } = useLanguage();
  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]}>
      <StatusBar style={look === 'dark' ? 'light' : 'dark'} />
      {choice === 'pending' ? <FirstLanguageScreen /> : <Screen />}
    </SafeAreaView>
  );
}

export default function App() {
  useEffect(() => {
    void initStore();
    initReminders();
  }, []);
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AppStateProvider>
          <Shell />
        </AppStateProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
