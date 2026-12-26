import { ApiError, listMySubscriptions, subscribe } from '@/api/youtube';
import { listMyPlaylists, listPlaylistVideos, type Playlist } from '@/api/youtubePlaylists';
import { getAccessToken, signedInAccountId, signIn, signOut } from '@/auth/google';
import { nextQuotaReset } from '@/move/quotaReset';
import { DriverError, type Driver, type Outcome } from '@/platforms/driver';
import { copyPlaylist, parseSnapshot, parseWork } from '@/platforms/youtubePlaylist';
import type { NewItem } from '@/store/progressStore';
import { texts } from '@/strings';

// Wraps today's Google sign-in and YouTube calls. No behavior change (spec 008, Part A).
async function add(channelId: string): Promise<Outcome> {
  let token = await getAccessToken();
  let outcome = await subscribe(token, channelId);
  if (outcome.kind === 'auth') {
    // One fresh token, then one more try. A second 401 is the user's to fix.
    token = await getAccessToken(token);
    outcome = await subscribe(token, channelId);
  }
  switch (outcome.kind) {
    case 'tomorrow':
      return { kind: 'later', resumeAt: nextQuotaReset(new Date()).getTime() };
    case 'couldnt_move':
      return { kind: 'couldnt_move', reason: [] };
    default:
      return { kind: outcome.kind };
  }
}

async function readAll() {
  try {
    return await listMySubscriptions(await getAccessToken());
  } catch (e) {
    if (e instanceof ApiError) {
      throw new DriverError(e.kind === 'retry' ? 'retry' : e.kind === 'tomorrow' ? 'later' : 'auth');
    }
    throw e;
  }
}

const PLAYLISTS_AT_ONCE = 10;

// Every playlist the old account made, with its videos saved as a snapshot (spec 019, research R1).
// A playlist whose videos cannot be read is returned with no data and listed as partial, so Reload keeps what it saved (spec 020).
// When the list of playlists cannot be read, the kind is counted as failed, so the channels still move.
async function readPlaylists(): Promise<{ items: NewItem[]; failed: boolean; partial: string[] }> {
  const items: NewItem[] = [];
  const partial: string[] = [];
  let failed = false;
  try {
    const token = await getAccessToken();
    const read = async (p: Playlist): Promise<NewItem> => {
      const itemId = `playlist:${p.id}`;
      try {
        const { videoIds, dead } = await listPlaylistVideos(token, p.id);
        const privacy = p.privacy === 'public' || p.privacy === 'unlisted' ? p.privacy : 'private';
        return {
          itemId,
          kind: 'playlist',
          title: p.title,
          thumbnailUrl: p.thumbnailUrl,
          data: JSON.stringify({ description: p.description, privacy, videoIds, dead }),
        };
      } catch {
        partial.push(itemId);
        return { itemId, kind: 'playlist', title: p.title, thumbnailUrl: p.thumbnailUrl, data: null };
      }
    };
    const lists = await listMyPlaylists(token);
    // ponytail: fixed groups, so one big playlist holds up its group; use a worker pool if Pick still loads slowly
    for (let i = 0; i < lists.length; i += PLAYLISTS_AT_ONCE) {
      items.push(...(await Promise.all(lists.slice(i, i + PLAYLISTS_AT_ONCE).map(read))));
    }
  } catch {
    failed = true;
  }
  return { items, failed, partial };
}

export const youtubeDriver: Driver = {
  id: 'youtube',
  removeAccessUrl: 'https://myaccount.google.com/connections',
  get words() {
    return { ...texts().youtube, signInIcon: 'logo-google', terms: { name: 'YouTube Terms of Service', url: 'https://www.youtube.com/t/terms' } };
  },
  kinds: [
    { id: 'channel', get heading() { return texts().kinds.channel; } },
    { id: 'playlist', get heading() { return texts().kinds.playlist; }, startUnpicked: true },
  ],
  // ponytail: the address holds the repository name, a rename needs an app release; a custom domain removes that
  limitsUrl: 'https://dodo-tech-hub.github.io/magpie/limits/youtube',
  oneAccount: true,

  async signIn(role) {
    const res = await signIn(role);
    if (!res.ok) return res;
    const { id, email, name, photoUrl } = res.account;
    return { ok: true, account: { id, handle: email, name, photoUrl } };
  },
  signOut: () => signOut(),
  granted: async () => ['channel', 'playlist'],
  canAct: async (_role, accountId) => signedInAccountId() === accountId,
  async listOld() {
    const list = await readAll();
    const playlists = await readPlaylists();
    return {
      items: [
        ...list.map((c) => ({
          itemId: c.channelId,
          kind: 'channel',
          title: c.title,
          thumbnailUrl: c.thumbnailUrl,
          data: null,
        })),
        ...playlists.items,
      ],
      missing: playlists.failed ? ['playlist'] : [],
      ...(playlists.partial.length > 0 ? { partial: playlists.partial } : {}),
    };
  },
  async checkNew() {
    return (await readAll()).map((c) => c.channelId);
  },
  add: (item, _items, _pacer, save) =>
    item.kind === 'playlist' ? copyPlaylist(item, save ?? (async () => undefined)) : add(item.itemId),
  // "24 videos" before copying starts, "8 of 24 videos" after. A finished playlist shows its reason instead.
  rowNote(item) {
    if (item.kind !== 'playlist' || item.status === 'moved' || item.status === 'couldnt_move') return null;
    const snap = parseSnapshot(item.data);
    if (!snap) return null;
    const total = snap.videoIds.length + snap.dead;
    const work = parseWork(item.work);
    return work ? texts().videosDone(work.done + snap.dead, total) : texts().videoCount(total);
  },
};
