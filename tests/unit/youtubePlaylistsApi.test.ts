import { ApiError } from '@/api/youtube';
import * as api from '@/api/youtubePlaylists';
import { addVideo, listMyPlaylists, listPlaylistVideos, makePlaylist } from '@/api/youtubePlaylists';

// The setup file replaces this module for the app tests. Here the real one runs.
jest.unmock('@/api/youtubePlaylists');

const json = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;
const errBody = (reason: string) => ({ error: { errors: [{ reason }] } });
const fetchMock = () => global.fetch as jest.Mock;
const BASE = 'https://www.googleapis.com/youtube/v3';

beforeEach(() => {
  global.fetch = jest.fn();
});

const playlist = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  snippet: { title: `T-${id}`, description: `D-${id}`, thumbnails: { default: { url: `https://i.ytimg.com/${id}.jpg` } } },
  status: { privacyStatus: 'unlisted' },
  ...extra,
});

describe('listMyPlaylists', () => {
  it('reads every page of the user\'s own playlists with the bearer token', async () => {
    fetchMock()
      .mockResolvedValueOnce(json(200, { items: [playlist('a'), playlist('b')], nextPageToken: 'p2' }))
      .mockResolvedValueOnce(json(200, { items: [playlist('c')] }));
    const out = await listMyPlaylists('tok');
    expect(out.map((p) => p.id)).toEqual(['a', 'b', 'c']);
    expect(out[0]).toEqual({
      id: 'a',
      title: 'T-a',
      description: 'D-a',
      privacy: 'unlisted',
      thumbnailUrl: 'https://i.ytimg.com/a.jpg',
    });
    const [url, init] = fetchMock().mock.calls[0];
    expect(url).toContain(`${BASE}/playlists?part=snippet,status`);
    expect(url).toContain('mine=true');
    expect(url).toContain('maxResults=50');
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(fetchMock().mock.calls[1][0]).toContain('pageToken=p2');
  });

  it('skips items without a string id and title, and keeps a missing picture as null', async () => {
    fetchMock().mockResolvedValueOnce(
      json(200, {
        items: [
          { id: 'x', snippet: { title: 'X' } },
          { snippet: { title: 'no id' } },
          { id: 'y', snippet: {} },
          null,
        ],
      }),
    );
    const out = await listMyPlaylists('t');
    expect(out).toEqual([{ id: 'x', title: 'X', description: '', privacy: null, thumbnailUrl: null }]);
  });

  it('throws an ApiError with a kind, and rejects an answer with no items list', async () => {
    fetchMock().mockResolvedValueOnce(json(403, errBody('quotaExceeded')));
    await expect(listMyPlaylists('t')).rejects.toMatchObject({ kind: 'tomorrow' });
    fetchMock().mockResolvedValueOnce(json(401, {}));
    await expect(listMyPlaylists('t')).rejects.toMatchObject({ kind: 'auth' });
    fetchMock().mockResolvedValueOnce(json(200, { nope: true }));
    await expect(listMyPlaylists('t')).rejects.toBeInstanceOf(ApiError);
    fetchMock().mockRejectedValueOnce(new Error('offline'));
    await expect(listMyPlaylists('t')).rejects.toMatchObject({ kind: 'retry' });
  });

  it('says when the account has no channel', async () => {
    fetchMock().mockResolvedValueOnce(json(404, errBody('channelNotFound')));
    await expect(listMyPlaylists('t')).rejects.toMatchObject({ kind: 'no_channel' });
  });
});

const entry = (videoId: unknown, privacy = 'public') => ({
  snippet: { resourceId: { videoId } },
  status: { privacyStatus: privacy },
});

describe('listPlaylistVideos', () => {
  it('keeps old order and duplicates across pages, and counts dead entries', async () => {
    fetchMock()
      .mockResolvedValueOnce(
        json(200, {
          items: [entry('v1'), entry('v2'), entry('v1'), entry('gone', 'private'), entry('odd', 'privacyStatusUnspecified')],
          nextPageToken: 'p2',
        }),
      )
      .mockResolvedValueOnce(json(200, { items: [entry('v3', 'unlisted'), entry(undefined), { snippet: {} }] }));
    expect(await listPlaylistVideos('tok', 'PL1')).toEqual({ videoIds: ['v1', 'v2', 'v1', 'v3'], dead: 4 });
    const [url] = fetchMock().mock.calls[0];
    expect(url).toContain(`${BASE}/playlistItems?part=snippet,status`);
    expect(url).toContain('playlistId=PL1');
    expect(url).toContain('maxResults=50');
    expect(fetchMock().mock.calls[1][0]).toContain('pageToken=p2');
  });

  it('throws an ApiError when the read fails', async () => {
    fetchMock().mockResolvedValueOnce(json(404, errBody('playlistNotFound')));
    await expect(listPlaylistVideos('t', 'PL1')).rejects.toMatchObject({ kind: 'couldnt_move' });
  });
});

