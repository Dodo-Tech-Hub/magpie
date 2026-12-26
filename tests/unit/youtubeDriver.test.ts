import { youtubeDriver } from '@/platforms/youtubeDriver';
import { nextQuotaReset } from '@/move/quotaReset';
import { ApiError, subscribe, listMySubscriptions } from '@/api/youtube';
import { listMyPlaylists, listPlaylistVideos } from '@/api/youtubePlaylists';
import { DriverError } from '@/platforms/driver';
import { getAccessToken, signIn, signedInAccountId, signOut } from '@/auth/google';
import { en } from '@/strings/en';
import type { StoredItem } from '@/store/progressStore';

jest.mock('@/api/youtube', () => ({
  ...jest.requireActual('@/api/youtube'),
  subscribe: jest.fn(),
  listMySubscriptions: jest.fn(),
}));
jest.mock('@/auth/google', () => ({
  getAccessToken: jest.fn(),
  signIn: jest.fn(),
  signOut: jest.fn(),
  signedInAccountId: jest.fn(),
}));

const sub = subscribe as jest.Mock;
const list = listMySubscriptions as jest.Mock;
const token = getAccessToken as jest.Mock;
const lists = listMyPlaylists as jest.Mock;
const videos = listPlaylistVideos as jest.Mock;

const item: StoredItem = {
  itemId: 'UC1',
  kind: 'channel',
  title: 'One',
  thumbnailUrl: null,
  data: null,
  picked: true,
  status: 'waiting',
  reason: null,
  work: null,
};

beforeEach(() => {
  jest.clearAllMocks();
  token.mockImplementation(async (stale?: string) => (stale ? 'fresh' : 'tok1'));
});

describe('add', () => {
  it.each([['moved'], ['retry']])('passes %s through', async (kind) => {
    sub.mockResolvedValue({ kind });
    expect(await youtubeDriver.add(item, [item])).toEqual({ kind });
  });

  it('maps couldnt_move to an empty reason', async () => {
    sub.mockResolvedValue({ kind: 'couldnt_move' });
    expect(await youtubeDriver.add(item, [item])).toEqual({ kind: 'couldnt_move', reason: [] });
  });

  it('refreshes the token once after a 401 and tries again', async () => {
    sub.mockResolvedValueOnce({ kind: 'auth' }).mockResolvedValueOnce({ kind: 'moved' });
    expect(await youtubeDriver.add(item, [item])).toEqual({ kind: 'moved' });
    expect(token).toHaveBeenLastCalledWith('tok1');
    expect(sub.mock.calls[1][0]).toBe('fresh');
  });

  it('answers auth when the 401 repeats', async () => {
    sub.mockResolvedValue({ kind: 'auth' });
    expect(await youtubeDriver.add(item, [item])).toEqual({ kind: 'auth' });
    expect(sub).toHaveBeenCalledTimes(2);
  });

  it('turns the daily limit into later at the next quota reset', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-15T12:00:00Z'));
    sub.mockResolvedValue({ kind: 'tomorrow' });
    expect(await youtubeDriver.add(item, [item])).toEqual({
      kind: 'later',
      resumeAt: nextQuotaReset(new Date()).getTime(),
    });
    jest.useRealTimers();
  });
});

describe('reading and signing in', () => {
  it('lists the old account as channels with no data', async () => {
    list.mockResolvedValue([{ channelId: 'UC1', title: 'One', thumbnailUrl: 'u' }]);
    expect(await youtubeDriver.listOld()).toEqual({
      items: [{ itemId: 'UC1', kind: 'channel', title: 'One', thumbnailUrl: 'u', data: null }],
      missing: [],
    });
  });

  it('turns a failed read into a driver error', async () => {
    list.mockRejectedValue(new ApiError('retry'));
    await expect(youtubeDriver.listOld()).rejects.toEqual(new DriverError('retry'));
    list.mockRejectedValue(new ApiError('tomorrow'));
    await expect(youtubeDriver.listOld()).rejects.toEqual(new DriverError('later'));
  });

  it('checks the new account by the channels it follows', async () => {
    list.mockResolvedValue([{ channelId: 'UC1', title: 'One', thumbnailUrl: null }]);
    expect(await youtubeDriver.checkNew([item], ['channel'])).toEqual(['UC1']);
  });

  it('signs in with the email as the handle', async () => {
    (signIn as jest.Mock).mockResolvedValue({
      ok: true,
      account: { id: 'g1', email: 'a@b.com', name: 'A', photoUrl: null },
    });
    expect(await youtubeDriver.signIn('old', [], jest.fn())).toEqual({
      ok: true,
      account: { id: 'g1', handle: 'a@b.com', name: 'A', photoUrl: null },
    });
  });

  it('passes a failed sign-in through', async () => {
    (signIn as jest.Mock).mockResolvedValue({ ok: false, reason: 'cancelled' });
    expect(await youtubeDriver.signIn('new', [], jest.fn())).toEqual({ ok: false, reason: 'cancelled' });
  });

  it('can act only as the signed-in Google account', async () => {
    (signedInAccountId as jest.Mock).mockReturnValue('g1');
    expect(await youtubeDriver.canAct('new', 'g1')).toBe(true);
    expect(await youtubeDriver.canAct('new', 'g2')).toBe(false);
  });

  it('signs out through Google', async () => {
    await youtubeDriver.signOut();
    expect(signOut).toHaveBeenCalled();
  });
});

