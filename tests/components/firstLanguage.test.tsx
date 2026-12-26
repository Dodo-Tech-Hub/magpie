import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import App from '../../App';
import { closeStore, getSetting } from '@/store/progressStore';
import { useLocales } from '../mocks/expoLocalization';

jest.unmock('@/store/migrate');

beforeEach(async () => {
  await closeStore();
  useLocales.mockReturnValue([{ languageCode: 'vi', languageRegionCode: 'VN', languageScriptCode: null }]);
});

it.each([
  ['English', 'en', 'Settings'],
  ['Tiếng Việt', 'vi', 'Cài đặt'],
  ['Español', 'es', 'Ajustes'],
  ['Français', 'fr', 'Paramètres'],
  ['Português (Brasil)', 'pt', 'Configurações'],
  ['हिन्दी', 'hi', 'सेटिंग्स'],
  ['繁體中文', 'zh-Hant', '設定'],
  ['العربية', 'ar', 'الإعدادات'],
  ['Tự động', 'auto', 'Cài đặt'],
])('offers %s before Home and skips selection on reopen', async (name, code, settings) => {
  await render(<App />);
  expect(await screen.findByText('Chọn ngôn ngữ')).toBeTruthy();
  expect(screen.queryByTestId('root')).toBeNull();
  await screen.unmount();
  await render(<App />);
  await fireEvent.press(await screen.findByRole('button', { name }));
  expect(await screen.findByLabelText(settings)).toBeTruthy();
  expect(await getSetting('languageChoice')).toBe(code);
  await screen.unmount();
  await render(<App />);
  expect(await screen.findByLabelText(settings)).toBeTruthy();
});
