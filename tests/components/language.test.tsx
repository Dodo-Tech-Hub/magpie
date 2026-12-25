import React from 'react';
import { Alert } from 'react-native';
import { getSetting } from '@/store/progressStore';
import { fireEvent, render, screen } from '@testing-library/react-native';
import App from '../../App';
import { useLocales } from '../mocks/expoLocalization';

it('follows the first supported phone language on launch and when it changes', async () => {
  const english = useLocales();
  useLocales.mockReturnValue([
    { languageCode: 'de', languageScriptCode: null, languageRegionCode: 'DE' },
    { languageCode: 'vi', languageScriptCode: null, languageRegionCode: 'VN' },
    ...english,
  ]);
  await render(<App />);
  expect(await screen.findByLabelText('Cài đặt')).toBeTruthy();

  useLocales.mockReturnValue(english);
  await screen.rerender(<App />);
  expect(await screen.findByLabelText('Settings')).toBeTruthy();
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
  await fireEvent.press(screen.getByLabelText('Delete all my data'));
  await fireEvent.press(await screen.findByLabelText('Cài đặt'));
  expect(screen.getByLabelText('Ngôn ngữ: Tự động')).toBeTruthy();
  expect(await getSetting('languageChoice')).toBeNull();
});
