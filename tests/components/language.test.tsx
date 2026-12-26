import React from 'react';
import { Alert } from 'react-native';
import { getSetting } from '@/store/progressStore';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import App from '../../App';
import { useLocales } from '../mocks/expoLocalization';
import { getAllScheduledNotificationsAsync } from '../mocks/expoNotifications';
import { setWindow } from './window';
import { ch, listMock, nextSignIn, renderApp, resetWorld, subMock } from './helpers';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => require('./window').mockWindow,
}));
jest.mock('@/api/youtube', () => ({
  ...jest.requireActual('@/api/youtube'),
  listMySubscriptions: jest.fn(),
  subscribe: jest.fn(),
}));

beforeEach(async () => {
  await resetWorld();
  setWindow(400);
  useLocales.mockReturnValue([{ languageCode: 'en', languageScriptCode: null, languageRegionCode: 'GB' }]);
});

it('follows the first supported phone language on launch and when it changes', async () => {
  const english = useLocales();
  useLocales.mockReturnValue([
    { languageCode: 'de', languageScriptCode: null, languageRegionCode: 'DE' },
    { languageCode: 'vi', languageScriptCode: null, languageRegionCode: 'VN' },
    ...english,
  ]);
  await render(<App />);
  expect(await screen.findByLabelText('Cài đặt')).toBeTruthy();

  expect(getAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
  useLocales.mockReturnValue(english);
  await screen.rerender(<App />);
  expect(await screen.findByLabelText('Settings')).toBeTruthy();
  expect(getAllScheduledNotificationsAsync).toHaveBeenCalledTimes(2);
});

it('switches in Settings, remembers the choice and resets to Auto after deletion', async () => {
  await render(<App />);
  await fireEvent.press(await screen.findByLabelText('Settings'));
  await fireEvent.press(screen.getByLabelText('Language: Auto'));
  await fireEvent.press(screen.getByRole('radio', { name: 'Tiếng Việt' }));
  expect(screen.getByLabelText('Ngôn ngữ: Tiếng Việt').props.accessibilityState.expanded).toBe(false);
  expect(await getSetting('languageChoice')).toBe('vi');
  await screen.unmount();

  await render(<App />);
  await fireEvent.press(await screen.findByLabelText('Cài đặt'));
  await fireEvent.press(screen.getByLabelText('Ngôn ngữ: Tiếng Việt'));
  expect(screen.getByRole('radio', { name: 'Tiếng Việt' }).props.accessibilityState.checked).toBe(true);
  await fireEvent.press(screen.getByRole('radio', { name: 'English' }));
  useLocales.mockReturnValue([{ languageCode: 'vi', languageScriptCode: null, languageRegionCode: 'VN' }]);
  await screen.rerender(<App />);
  expect(screen.getByLabelText('Language: English')).toBeTruthy();

  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) =>
    buttons?.find((button) => button.style === 'destructive')?.onPress?.(),
  );
  await fireEvent.press(screen.getByLabelText('Delete Magpie data on this device'));
  await fireEvent.press(await screen.findByLabelText('Cài đặt'));
  expect(screen.getByLabelText('Ngôn ngữ: Tự động')).toBeTruthy();
  expect(await getSetting('languageChoice')).toBeNull();
});

it('keeps a running move going, and adds nothing twice', async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  subMock.mockImplementation(async (_t: string, id: string) => {
    if (id === 'b') await gate;
    return { kind: 'moved' };
  });
  listMock.mockResolvedValueOnce([ch('a', 'Alpha'), ch('b', 'Beta'), ch('c', 'Gamma')]).mockResolvedValueOnce([]);
  await renderApp();
  nextSignIn('old');
  await fireEvent.press(screen.getByLabelText('Sign in with Google: Old account'));
  await screen.findByLabelText('Alpha');
  await fireEvent.press(screen.getByRole('tab', { name: 'To' }));
  nextSignIn('new');
  await fireEvent.press(screen.getByLabelText('Sign in with Google: New account'));
  await fireEvent.press(await screen.findByLabelText('Move 3 channels'));
  await waitFor(() => expect(subMock).toHaveBeenCalledTimes(2));
  await fireEvent.press(screen.getByLabelText('Settings'));
  await fireEvent.press(screen.getByLabelText('Language: Auto'));
  await fireEvent.press(screen.getByRole('radio', { name: 'Tiếng Việt' }));
  await fireEvent.press(screen.getByLabelText('Quay lại'));
  expect(await screen.findByText('Đã chuyển')).toBeTruthy();
  release();
  expect(await screen.findByText('Đã chuyển 3')).toBeTruthy();
  expect(subMock.mock.calls.map(([, id]) => id)).toEqual(['a', 'b', 'c']);
});

it.each([320, 400, 700])('can select a language at width %i with large text', async (width) => {
  setWindow(width, 800, 2);
  await render(<App />);
  await fireEvent.press(await screen.findByLabelText('Settings'));
  await fireEvent.press(screen.getByLabelText('Language: Auto'));
  await fireEvent.press(screen.getByRole('radio', { name: 'Tiếng Việt' }));
  expect(screen.getByLabelText('Ngôn ngữ: Tiếng Việt')).toBeTruthy();
});

it('clears a previous-language notice without leaving the destination step', async () => {
  listMock.mockResolvedValueOnce([ch('a', 'Alpha')]);
  await renderApp();
  nextSignIn('old');
  await fireEvent.press(screen.getByLabelText('Sign in with Google: Old account'));
  await screen.findByLabelText('Alpha');
  await fireEvent.press(screen.getByRole('tab', { name: 'To' }));
  nextSignIn('old');
  await fireEvent.press(screen.getByLabelText('Sign in with Google: New account'));
  const notice = 'This is your old account. Pick a different one.';
  await screen.findByText(notice);
  useLocales.mockReturnValue([{ languageCode: 'vi', languageScriptCode: null, languageRegionCode: 'VN' }]);
  await screen.rerender(<App />);
  expect(screen.queryByText(notice)).toBeNull();
  expect(screen.getByRole('tab', { name: 'Mới' }).props.accessibilityState.selected).toBe(true);
});
