import { ApiError } from '@/api/youtube';
import { addVideo, listMyPlaylists, makePlaylist } from '@/api/youtubePlaylists';
import { nextQuotaReset } from '@/move/quotaReset';
import { getAccessToken } from '@/auth/google';
import { copyPlaylist } from '@/platforms/youtubePlaylist';
import type { StoredItem } from '@/store/progressStore';

jest.mock('@/api/youtube', () => jest.requireActual('@/api/youtube'));
jest.mock('@/api/youtubePlaylists');
jest.mock('@/auth/google', () => ({ getAccessToken: jest.fn() }));

const make = makePlaylist as jest.Mock;
const add = addVideo as jest.Mock;
const list = listMyPlaylists as jest.Mock;
const token = getAccessToken as jest.Mock;

const data = (videoIds: string[], extra: Record<string, unknown> = {}) =>
  JSON.stringify({ description: 'My songs', privacy: 'unlisted', videoIds, dead: 0, ...extra });
const playlist = (videoIds: string[], extra: Record<string, unknown> = {}, work: string | null = null): StoredItem => ({
  itemId: 'playlist:PL1',
  kind: 'playlist',
  title: 'Music',
  thumbnailUrl: null,
  data: data(videoIds, extra),
  work,
  picked: true,
  status: 'waiting',
  reason: null,
});

// What the driver was told to save, in order, and every call in order (to check what comes before what).
let saved: Record<string, unknown>[];
let log: string[];
const save = jest.fn(async (w: string) => {
  saved.push(JSON.parse(w));
  log.push(`save ${w}`);
});
const ids = (n: number) => Array.from({ length: n }, (_, i) => `v${i + 1}`);

beforeEach(() => {
  jest.resetAllMocks();
  saved = [];
  log = [];
  save.mockImplementation(async (w: string) => {
    saved.push(JSON.parse(w));
    log.push(`save ${w}`);
  });
  token.mockImplementation(async (stale?: string) => (stale ? 'fresh' : 'tok1'));
  list.mockResolvedValue([]);
  make.mockImplementation(async () => {
    log.push('make');
    return { kind: 'ok', id: 'NEW1' };
  });
  add.mockImplementation(async (_t: string, _pl: string, v: string) => {
    log.push(`add ${v}`);
    return { kind: 'ok' };
  });
});

describe('copyPlaylist: one pass', () => {
  it('makes the playlist once with the old description and privacy, then adds the videos in old order', async () => {
    expect(await copyPlaylist(playlist(ids(5)), save)).toEqual({ kind: 'moved' });
    expect(make).toHaveBeenCalledTimes(1);
    expect(make).toHaveBeenCalledWith('tok1', { title: 'Music', description: 'My songs', privacy: 'unlisted' });
    expect(add.mock.calls.map((c) => [c[0], c[1], c[2]])).toEqual(
      ids(5).map((v) => ['tok1', 'NEW1', v]),
    );
  });

  it('adds a video that is in the old playlist twice, twice', async () => {
    await copyPlaylist(playlist(['v1', 'v2', 'v1']), save);
    expect(add.mock.calls.map((c) => c[2])).toEqual(['v1', 'v2', 'v1']);
  });

  it('saves the planned name before making the playlist, the copy right after, and the count after each video', async () => {
    await copyPlaylist(playlist(ids(2)), save);
    expect(saved).toEqual([
      { name: 'Music', done: 0, skipped: 0 },
      { name: 'Music', copyId: 'NEW1', done: 0, skipped: 0 },
      { name: 'Music', copyId: 'NEW1', done: 1, skipped: 0 },
      { name: 'Music', copyId: 'NEW1', done: 2, skipped: 0 },
    ]);
    expect(log.indexOf('make')).toBe(1);
    expect(log[0]).toMatch(/^save /);
    expect(log[2]).toMatch(/^save .*"copyId":"NEW1"/);
    expect(log[3]).toBe('add v1');
  });

  it('makes an empty playlist and moves it with no add', async () => {
    expect(await copyPlaylist(playlist([]), save)).toEqual({ kind: 'moved' });
    expect(make).toHaveBeenCalledTimes(1);
    expect(add).not.toHaveBeenCalled();
    expect(saved.at(-1)).toMatchObject({ copyId: 'NEW1', done: 0 });
  });

  it('refuses a snapshot it cannot read without any call to YouTube', async () => {
    const bad = { ...playlist([]), data: 'not json' };
    expect(await copyPlaylist(bad, save)).toEqual({
      kind: 'couldnt_move',
      reason: [{ key: 'youtubePlaylistRefused' }],
    });
    expect(make).not.toHaveBeenCalled();
  });
});

