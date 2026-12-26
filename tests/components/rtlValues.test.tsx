import '../arabicTrial';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { listMyPlaylists, makePlaylist } from '@/api/youtubePlaylists';
import { blueskyDriver } from '@/platforms/blueskyDriver';
import { copyPlaylist } from '@/platforms/youtubePlaylist';
import { AppStateProvider } from '@/state/AppState';
import { closeStore, type StoredItem } from '@/store/progressStore';
import { setLanguage } from '@/strings';
import { ar } from '@/strings/ar';
import { ThemeProvider } from '@/theme/theme';
import { AccountCard } from '@/ui/AccountCard';
import { ItemRow } from '@/ui/ItemRow';
import { SignInCodeBox } from '@/ui/SignInCodeBox';
import { setStringAsync } from '../mocks/expoClipboard';

jest.mock('@/api/youtubePlaylists');
jest.mock('@/auth/google', () => ({ getAccessToken: async () => 'token' }));

beforeEach(() => setLanguage('ar'));
afterEach(async () => {
  setLanguage('en');
  await closeStore();
});

it('displays the isolated sign-in code and copies exactly the original', async () => {
  await render(<ThemeProvider><SignInCodeBox code={{ role: 'new', code: 'ABC-123', showHint: true }} /></ThemeProvider>);
  expect(await screen.findByText('\u2066ABC-123\u2069')).toHaveProp('accessibilityLabel', ar.codeLabel('ABC-123'));
  await fireEvent.press(screen.getByLabelText(ar.copyCode));
  expect(setStringAsync).toHaveBeenCalledWith('ABC-123');
});

it('rejects direction controls alone and submits the cleaned username', async () => {
  const signIn = jest.fn();
  await render(
    <ThemeProvider>
      <AppStateProvider>
        <AccountCard role="old" title={ar.oldTitle} words={blueskyDriver.words} hint={ar.bluesky.oldHint} account={null} onSignIn={signIn} handleInput />
      </AppStateProvider>
    </ThemeProvider>,
  );
  const input = await screen.findByLabelText(ar.bluesky.handleLabel!);
  const button = screen.getByLabelText(ar.signInFor(ar.bluesky.signIn, ar.oldTitle));
  expect(input).toHaveStyle({ textAlign: 'right' });
  await fireEvent.changeText(input, '\u200f\u202e');
  expect(button).toBeDisabled();
  await fireEvent.changeText(input, '\u2066old.\u200ebsky.social\u2069');
  expect(input).toHaveDisplayValue('old.bsky.social');
  await fireEvent.press(button);
  expect(signIn).toHaveBeenCalledWith('old.bsky.social');
});

it('renders the playlist title and sends it to the platform without inserting display controls', async () => {
  const title = 'أغانٍ (Music) 2026';
  const item: StoredItem = {
    itemId: 'playlist:one', title, kind: 'playlist', status: 'waiting', picked: true, thumbnailUrl: null, reason: null, work: null,
    data: JSON.stringify({ description: '', privacy: 'private', videoIds: [], dead: 0 }),
  };
  await render(<ThemeProvider><ItemRow item={item} height={68} laterLabel={ar.youtube.later} onToggle={jest.fn()} /></ThemeProvider>);
  expect(await screen.findByText(title)).toHaveStyle({ writingDirection: 'auto' });
  expect(screen.getByText('أ')).toBeTruthy();
  jest.mocked(listMyPlaylists).mockResolvedValueOnce([]);
  jest.mocked(makePlaylist).mockResolvedValueOnce({ kind: 'ok', id: 'copy' });
  expect(await copyPlaylist(item, jest.fn())).toEqual({ kind: 'moved' });
  expect(makePlaylist).toHaveBeenCalledWith('token', expect.objectContaining({ title }));
});
