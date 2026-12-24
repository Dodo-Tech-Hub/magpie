import React from 'react';
import { render, screen } from '@testing-library/react-native';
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
