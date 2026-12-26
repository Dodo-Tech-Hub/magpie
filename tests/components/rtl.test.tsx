import '../arabicTrial';
import React from 'react';
import { Alert, StyleSheet } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import App from '../../App';
import { AppStateProvider, initialState } from '@/state/AppState';
import { ThemeProvider } from '@/theme/theme';
import { PickStep } from '@/ui/PickStep';
import { getSetting, setSetting } from '@/store/progressStore';
import * as strings from '@/strings';
import { ar } from '@/strings/ar';
import { en } from '@/strings/en';
import { useLocales } from '../mocks/expoLocalization';
import { GoogleSignin } from '../mocks/googleSignin';
import { answerAlert, ch, listMock, nextSignIn, renderApp, resetWorld, subMock } from './helpers';
import { setWindow } from './window';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => jest.requireActual('./window').mockWindow,
}));
jest.mock('@/api/youtube', () => ({
  ...jest.requireActual('@/api/youtube'),
  listMySubscriptions: jest.fn(),
  subscribe: jest.fn(),
}));
jest.mock('@expo/vector-icons', () => ({
  Ionicons: ({ name, style }: { name: string; style?: object }) =>
    jest.requireActual('react').createElement(jest.requireActual('react-native').View, { testID: `icon-${name}`, style }),
}));

const arabic = 'العربية';
const phone = (languageCode: 'ar' | 'he' | 'en') => {
  const region = { ar: 'EG', he: 'IL', en: 'GB' };
  useLocales.mockReturnValue([{ languageCode, languageScriptCode: null, languageRegionCode: region[languageCode] }]);
};
const press = (label: string) => fireEvent.press(screen.getByLabelText(label));
const direction = () => StyleSheet.flatten(screen.getByTestId('root').props.style).direction;

beforeEach(async () => {
  await resetWorld();
  strings.setLanguage('en');
  setWindow(360);
  phone('ar');
});
afterEach(() => jest.restoreAllMocks());

function expectIcon(name: string, mirrored: boolean) {
  for (const icon of screen.getAllByTestId(`icon-${name}`)) {
    const transform = StyleSheet.flatten(icon.props.style)?.transform;
    if (mirrored) expect(transform).toContainEqual({ scaleX: -1 });
    else expect(transform ?? []).not.toContainEqual({ scaleX: -1 });
  }
}

it.each([
  ['ar', 'English', 'en', en.settings, 'ltr', 360],
  ['en', arabic, 'ar', ar.settings, 'rtl', 360],
  ['he', en.auto, 'auto', en.settings, 'ltr', 700],
  ['ar', ar.auto, 'auto', ar.settings, 'rtl', 700],
] as const)('opens on a %s phone, chooses %s and reopens with the saved direction', async (locale, name, code, settings, layout, width) => {
  setWindow(width);
  phone(locale);
  await setSetting('languageChoice', 'pending');
  const directions = jest.spyOn(strings, 'useDirection');
  const texts = jest.spyOn(strings, 'useTexts');
  await render(<App />);
  const first = await screen.findByTestId('language-screen');
  expect(directions.mock.results[0].value).toBe(locale === 'ar' ? 'rtl' : 'ltr');
  expect(texts.mock.results[0].value.chooseLanguage).toBe(locale === 'ar' ? ar.chooseLanguage : en.chooseLanguage);
  expect(StyleSheet.flatten(first.props.style).direction).toBe(locale === 'ar' ? 'rtl' : 'ltr');
  expect(screen.getByText(locale === 'ar' ? ar.chooseLanguage : en.chooseLanguage)).toBeTruthy();
  expectIcon('chevron-forward', locale === 'ar');
  expect(screen.queryByTestId('root')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name }));
  expect(await screen.findByLabelText(settings)).toBeTruthy();
  expect(direction()).toBe(layout);
  expect(await getSetting('languageChoice')).toBe(code);
  await screen.unmount();
  strings.setLanguage(layout === 'rtl' ? 'en' : 'ar');
  directions.mockClear();
  texts.mockClear();
  await render(<App />);
  await screen.findByTestId('root');
  expect(directions.mock.results[0].value).toBe(layout);
  expect(texts.mock.results[0].value.settings).toBe(settings);
  expect(direction()).toBe(layout);
  expect(screen.getByLabelText(settings)).toBeTruthy();
});

it('returns to Arabic Auto after deleting a manual English choice', async () => {
  await setSetting('languageChoice', 'en');
  await render(<App />);
  await fireEvent.press(await screen.findByLabelText(en.settings));
  expect(direction()).toBe('ltr');
  answerAlert(jest.spyOn(Alert, 'alert'), en.deleteProgress);
  await press(en.deleteAll);
  await screen.findByLabelText(ar.settings);
  expect(direction()).toBe('rtl');
  expect(await getSetting('languageChoice')).toBeNull();
});

