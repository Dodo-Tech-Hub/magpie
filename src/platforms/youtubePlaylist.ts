import { addVideo, makePlaylist } from '@/api/youtubePlaylists';
import { getAccessToken } from '@/auth/google';
import { nextQuotaReset } from '@/move/quotaReset';
import type { Outcome } from '@/platforms/driver';
import type { StoredItem } from '@/store/progressStore';
import { playlistRefused, skippedNote } from '@/strings';

// Copies one playlist inside one add call (spec 019, research R3 to R9).
// The snapshot (item.data) is written once when the old account is read. The work (item.work) changes while copying.

type Privacy = 'public' | 'unlisted' | 'private';
export type Snapshot = { description: string; privacy: Privacy; videoIds: string[]; dead: number };
// name: what the copy is called, saved before it is made. copyId: the copy on the new account.
// done: entries of videoIds handled. skipped: videos that could not be added, dead ones included.
export type Work = { name: string; copyId?: string; done: number; skipped: number };

const REFUSED: Outcome = { kind: 'couldnt_move', reason: playlistRefused };
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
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

// One request. A 401 gets one fresh token and one more try, as for channels.
async function withToken<T extends { kind: string }>(send: (token: string) => Promise<T>): Promise<T> {
  let token = await getAccessToken();
  const first = await send(token);
  if (first.kind !== 'auth') return first;
  token = await getAccessToken(token);
  return send(token);
}

export async function copyPlaylist(item: StoredItem, save: (work: string) => Promise<void>): Promise<Outcome> {
  const snap = parseSnapshot(item.data);
  if (!snap) return REFUSED;
  let work = parseWork(item.work) ?? { name: item.title, done: 0, skipped: snap.dead };
  const persist = async (next: Work) => {
    work = next;
    await save(JSON.stringify(next));
  };

  if (!work.copyId) {
    // The name is saved first, so a stop between making the copy and saving it cannot make a second copy.
    await persist(work);
    const made = await withToken((t) => makePlaylist(t, { title: work.name, description: snap.description, privacy: snap.privacy }));
    if (isStop(made.kind)) return stop(made.kind as Stop);
    if (made.kind !== 'ok') return REFUSED;
    await persist({ ...work, copyId: made.id });
  }

  for (let i = work.done; i < snap.videoIds.length; i += 1) {
    const copyId = work.copyId!;
    const added = await withToken((t) => addVideo(t, copyId, snap.videoIds[i]));
    if (isStop(added.kind)) return stop(added.kind as Stop);
    await persist({ ...work, done: i + 1, skipped: work.skipped + (added.kind === 'ok' ? 0 : 1) });
  }
  return work.skipped > 0 ? { kind: 'moved', reason: skippedNote(work.skipped) } : { kind: 'moved' };
}