// What the last save left on the item, as the next Continue would read it.
const resume = (videoIds: string[], extra: Record<string, unknown> = {}) => playlist(videoIds, extra, JSON.stringify(saved.at(-1)));

describe('copyPlaylist: stops and Continue', () => {
  it('turns the daily limit after 10 videos into later and saves where it stopped', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-15T12:00:00Z'));
    let n = 0;
    add.mockImplementation(async () => ({ kind: ++n > 10 ? 'tomorrow' : 'ok' }));
    expect(await copyPlaylist(playlist(ids(30)), save)).toEqual({
      kind: 'later',
      resumeAt: nextQuotaReset(new Date()).getTime(),
    });
    jest.useRealTimers();
    expect(saved.at(-1)).toEqual({ name: 'Music', copyId: 'NEW1', done: 10, skipped: 0 });
  });

  it('goes on in the same copy with the next video, makes no second playlist, and ends with every video once', async () => {
    let n = 0;
    add.mockImplementation(async (_t: string, _pl: string, v: string) => {
      if (++n > 10 && n <= 11) return { kind: 'tomorrow' };
      log.push(`add ${v}`);
      return { kind: 'ok' };
    });
    await copyPlaylist(playlist(ids(30)), save);
    const next = resume(ids(30));
    make.mockClear();
    log.length = 0;
    expect(await copyPlaylist(next, save)).toEqual({ kind: 'moved' });
    expect(make).not.toHaveBeenCalled();
    expect(log.filter((l) => l.startsWith('add'))).toEqual(ids(30).slice(10).map((v) => `add ${v}`));
    expect(saved.at(-1)).toMatchObject({ done: 30, skipped: 0 });
  });

  it.each([
    ['retry', 1],
    ['auth', 2],
  ])('stops on %s and goes on from the saved count', async (kind, times) => {
    // Three videos are added. The 4th answers `kind`, twice for auth (one fresh token is tried first).
    let n = 0;
    add.mockImplementation(async () => ({ kind: (n += 1) > 3 && n <= 3 + times ? kind : 'ok' }));
    expect(await copyPlaylist(playlist(ids(8)), save)).toEqual({ kind });
    expect(saved.at(-1)).toMatchObject({ copyId: 'NEW1', done: 3 });
    const next = resume(ids(8));
    add.mockReset();
    make.mockClear();
    add.mockResolvedValue({ kind: 'ok' });
    expect(await copyPlaylist(next, save)).toEqual({ kind: 'moved' });
    expect(make).not.toHaveBeenCalled();
    expect(add.mock.calls.map((c) => c[2])).toEqual(ids(8).slice(3));
  });

  it('uses the playlist it finds on the new account by the saved name when the app stopped before saving the copy', async () => {
    list.mockResolvedValue([{ id: 'OTHER', title: 'Jazz' }, { id: 'MADE', title: 'Music' }]);
    expect(await copyPlaylist(playlist(ids(2), {}, JSON.stringify({ name: 'Music', done: 0, skipped: 0 })), save)).toEqual({ kind: 'moved' });
    expect(make).not.toHaveBeenCalled();
    expect(add.mock.calls.map((c) => [c[1], c[2]])).toEqual([['MADE', 'v1'], ['MADE', 'v2']]);
    expect(saved[0]).toEqual({ name: 'Music', copyId: 'MADE', done: 0, skipped: 0 });
  });

  it('makes the copy when the saved name is not on the new account', async () => {
    list.mockResolvedValue([{ id: 'OTHER', title: 'Jazz' }]);
    await copyPlaylist(playlist(ids(1), {}, JSON.stringify({ name: 'Music', done: 0, skipped: 0 })), save);
    expect(make).toHaveBeenCalledTimes(1);
  });

  it('stops without a second copy when the names cannot be read', async () => {
    list.mockRejectedValue(new ApiError('retry'));
    expect(await copyPlaylist(playlist(ids(1), {}, JSON.stringify({ name: 'Music', done: 0, skipped: 0 })), save)).toEqual({ kind: 'retry' });
    expect(make).not.toHaveBeenCalled();
  });

  it('makes a new copy and starts again from the first video when the copy was deleted, once', async () => {
    let n = 0;
    add.mockImplementation(async (_t: string, pl: string, v: string) => {
      n += 1;
      if (pl === 'NEW1' && n > 3) return { kind: 'not_found' };
      log.push(`add ${pl} ${v}`);
      return { kind: 'ok' };
    });
    let made = 0;
    make.mockImplementation(async () => ({ kind: 'ok', id: `NEW${++made}` }));
    // 3 videos go into NEW1, then it is gone.
    expect(await copyPlaylist(playlist(ids(5)), save)).toEqual({ kind: 'moved' });
    expect(make).toHaveBeenCalledTimes(2);
    expect(log.filter((l) => l.startsWith('add NEW2'))).toEqual(ids(5).map((v) => `add NEW2 ${v}`));
    expect(saved).toContainEqual({ name: 'Music', done: 0, skipped: 0 });
    expect(saved.at(-1)).toEqual({ name: 'Music', copyId: 'NEW2', done: 5, skipped: 0 });
  });

  it('gives up on the playlist when the new copy is also gone', async () => {
    add.mockResolvedValue({ kind: 'not_found' });
    expect(await copyPlaylist(playlist(ids(3)), save)).toEqual({
      kind: 'couldnt_move',
      reason: [{ key: 'youtubePlaylistRefused' }],
    });
    expect(make).toHaveBeenCalledTimes(2);
  });
});

