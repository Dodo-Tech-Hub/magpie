import { ApiError, isRecord } from '@/api/youtube';
import { addVideo, listMyPlaylists, makePlaylist, type Playlist } from '@/api/youtubePlaylists';
import { getAccessToken } from '@/auth/google';
import { nextQuotaReset } from '@/move/quotaReset';
import type { Outcome } from '@/platforms/driver';
import { pickName } from '@/platforms/playlistName';
import type { StoredItem } from '@/store/progressStore';
import { texts } from '@/strings';
import type { Reason } from '@/strings/reason';

// Copies one playlist inside one add call (spec 019, research R3 to R9).
// The snapshot (item.data) is written once when the old account is read. The work (item.work) changes while copying.

type Privacy = 'public' | 'unlisted' | 'private';
export type Snapshot = { description: string; privacy: Privacy; videoIds: string[]; dead: number };
// name: what the copy is called, saved before it is made. copyId: the copy on the new account.
// done: entries of videoIds handled. skipped: videos that could not be added, dead ones included.
export type Work = { name: string; copyId?: string; done: number; skipped: number };

const REFUSED: Outcome = { kind: 'couldnt_move', reason: [{ key: 'youtubePlaylistRefused' }] };
const count = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

function parse(json: string | null): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(json ?? '');
    return isRecord(v) ? v : null;
  } catch {
    return null;
  }
}

// Principle III.8: the saved JSON was written by this app, but is checked on read.
export function parseSnapshot(data: string | null): Snapshot | null {
  const d = parse(data);
  if (!d || !Array.isArray(d.videoIds) || !d.videoIds.every((v) => typeof v === 'string') || !count(d.dead)) return null;
  const privacy: Privacy = d.privacy === 'public' || d.privacy === 'unlisted' ? d.privacy : 'private';
  return { description: typeof d.description === 'string' ? d.description : '', privacy, videoIds: d.videoIds as string[], dead: d.dead };
}

// ponytail: an unreadable work starts the playlist again, a second copy is possible, only after a broken write
export function parseWork(work: string | null): Work | null {
  const w = parse(work);
  if (!w || typeof w.name !== 'string' || !count(w.done) || !count(w.skipped)) return null;
  return { name: w.name, done: w.done, skipped: w.skipped, ...(typeof w.copyId === 'string' ? { copyId: w.copyId } : {}) };
}

type Stop = 'tomorrow' | 'auth' | 'retry';
const stop = (kind: Stop): Outcome =>
  kind === 'tomorrow' ? { kind: 'later', resumeAt: nextQuotaReset(new Date()).getTime() } : { kind };
const isStop = (kind: string): kind is Stop => kind === 'tomorrow' || kind === 'auth' || kind === 'retry';
// No channel is not a no for this playlist: the move stops, the row waits, and Continue tries again (FR-PL-029).
const stopFor = (kind: string): Outcome => {
  if (kind === 'no_channel') return { kind: 'stop', notice: texts().noChannel };
  return isStop(kind) ? stop(kind) : REFUSED;
};

// One request. A 401 gets one fresh token and one more try, as for channels.
async function withToken<T extends { kind: string }>(send: (token: string) => Promise<T>): Promise<T> {
  let token = await getAccessToken();
  const first = await send(token);
  if (first.kind !== 'auth') return first;
  token = await getAccessToken(token);
  return send(token);
}

// The new account's playlists, or what to stop with.
async function readNames(): Promise<{ kind: 'ok'; list: Playlist[] } | { kind: string }> {
  return withToken(async (token) => {
    try {
      return { kind: 'ok', list: await listMyPlaylists(token) };
    } catch (e) {
      return { kind: e instanceof ApiError ? e.kind : 'retry' };
    }
  });
}

const fresh = (name: string, snap: Snapshot): Work => ({ name, done: 0, skipped: snap.dead });

export async function copyPlaylist(item: StoredItem, save: (work: string) => Promise<void>): Promise<Outcome> {
  const snap = parseSnapshot(item.data);
  if (!snap) return REFUSED;
  const saved = parseWork(item.work);
  let work = saved ?? fresh(item.title, snap);
  const persist = async (next: Work) => {
    work = next;
    await save(JSON.stringify(next));
  };

  // Finds or makes the copy. Returns an outcome to stop with, or null when work.copyId is set.
  const ensureCopy = async (lookFirst: boolean): Promise<Outcome | null> => {
    if (work.copyId) return null;
    // The names on the new account: to find a copy the app made but did not save, and to pick a free name (FR-PL-020).
    const read = await readNames();
    if (read.kind !== 'ok') return stopFor(read.kind);
    const names = (read as { list: Playlist[] }).list;
    // The name was saved but no copy: the app may have stopped right after YouTube made it (research R6).
    const found = lookFirst ? names.find((p) => p.title === work.name) : undefined;
    if (found) {
      await persist({ ...work, copyId: found.id });
      return null;
    }
    // The name is saved first, so a stop between making the copy and saving it cannot make a second copy.
    await persist(lookFirst ? work : { ...work, name: pickName(item.title, new Set(names.map((p) => p.title))) });
    const made = await withToken((t) => makePlaylist(t, { title: work.name, description: snap.description, privacy: snap.privacy }));
    if (made.kind !== 'ok') return stopFor(made.kind);
    await persist({ ...work, copyId: made.id });
    return null;
  };

  // Adds the videos left. 'gone': the copy was deleted on the new account.
  const addRest = async (): Promise<Outcome | 'gone'> => {
    for (let i = work.done; i < snap.videoIds.length; i += 1) {
      const copyId = work.copyId!;
      const added = await withToken((t) => addVideo(t, copyId, snap.videoIds[i]));
      if (added.kind === 'not_found') return 'gone';
      if (isStop(added.kind)) return stop(added.kind);
      if (added.kind === 'full') {
        // Each try would cost 50 units for nothing, so the rest are counted as skipped (research R8).
        await persist({ ...work, done: snap.videoIds.length, skipped: work.skipped + snap.videoIds.length - i });
        break;
      }
      await persist({ ...work, done: i + 1, skipped: work.skipped + (added.kind === 'ok' ? 0 : 1) });
    }
    // The row says the new name when it got a number, and how many videos were left out (FR-PL-011, FR-PL-026).
    const notes: Reason[] = [];
    if (work.name !== item.title) notes.push({ key: 'movedAs', name: work.name });
    if (work.skipped > 0) notes.push({ key: 'videosSkipped', n: work.skipped });
    return notes.length ? { kind: 'moved', reason: notes } : { kind: 'moved' };
  };

  // A copy the user deleted is made again, once, and the playlist starts from its first video (FR-PL-019).
  let lookFirst = !!saved && !saved.copyId;
  for (let round = 0; round < 2; round += 1) {
    const stopped = await ensureCopy(lookFirst);
    if (stopped) return stopped;
    const result = await addRest();
    if (result !== 'gone') return result;
    work = fresh(item.title, snap);
    lookFirst = false;
  }
  return REFUSED;
}