it.each([320, 360, 599, 600, 700, 839, 840])('inherits RTL across Home, Settings and a complete move at %i points', async (width) => {
  setWindow(width);
  await render(<App />);
  await screen.findByLabelText(ar.settings);
  expect(direction()).toBe('rtl');
  expect(screen.getByLabelText(ar.aboutLimits('YouTube'))).toHaveStyle({ end: 0 });
  expect(StyleSheet.flatten(screen.getByTestId('logo-youtube', { includeHiddenElements: true }).props.style).transform).toBeUndefined();
  expectIcon('settings-outline', false);
  await press(ar.settings);
  expectIcon('arrow-back', true);
  expectIcon('open-outline', true);
  expectIcon('chevron-down', false);
  expect(screen.getAllByRole('radio').map((r) => r.props.accessibilityLabel)).toEqual([ar.light, ar.dark, ar.auto]);
  await press(ar.back);
  await press('YouTube');
  const tabs = screen.getAllByRole('tab');
  expect(tabs[0].parent).toHaveStyle({ flexDirection: 'row' });
  expect(tabs.map((tab) => tab.props.accessibilityLabel)).toEqual([ar.stepFrom, ar.stepPick, ar.stepTo]);
  expectIcon('logo-google', false);
  if (width === 840) {
    const panes = screen.getByTestId('panes');
    expect(panes).toHaveStyle({ flexDirection: 'row' });
    expect(panes.children[0]).toHaveStyle({ borderEndWidth: StyleSheet.hairlineWidth });
    expect(panes.children[1]).toBe(screen.getByTestId('pane-pick'));
    expect(screen.getByTestId('pane-to')).toBeTruthy();
  } else {
    expect(screen.queryByTestId('panes')).toBeNull();
  }
  listMock.mockResolvedValueOnce([ch('a', 'Alpha'), ch('b', 'Beta')]).mockResolvedValueOnce([]);
  nextSignIn('old');
  await press(ar.signInFor(ar.youtube.signIn, ar.oldTitle));
  expect(await screen.findByLabelText('Alpha')).toHaveStyle({ flexDirection: 'row' });
  expectIcon('list-outline', true);
  expectIcon('arrow-forward', true);
  expectIcon('checkbox', false);
  expect(screen.getByLabelText(ar.youtube.searchPlaceholder)).toHaveStyle({ textAlign: 'right' });
  await fireEvent.press(screen.getByRole('tab', { name: ar.stepTo }));
  nextSignIn('new');
  await press(ar.signInFor(ar.youtube.signIn, ar.newTitle));
  await fireEvent.press(await screen.findByLabelText(ar.youtube.moveButton(2, { channel: 2 })));
  expect(await screen.findByText(ar.summary({ moved: 2, alreadyThere: 0, couldntMove: 0, waiting: 0 }))).toBeTruthy();
  expectIcon('checkmark', false);
});

async function chooseArabic() {
  await press(en.settings);
  await press('Language: Auto');
  await fireEvent.press(screen.getByRole('radio', { name: arabic }));
  expect(direction()).toBe('rtl');
  await press(ar.back);
}

it('keeps both username drafts when Settings changes direction', async () => {
  phone('en');
  setWindow(840);
  await render(<App />);
  await fireEvent.press(await screen.findByLabelText('Bluesky'));
  await fireEvent.changeText(screen.getByLabelText(en.bluesky.handleLabel!), 'old.example.com');
  await fireEvent.changeText(screen.getByLabelText(en.bluesky.newHandleLabel!), 'new@example.com');
  await chooseArabic();
  expectIcon('log-in-outline', true);
  expect(screen.getByLabelText(ar.bluesky.handleLabel!)).toHaveDisplayValue('old.example.com');
  expect(screen.getByLabelText(ar.bluesky.newHandleLabel!)).toHaveDisplayValue('new@example.com');
});