describe('playlists', () => {
  const info = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    title: `T-${id}`,
    description: `D-${id}`,
    privacy: 'unlisted',
    thumbnailUrl: 'https://i.ytimg.com/x.jpg',
    ...extra,
  });

  beforeEach(() => {
    list.mockResolvedValue([{ channelId: 'UC1', title: 'One', thumbnailUrl: 'u' }]);
    lists.mockResolvedValue([]);
    videos.mockResolvedValue({ videoIds: ['v1', 'v2'], dead: 1 });
  });

  it('lists the old playlists after the channels, with the snapshot of the videos in data', async () => {
    lists.mockResolvedValue([info('PL1')]);
    const { items, missing } = await youtubeDriver.listOld();
    expect(missing).toEqual([]);
    expect(items.map((i) => [i.itemId, i.kind, i.title, i.thumbnailUrl])).toEqual([
      ['UC1', 'channel', 'One', 'u'],
      ['playlist:PL1', 'playlist', 'T-PL1', 'https://i.ytimg.com/x.jpg'],
    ]);
    expect(JSON.parse(items[1].data!)).toEqual({ description: 'D-PL1', privacy: 'unlisted', videoIds: ['v1', 'v2'], dead: 1 });
    expect(videos).toHaveBeenCalledWith('tok1', 'PL1');
  });

  it.each([[null], ['weird'], ['public']])('saves privacy %s as private unless it is public, unlisted, or private', async (privacy) => {
    lists.mockResolvedValue([info('PL1', { privacy })]);
    const { items } = await youtubeDriver.listOld();
    expect(JSON.parse(items[1].data!).privacy).toBe(privacy === 'public' ? 'public' : 'private');
  });

  it('returns a playlist whose videos cannot be read with no data, lists it as partial, and does not mark the kind missing (spec 020)', async () => {
    lists.mockResolvedValue([info('PL1'), info('PL2')]);
    videos.mockRejectedValueOnce(new ApiError('retry')).mockResolvedValueOnce({ videoIds: ['v9'], dead: 0 });
    const { items, missing, partial } = await youtubeDriver.listOld();
    expect(items.map((i) => [i.itemId, i.title, i.thumbnailUrl, i.data === null])).toEqual([
      ['UC1', 'One', 'u', true],
      ['playlist:PL1', 'T-PL1', 'https://i.ytimg.com/x.jpg', true],
      ['playlist:PL2', 'T-PL2', 'https://i.ytimg.com/x.jpg', false],
    ]);
    expect(partial).toEqual(['playlist:PL1']);
    expect(missing).toEqual([]);
  });

  // Spec 020, SC-006: one playlist at a time was too slow.
  it('reads the videos of 10 playlists at a time and keeps the playlist order', async () => {
    lists.mockResolvedValue(Array.from({ length: 24 }, (_, i) => info(`PL${i}`)));
    let running = 0;
    let most = 0;
    videos.mockImplementation(async (_token: string, id: string) => {
      most = Math.max(most, ++running);
      // Earlier playlists answer later, so the order cannot come from the answers.
      await new Promise((resolve) => setTimeout(resolve, 24 - Number(id.slice(2))));
      running -= 1;
      return { videoIds: [id], dead: 0 };
    });
    const { items } = await youtubeDriver.listOld();
    expect(most).toBe(10);
    expect(items.slice(1).map((i) => JSON.parse(i.data!).videoIds[0])).toEqual(Array.from({ length: 24 }, (_, i) => `PL${i}`));
  });

  it('is a one-account platform (spec 020)', () => {
    expect(youtubeDriver.oneAccount).toBe(true);
  });

  it('leaves out every playlist and says so when the playlist list cannot be read, and still returns the channels', async () => {
    lists.mockRejectedValue(new ApiError('retry'));
    const { items, missing } = await youtubeDriver.listOld();
    expect(items.map((i) => i.itemId)).toEqual(['UC1']);
    expect(missing).toEqual(['playlist']);
  });

  it('still fails when the channels cannot be read', async () => {
    list.mockRejectedValue(new ApiError('retry'));
    await expect(youtubeDriver.listOld()).rejects.toEqual(new DriverError('retry'));
  });

  it('never calls a playlist "already there"', async () => {
    list.mockResolvedValue([]);
    lists.mockResolvedValue([info('PL1')]);
    expect(await youtubeDriver.checkNew([], ['channel', 'playlist'])).toEqual([]);
  });

  it('shows the number of videos on a playlist row, and nothing on a channel row', () => {
    const pl = (data: object, extra: Partial<StoredItem> = {}): StoredItem => ({
      ...item,
      itemId: 'playlist:PL1',
      kind: 'playlist',
      data: JSON.stringify({ description: '', privacy: 'private', videoIds: ['a', 'b', 'c'], dead: 1, ...data }),
      ...extra,
    });
    expect(youtubeDriver.rowNote!(item)).toBeNull();
    expect(youtubeDriver.rowNote!(pl({}))).toBe('4 videos');
    expect(youtubeDriver.rowNote!(pl({ videoIds: [], dead: 1 }))).toBe('1 video');
    expect(youtubeDriver.rowNote!(pl({}, { data: 'broken' }))).toBeNull();
  });
});

describe('shape', () => {
  it('has channels and playlists, full access, and today\'s words', async () => {
    expect(youtubeDriver.kinds).toEqual([
      { id: 'channel', heading: 'Channels' },
      { id: 'playlist', heading: 'Playlists', startUnpicked: true },
    ]);
    expect(await youtubeDriver.granted()).toEqual(['channel', 'playlist']);
    expect(youtubeDriver.words).toMatchObject(en.youtube);
    expect(en.youtube.later).toBe('Tomorrow');
    expect(en.youtube.signIn).toBe('Sign in with Google');
    expect(youtubeDriver.pace).toBeUndefined();
    expect(youtubeDriver.removeAccessUrl).toBe('https://myaccount.google.com/connections');
  });
});