describe('makePlaylist', () => {
  const input = { title: 'Music', description: 'My songs', privacy: 'unlisted' as const };

  it('posts the name, description, and privacy and returns the new id', async () => {
    fetchMock().mockResolvedValueOnce(json(200, { id: 'NEW1' }));
    expect(await makePlaylist('tok', input)).toEqual({ kind: 'ok', id: 'NEW1' });
    const [url, init] = fetchMock().mock.calls[0];
    expect(url).toBe(`${BASE}/playlists?part=snippet,status`);
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(JSON.parse(init.body)).toEqual({
      snippet: { title: 'Music', description: 'My songs' },
      status: { privacyStatus: 'unlisted' },
    });
  });

  it.each([
    [403, 'quotaExceeded', 'tomorrow'],
    [403, 'dailyLimitExceeded', 'tomorrow'],
    [401, undefined, 'auth'],
    [429, undefined, 'retry'],
    [503, undefined, 'retry'],
    [400, 'invalidPlaylistSnippet', 'refused'],
    [403, 'youtubeSignupRequired', 'refused'],
  ])('maps %s %s to %s', async (status, reason, kind) => {
    fetchMock().mockResolvedValueOnce(json(status, reason ? errBody(reason) : {}));
    expect(await makePlaylist('t', input)).toEqual({ kind });
  });

  it('answers retry on a network error and refused on an answer with no id', async () => {
    fetchMock().mockRejectedValueOnce(new Error('offline'));
    expect(await makePlaylist('t', input)).toEqual({ kind: 'retry' });
    fetchMock().mockResolvedValueOnce(json(200, {}));
    expect(await makePlaylist('t', input)).toEqual({ kind: 'refused' });
  });
});

describe('addVideo', () => {
  it('posts the video to the end of the playlist with no position', async () => {
    fetchMock().mockResolvedValueOnce(json(200, {}));
    expect(await addVideo('tok', 'PL9', 'vid1')).toEqual({ kind: 'ok' });
    const [url, init] = fetchMock().mock.calls[0];
    expect(url).toBe(`${BASE}/playlistItems?part=snippet`);
    expect(init.method).toBe('POST');
    const body = JSON.parse(init.body);
    expect(body).toEqual({
      snippet: { playlistId: 'PL9', resourceId: { kind: 'youtube#video', videoId: 'vid1' } },
    });
    expect(body.snippet.position).toBeUndefined();
  });

  it.each([
    [403, 'quotaExceeded', 'tomorrow'],
    [403, 'dailyLimitExceeded', 'tomorrow'],
    [401, undefined, 'auth'],
    [429, undefined, 'retry'],
    [500, undefined, 'retry'],
    [404, 'playlistNotFound', 'not_found'],
    [403, 'playlistContainsMaximumNumberOfVideos', 'full'],
    [404, 'videoNotFound', 'refused'],
    [403, 'forbidden', 'refused'],
    [400, 'invalidResourceId', 'refused'],
  ])('maps %s %s to %s', async (status, reason, kind) => {
    fetchMock().mockResolvedValueOnce(json(status, reason ? errBody(reason) : {}));
    expect(await addVideo('t', 'PL', 'v')).toEqual({ kind });
  });

  it('answers retry on a network error', async () => {
    fetchMock().mockRejectedValueOnce(new Error('offline'));
    expect(await addVideo('t', 'PL', 'v')).toEqual({ kind: 'retry' });
  });
});

describe('what the module can do', () => {
  it('only reads, makes playlists, and adds videos. It cannot change or remove anything (FR-PL-013)', () => {
    expect(Object.keys(api).sort()).toEqual(['addVideo', 'listMyPlaylists', 'listPlaylistVideos', 'makePlaylist']);
  });
});
