import { ApiError, BASE, errorReason, isRecord, mapError } from '@/api/youtube';

// Contract: specs/019-youtube-playlists/contracts/youtube-playlists-api.md
// Reads and makes playlists and adds videos. Nothing here changes or removes anything (FR-PL-013).

export type Playlist = {
  id: string;
  title: string;
  description: string;
  // As YouTube said it. The driver turns anything but public, unlisted, or private into private.
  privacy: string | null;
  thumbnailUrl: string | null;
  itemCount: number;
};

type Fail = 'tomorrow' | 'auth' | 'retry' | 'refused';
export type MakeResult = { kind: 'ok'; id: string } | { kind: Fail };
// not_found: the playlist is gone. full: the playlist holds as many videos as YouTube allows.
export type AddResult = { kind: 'ok' | 'not_found' | 'full' } | { kind: Fail };

// A deleted or private video is shown to apps with one of these values, or with no video ID.
const DEAD = new Set(['private', 'privacyStatusUnspecified']);

async function readPage(token: string, path: string): Promise<{ items: unknown[]; next?: string }> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/${path}`, { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    throw new ApiError('retry');
  }
  if (!res.ok) throw new ApiError(mapError(res.status, await errorReason(res)).kind);
  const body: unknown = await res.json();
  if (!isRecord(body) || !Array.isArray(body.items)) throw new ApiError('retry');
  return { items: body.items, next: typeof body.nextPageToken === 'string' ? body.nextPageToken : undefined };
}

async function readAll(token: string, path: string): Promise<unknown[]> {
  const out: unknown[] = [];
  let pageToken: string | undefined;
  do {
    const page = await readPage(token, path + (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''));
    out.push(...page.items);
    pageToken = page.next;
  } while (pageToken);
  return out;
}

function parsePlaylist(raw: unknown): Playlist | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || !isRecord(raw.snippet)) return null;
  const { title, description, thumbnails } = raw.snippet;
  if (typeof title !== 'string') return null;
  const thumb = isRecord(thumbnails) && isRecord(thumbnails.default) ? thumbnails.default.url : null;
  const count = isRecord(raw.contentDetails) ? raw.contentDetails.itemCount : 0;
  return {
    id: raw.id,
    title,
    description: typeof description === 'string' ? description : '',
    privacy: isRecord(raw.status) && typeof raw.status.privacyStatus === 'string' ? raw.status.privacyStatus : null,
    thumbnailUrl: typeof thumb === 'string' ? thumb : null,
    itemCount: typeof count === 'number' && Number.isInteger(count) && count >= 0 ? count : 0,
  };
}

// 1 quota unit per page of 50. mine=true gives only playlists the user made (FR-PL-006).
export async function listMyPlaylists(token: string): Promise<Playlist[]> {
  const raw = await readAll(token, 'playlists?part=snippet,status,contentDetails&mine=true&maxResults=50');
  return raw.map(parsePlaylist).filter((p): p is Playlist => p !== null);
}

// 1 quota unit per page of 50. Old order and repeats are kept. dead: entries that cannot be added.
export async function listPlaylistVideos(token: string, playlistId: string): Promise<{ videoIds: string[]; dead: number }> {
  const raw = await readAll(
    token,
    `playlistItems?part=snippet,status&playlistId=${encodeURIComponent(playlistId)}&maxResults=50`,
  );
  const videoIds: string[] = [];
  let dead = 0;
  for (const item of raw) {
    const snippet = isRecord(item) && isRecord(item.snippet) ? item.snippet : null;
    const videoId = snippet && isRecord(snippet.resourceId) ? snippet.resourceId.videoId : undefined;
    const privacy = isRecord(item) && isRecord(item.status) ? item.status.privacyStatus : undefined;
    if (typeof videoId === 'string' && !(typeof privacy === 'string' && DEAD.has(privacy))) videoIds.push(videoId);
    else dead += 1;
  }
  return { videoIds, dead };
}

type Sent = { ok: true; body: unknown } | { ok: false; status: number; reason?: string } | { ok: false; status: 0 };

async function post(token: string, path: string, body: unknown): Promise<Sent> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, status: 0 };
  }
  if (res.ok) return { ok: true, body: await res.json().catch(() => null) };
  return { ok: false, status: res.status, reason: await errorReason(res) };
}

// Anything that is not a stop (limit, sign-in, network) is a plain no for this one thing.
function failure(r: Extract<Sent, { ok: false }>): Fail {
  if (r.status === 0) return 'retry';
  const kind = mapError(r.status, 'reason' in r ? r.reason : undefined).kind;
  return kind === 'tomorrow' || kind === 'auth' || kind === 'retry' ? kind : 'refused';
}

// 50 quota units.
export async function makePlaylist(
  token: string,
  input: { title: string; description: string; privacy: 'public' | 'unlisted' | 'private' },
): Promise<MakeResult> {
  const r = await post(token, 'playlists?part=snippet,status', {
    snippet: { title: input.title, description: input.description },
    status: { privacyStatus: input.privacy },
  });
  if (!r.ok) return { kind: failure(r) };
  // An answer with no ID is a no, not a retry: a retry could make a second playlist.
  return isRecord(r.body) && typeof r.body.id === 'string' ? { kind: 'ok', id: r.body.id } : { kind: 'refused' };
}

// 50 quota units. No position: each video goes to the end, so adding in old order keeps the order.
export async function addVideo(token: string, playlistId: string, videoId: string): Promise<AddResult> {
  const r = await post(token, 'playlistItems?part=snippet', {
    snippet: { playlistId, resourceId: { kind: 'youtube#video', videoId } },
  });
  if (r.ok) return { kind: 'ok' };
  if ('reason' in r && r.status === 404 && r.reason === 'playlistNotFound') return { kind: 'not_found' };
  if ('reason' in r && r.status === 403 && r.reason === 'playlistContainsMaximumNumberOfVideos') return { kind: 'full' };
  return { kind: failure(r) };
}