describe('copyPlaylist: videos that cannot be added', () => {
  it('counts the dead videos from the start, sends no add for them, and says how many at the end', async () => {
    expect(await copyPlaylist(playlist(ids(8), { dead: 2 }), save)).toEqual({
      kind: 'moved',
      reason: [{ key: 'videosSkipped', n: 2 }],
    });
    expect(add).toHaveBeenCalledTimes(8);
    expect(saved[0]).toEqual({ name: 'Music', done: 0, skipped: 2 });
    expect(saved.at(-1)).toMatchObject({ done: 8, skipped: 2 });
  });

  it('skips a video YouTube refuses, goes on with the rest in order, and counts it', async () => {
    add.mockImplementation(async (_t: string, _pl: string, v: string) => ({ kind: v === 'v2' ? 'refused' : 'ok' }));
    expect(await copyPlaylist(playlist(ids(4)), save)).toEqual({ kind: 'moved', reason: [{ key: 'videosSkipped', n: 1 }] });
    expect(add.mock.calls.map((c) => c[2])).toEqual(ids(4));
    expect(saved.at(-1)).toMatchObject({ done: 4, skipped: 1 });
  });

  it('counts every video left as skipped, with no more requests, when the playlist is full', async () => {
    add.mockImplementation(async (_t: string, _pl: string, v: string) => ({ kind: v === 'v3' ? 'full' : 'ok' }));
    expect(await copyPlaylist(playlist(ids(10)), save)).toEqual({ kind: 'moved', reason: [{ key: 'videosSkipped', n: 8 }] });
    expect(add.mock.calls.map((c) => c[2])).toEqual(['v1', 'v2', 'v3']);
    expect(saved.at(-1)).toMatchObject({ done: 10, skipped: 8 });
  });

  it('moves a playlist where every video is dead', async () => {
    expect(await copyPlaylist(playlist([], { dead: 3 }), save)).toEqual({ kind: 'moved', reason: [{ key: 'videosSkipped', n: 3 }] });
    expect(make).toHaveBeenCalledTimes(1);
    expect(add).not.toHaveBeenCalled();
  });

  it('says it could not move the playlist when YouTube refuses to make it', async () => {
    make.mockResolvedValue({ kind: 'refused' });
    expect(await copyPlaylist(playlist(ids(3)), save)).toEqual({
      kind: 'couldnt_move',
      reason: [{ key: 'youtubePlaylistRefused' }],
    });
    expect(add).not.toHaveBeenCalled();
  });
});

