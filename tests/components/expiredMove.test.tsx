import React from 'react';
import * as Notifications from 'expo-notifications';
import { render, screen, waitFor } from '@testing-library/react-native';
import App from '../../App';
import { getItems, getOrCreateProgress, initStore, saveItems, setStatus } from '@/store/progressStore';
import { NEW, OLD, resetWorld } from './helpers';
import { setWindow } from './window';

jest.mock('@/api/youtube', () => ({
  ...jest.requireActual('@/api/youtube'),
  listMySubscriptions: jest.fn(),
  subscribe: jest.fn(),
}));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => require('./window').mockWindow,
}));

const DAY = 24 * 3_600_000;
const NOTE = 'A move older than 30 days was deleted. Start it again. Items already moved show as already there.';
const acct = (u: typeof OLD) => ({ id: u.id, handle: u.email, name: u.name, photoUrl: u.photo });

// A YouTube move started this many days ago, with two channels.
async function seedAgo(days: number) {
  await initStore();
  const spy = jest.spyOn(Date, 'now').mockReturnValue(Date.now() - days * DAY);
  try {
    const pid = await getOrCreateProgress('youtube', acct(OLD), acct(NEW));
    await saveItems(pid, ['a', 'b'].map((id) => ({ itemId: id, kind: 'channel', title: id, thumbnailUrl: null, data: null })));
    return pid;
  } finally {
    spy.mockRestore();
  }
}

beforeEach(async () => {
  await resetWorld();
  setWindow(400, 800, 2);
});

describe('saved moves older than 30 days', () => {
  it.each([
    ['Compact', 320],
    ['Medium', 700],
  ])('an unfinished one is deleted, its reminder cancelled, and Home says so (%s)', async (_size, width) => {
    setWindow(width, 800, 2);
    const pid = await seedAgo(31);
    await render(<App />);
    expect(await screen.findByText(NOTE)).toBeTruthy();
    expect(screen.queryByText(/left/i)).toBeNull();
    expect(await getItems(pid)).toEqual([]);
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(`progress-${pid}`);
  });

  it('a finished one is deleted with no note', async () => {
    const pid = await seedAgo(31);
    for (const id of ['a', 'b']) await setStatus(pid, id, 'moved');
    await render(<App />);
    await screen.findByText('Automatic');
    await waitFor(async () => expect(await getItems(pid)).toEqual([]));
    expect(screen.queryByText(NOTE)).toBeNull();
  });

  it('a newer one stays, with no note', async () => {
    const pid = await seedAgo(29);
    await render(<App />);
    await screen.findByText('Automatic');
    await waitFor(async () => expect(await getItems(pid)).toHaveLength(2));
    expect(screen.queryByText(NOTE)).toBeNull();
  });
});
