import { addVideo, listMyPlaylists, makePlaylist } from '@/api/youtubePlaylists';
import { getAccessToken } from '@/auth/google';
import { copyPlaylist } from '@/platforms/youtubePlaylist';
import type { StoredItem } from '@/store/progressStore';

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
      reason: "YouTube didn't allow this playlist.",
    });
    expect(make).not.toHaveBeenCalled();
  });
});