it.each(['Settings', 'Auto'])('preserves picks and search through two %s direction changes during a held add', async (mode) => {
  phone('en');
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  subMock.mockImplementation(async (_token: string, id: string) => {
    if (id === 'b') await gate;
    return { kind: 'moved' };
  });
  listMock.mockResolvedValueOnce([ch('a', 'Alpha'), ch('b', 'Beta'), ch('c', 'Gamma'), ch('d', 'Delta')]).mockResolvedValueOnce([]);
  await renderApp();
  nextSignIn('old');
  await press(en.signInFor(en.youtube.signIn, en.oldTitle));
  await fireEvent.press(await screen.findByLabelText('Delta'));
  await fireEvent.press(screen.getByRole('tab', { name: en.stepTo }));
  nextSignIn('new');
  await press(en.signInFor(en.youtube.signIn, en.newTitle));
  await fireEvent.press(await screen.findByLabelText('Move 3 channels'));
  await waitFor(() => expect(subMock).toHaveBeenCalledTimes(2));
  await fireEvent.changeText(screen.getByLabelText(en.youtube.searchPlaceholder), 'ta');
  if (mode === 'Settings') await chooseArabic();
  else {
    phone('ar');
    await screen.rerender(<App />);
  }
  expect(direction()).toBe('rtl');
  expect(screen.getByRole('tab', { name: ar.stepPick, selected: true })).toBeTruthy();
  expect(screen.getByLabelText(ar.youtube.searchPlaceholder)).toHaveDisplayValue('ta');
  expect(screen.getByLabelText('Delta')).not.toBeChecked();
  expect(screen.getByLabelText('Beta')).toBeChecked();
  if (mode === 'Settings') {
    await press(ar.settings);
    await press(`${ar.language}: ${arabic}`);
    await fireEvent.press(screen.getByRole('radio', { name: 'English' }));
    await press(en.back);
  } else {
    phone('en');
    await screen.rerender(<App />);
  }
  expect(direction()).toBe('ltr');
  expect(screen.getByRole('tab', { name: en.stepPick, selected: true })).toBeTruthy();
  expect(screen.getByLabelText(en.youtube.searchPlaceholder)).toHaveDisplayValue('ta');
  expect(subMock).toHaveBeenCalledTimes(2);
  release();
  expect(await screen.findByText('3 moved')).toBeTruthy();
  expect(subMock.mock.calls.map(([, id]) => id)).toEqual(['a', 'b', 'c']);
  expect(GoogleSignin.signIn).toHaveBeenCalledTimes(2);
});

it('gives search and the section heading full rows with large text in a narrow Arabic pane', async () => {
  setWindow(320, 740, 1.3);
  strings.setLanguage('ar');
  const oldAccount = { id: 'old', name: 'Lina', handle: 'lina.example', photoUrl: null };
  const items = ['person', 'mute'].map((kind) => ({
    kind, itemId: kind, title: 'Test ' + kind, thumbnailUrl: null, data: null, picked: true, status: 'waiting' as const, work: null, reason: null,
  }));
  await render(
    <ThemeProvider>
      <AppStateProvider initial={{ ...initialState, platform: 'bluesky', oldAccount, items }}>
        <PickStep />
      </AppStateProvider>
    </ThemeProvider>,
  );
  const input = await screen.findByLabelText(ar.bluesky.searchPlaceholder);
  expect(input.parent).toHaveStyle({ width: '100%' });
  const heading = screen.getByRole('button', { name: ar.kinds.mute + ', 1' });
  expect(heading).toHaveStyle({ width: '100%' });
  expect(heading.parent).toHaveStyle({ flexWrap: 'wrap' });
  expect(screen.getByLabelText(ar.allowKind(ar.kinds.mute))).toBeTruthy();
  expect(screen.getByLabelText(ar.allOfKind(ar.kinds.mute))).toBeTruthy();
});

it.each([...strings.LANGUAGES, { code: 'ar', texts: ar }])('preserves search labels and stacks appearance choices at large text sizes in $code', async ({ code, texts }) => {
  setWindow(320, 640, 3.57);
  await setSetting('languageChoice', code);
  listMock.mockResolvedValueOnce([ch('a', 'Atlas + أطلس')]);
  await renderApp();
  nextSignIn('old');
  await press(texts.signInFor(texts.youtube.signIn, texts.oldTitle));
  const input = await screen.findByLabelText(texts.youtube.searchPlaceholder);
  expect(screen.getByText(texts.youtube.searchPlaceholder)).toBeTruthy();
  expect(input.parent).toHaveStyle({ width: '100%' });
  expect(screen.getByLabelText(texts.reload)).toBeEnabled();
  expect(screen.getByLabelText(texts.youtube.moveButton(1, { channel: 1 }))).toBeEnabled();
  await press(texts.settings);
  const choices = screen.getByRole('radio', { name: texts.light }).parent;
  expect(choices).toHaveStyle({ flexDirection: 'column' });
  setWindow(700, 840, 1);
  await screen.rerender(<App />);
  expect(screen.getByRole('radio', { name: texts.light }).parent).toHaveStyle({ flexDirection: 'row' });
  await press(texts.back);
  await fireEvent.changeText(screen.getByLabelText(texts.youtube.searchPlaceholder), 'Atlas');
  expect(screen.queryByText(texts.youtube.searchPlaceholder)).toBeNull();
});