describe('copyPlaylist: names on the new account', () => {
  const titles = (...t: string[]) => list.mockResolvedValue(t.map((title, i) => ({ id: `E${i}`, title })));

  it('reads the names right before making the copy and gives a taken name the lowest free number', async () => {
    titles('Music', 'Music (2)', 'Jazz');
    expect(await copyPlaylist(playlist(ids(1)), save)).toEqual({ kind: 'moved', reason: [{ key: 'movedAs', name: 'Music (3)' }] });
    expect(make).toHaveBeenCalledWith('tok1', expect.objectContaining({ title: 'Music (3)' }));
    expect(saved[0]).toEqual({ name: 'Music (3)', done: 0, skipped: 0 });
    expect(log.indexOf('make')).toBeGreaterThan(-1);
  });

  it('keeps the old name when it is free, with no note', async () => {
    titles('Jazz');
    expect(await copyPlaylist(playlist(ids(1)), save)).toEqual({ kind: 'moved' });
    expect(make).toHaveBeenCalledWith('tok1', expect.objectContaining({ title: 'Music' }));
  });

  it('shows the new name and the skipped videos together', async () => {
    titles('Music');
    expect(await copyPlaylist(playlist(ids(2), { dead: 2 }), save)).toEqual({
      kind: 'moved',
      reason: [{ key: 'movedAs', name: 'Music (2)' }, { key: 'videosSkipped', n: 2 }],
    });
  });

  it('numbers the second of two old playlists with the same name, because the first copy is already on the new account', async () => {
    const onNew: { id: string; title: string }[] = [];
    list.mockImplementation(async () => onNew);
    make.mockImplementation(async (_t: string, input: { title: string }) => {
      onNew.push({ id: `N${onNew.length + 1}`, title: input.title });
      return { kind: 'ok', id: `N${onNew.length}` };
    });
    await copyPlaylist({ ...playlist(ids(1)), itemId: 'playlist:PL1' }, save);
    await copyPlaylist({ ...playlist(ids(1)), itemId: 'playlist:PL2' }, save);
    expect(onNew.map((p) => p.title)).toEqual(['Music', 'Music (2)']);
  });

  it('stops without making a copy when the names cannot be read', async () => {
    list.mockRejectedValue(new ApiError('retry'));
    expect(await copyPlaylist(playlist(ids(1)), save)).toEqual({ kind: 'retry' });
    expect(make).not.toHaveBeenCalled();
  });

  it('never changes a playlist that was already there: the only writes are one make and the adds', async () => {
    titles('Music');
    await copyPlaylist(playlist(ids(2)), save);
    expect(make).toHaveBeenCalledTimes(1);
    expect(new Set(add.mock.calls.map((c) => c[1]))).toEqual(new Set(['NEW1']));
  });
});

describe('copyPlaylist: new account with no channel (FR-PL-029)', () => {
  const stopped = { kind: 'stop', notice: 'Create a YouTube channel on the new account, then tap Continue.' };

  it('stops the move and makes nothing, then copies on Continue once the channel exists', async () => {
    list.mockRejectedValueOnce(new ApiError('no_channel'));
    expect(await copyPlaylist(playlist(ids(2)), save)).toEqual(stopped);
    expect(make).not.toHaveBeenCalled();
    expect(saved).toEqual([]);
    expect(await copyPlaylist(playlist(ids(2)), save)).toEqual({ kind: 'moved' });
  });
});
