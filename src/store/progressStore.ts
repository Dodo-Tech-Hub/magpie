import * as SQLite from 'expo-sqlite';
import { migrate } from '@/store/migrate';

// Tables and rules: specs/008-github-platform/data-model.md

const STATUSES = ['waiting', 'moving', 'moved', 'already_there', 'later', 'couldnt_move'] as const;
export type Status = (typeof STATUSES)[number];

export type AccountInfo = { id: string; handle: string; name: string; photoUrl: string | null };
export type NewItem = {
  itemId: string;
  kind: string;
  title: string;
  thumbnailUrl: string | null;
  // JSON that only the platform driver reads.
  data: string | null;
};
// work: JSON that only the platform driver reads. It changes while the item moves (for example a half-copied list).
export type StoredItem = NewItem & { picked: boolean; status: Status; reason: string | null; work: string | null };
export type UnfinishedProgress = {
  id: string;
  platform: string;
  oldAccount: AccountInfo;
  // null until the new account signs in (FR-GH-021).
  newAccount: AccountInfo | null;
  left: number;
  limitHitAt: number | null;
  resumeAt: number | null;
};

type Db = SQLite.SQLiteDatabase;
let dbPromise: Promise<Db> | null = null;

export function initStore(): Promise<Db> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('progress.db');
      await migrate(db);
      return db;
    })();
  }
  return dbPromise;
}

export async function closeStore(): Promise<void> {
  if (!dbPromise) return;
  const db = await dbPromise;
  dbPromise = null;
  await db.closeAsync();
}

const now = () => Date.now();
const newId = () => `${now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

export async function findProgressForPair(platform: string, oldId: string, newAccountId: string) {
  const db = await initStore();
  const row = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM progress WHERE platform = ? AND old_account_id = ? AND new_account_id = ?',
    [platform, oldId, newAccountId],
  );
  return row ? row.id : null;
}

// The progress with no new account yet for this old account, if any (FR-GH-021).
async function findProgressNoNew(platform: string, oldId: string) {
  const db = await initStore();
  const row = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM progress WHERE platform = ? AND old_account_id = ? AND new_account_id IS NULL',
    [platform, oldId],
  );
  return row ? row.id : null;
}

// newA may be null: the progress then starts at the old sign-in and gets its new account later.
export async function getOrCreateProgress(
  platform: string,
  oldA: AccountInfo,
  newA: AccountInfo | null,
): Promise<string> {
  const existing = newA
    ? await findProgressForPair(platform, oldA.id, newA.id)
    : await findProgressNoNew(platform, oldA.id);
  if (existing) return existing;
  const db = await initStore();
  const id = newId();
  const t = now();
  await db.runAsync(
    `INSERT INTO progress (id, platform, old_account_id, old_handle, old_name, old_photo_url,
       new_account_id, new_handle, new_name, new_photo_url, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [id, platform, oldA.id, oldA.handle, oldA.name, oldA.photoUrl, newA?.id ?? null, newA?.handle ?? null, newA?.name ?? null, newA?.photoUrl ?? null, t, t],
  );
  return id;
}

// The new account signed in. If its pair already has a progress, that one is kept and this one goes.
export async function attachNew(progressId: string, newA: AccountInfo): Promise<string> {
  const db = await initStore();
  const row = await db.getFirstAsync<{ platform: string; old_account_id: string }>(
    'SELECT platform, old_account_id FROM progress WHERE id = ?',
    [progressId],
  );
  if (!row) throw new Error('No such progress');
  const pair = await findProgressForPair(row.platform, row.old_account_id, newA.id);
  if (pair && pair !== progressId) {
    await deleteProgress(progressId);
    return pair;
  }
  await db.runAsync(
    'UPDATE progress SET new_account_id = ?, new_handle = ?, new_name = ?, new_photo_url = ?, updated_at = ? WHERE id = ?',
    [newA.id, newA.handle, newA.name, newA.photoUrl, now(), progressId],
  );
  return progressId;
}

// Existing rows keep their pick, status, data, and work; only new items are added. A new item is picked unless it says picked: false. A waiting row the old account
// no longer has is dropped (FR-GH-021).
export async function saveItems(progressId: string, items: (NewItem & { picked?: boolean })[]): Promise<void> {
  const db = await initStore();
  const t = now();
  const keep = new Set(items.map((c) => c.itemId));
  await db.withTransactionAsync(async () => {
    const waiting = await db.getAllAsync<{ item_id: string }>(
      "SELECT item_id FROM progress_item WHERE progress_id = ? AND status = 'waiting'",
      [progressId],
    );
    for (const r of waiting) {
      // ponytail: a half-copied playlist (work set) whose old playlist is gone is dropped, keep rows that have work if users report it
      if (!keep.has(r.item_id)) {
        await db.runAsync('DELETE FROM progress_item WHERE progress_id = ? AND item_id = ?', [progressId, r.item_id]);
      }
    }
    for (const c of items) {
      await db.runAsync(
        `INSERT OR IGNORE INTO progress_item
           (progress_id, item_id, kind, title, thumbnail_url, data, picked, status, updated_at)
         VALUES (?,?,?,?,?,?,?,'waiting',?)`,
        [progressId, c.itemId, c.kind, c.title, c.thumbnailUrl, c.data, c.picked === false ? 0 : 1, t],
      );
    }
  });
}

// Merges one fresh read of the old account into a progress (spec 020, Merge rules). One transaction: all or nothing.
// kinds: the kinds this read covered. partial: IDs whose own contents failed to read, so their saved contents stay.
// A row whose move started (work set, or any status past waiting and later) keeps its data. Picks and statuses never change.
// null: the progress is gone, nothing was saved.
export async function mergeItems(
  progressId: string,
  fresh: (NewItem & { picked: boolean })[],
  kinds: string[],
  partial: string[],
): Promise<{ added: number; removed: number } | null> {
  const db = await initStore();
  const t = now();
  const covered = new Set(kinds);
  const failed = new Set(partial);
  let added = 0;
  let removed = 0;
  let found = true;
  await db.withTransactionAsync(async () => {
    if (!(await db.getFirstAsync('SELECT 1 FROM progress WHERE id = ?', [progressId]))) {
      found = false;
      return;
    }
    type Saved = { item_id: string; kind: string; status: string; title: string; thumbnail_url: string | null; data: string | null };
    const have = new Map(
      (await db.getAllAsync<Saved>(
        'SELECT item_id, kind, status, title, thumbnail_url, data FROM progress_item WHERE progress_id = ?',
        [progressId],
      ))
        .filter((r) => covered.has(r.kind))
        .map((r) => [r.item_id, r] as const),
    );
    const seen = new Set<string>();
    for (const c of fresh.filter((f) => covered.has(f.kind))) {
      seen.add(c.itemId);
      const saved = have.get(c.itemId);
      if (saved) {
        // Only changed rows are written: one write for every saved row made a reload slow on a phone (SC-006).
        if (saved.title !== c.title || saved.thumbnail_url !== c.thumbnailUrl) {
          await db.runAsync(
            'UPDATE progress_item SET title = ?, thumbnail_url = ?, updated_at = ? WHERE progress_id = ? AND item_id = ?',
            [c.title, c.thumbnailUrl, t, progressId, c.itemId],
          );
        }
        if (!failed.has(c.itemId) && saved.data !== c.data) {
          await db.runAsync(
            `UPDATE progress_item SET data = ? WHERE progress_id = ? AND item_id = ? AND work IS NULL AND status IN ('waiting','later')`,
            [c.data, progressId, c.itemId],
          );
        }
      } else if (!failed.has(c.itemId)) {
        await db.runAsync(
          `INSERT INTO progress_item (progress_id, item_id, kind, title, thumbnail_url, data, picked, status, updated_at)
           VALUES (?,?,?,?,?,?,?,'waiting',?)`,
          [progressId, c.itemId, c.kind, c.title, c.thumbnailUrl, c.data, c.picked ? 1 : 0, t],
        );
        added += 1;
      }
    }
    // A row that is gone from the old account goes too, unless it is Moved, Already there, or left in moving by a crash.
    // ponytail: one statement per row inside one transaction; batch into multi-row statements if a merge of many thousand items is slow on low-end phones
    // A half-copied playlist (work set) that is gone from the old account goes too. Its half copy stays on the new account (spec 020, Merge rules; spec 019).
    for (const [id, { status }] of have) {
      if (seen.has(id) || !['waiting', 'later', 'couldnt_move'].includes(status)) continue;
      await db.runAsync('DELETE FROM progress_item WHERE progress_id = ? AND item_id = ?', [progressId, id]);
      removed += 1;
    }
  });
  return found ? { added, removed } : null;
}

type ItemRow = {
  item_id: string;
  kind: string;
  title: string;
  thumbnail_url: string | null;
  data: string | null;
  picked: number;
  status: string;
  reason: string | null;
  work: string | null;
};

// Sorted by the position of the kind in kindOrder, then by title ignoring case.
export async function getItems(progressId: string, kindOrder: string[] = []): Promise<StoredItem[]> {
  const db = await initStore();
  const rows = await db.getAllAsync<ItemRow>(
    `SELECT item_id, kind, title, thumbnail_url, data, picked, status, reason, work FROM progress_item
     WHERE progress_id = ? ORDER BY title COLLATE NOCASE, item_id`,
    [progressId],
  );
  const rank = (k: string) => {
    const i = kindOrder.indexOf(k);
    return i < 0 ? kindOrder.length : i;
  };
  return rows
    .map((r) => ({
      itemId: r.item_id,
      kind: r.kind,
      title: r.title,
      thumbnailUrl: r.thumbnail_url,
      data: r.data,
      picked: r.picked === 1,
      // ponytail: a downgraded app cannot read newer states, waiting is the safe state
      status: (STATUSES as readonly string[]).includes(r.status) ? (r.status as Status) : 'waiting',
      reason: r.reason,
      work: r.work,
    }))
    .sort((a, b) => rank(a.kind) - rank(b.kind));
}

export async function setPicked(progressId: string, itemIds: string[], picked: boolean) {
  const db = await initStore();
  await db.withTransactionAsync(async () => {
    for (const id of itemIds) {
      await db.runAsync(
        `UPDATE progress_item SET picked = ?, updated_at = ?
         WHERE progress_id = ? AND item_id = ? AND status NOT IN ('already_there')`,
        [picked ? 1 : 0, now(), progressId, id],
      );
    }
  });
}

// Progress inside one item, saved by the driver while it moves (for example videos added to a copied list).
export async function setWork(progressId: string, itemId: string, work: string) {
  const db = await initStore();
  await db.runAsync('UPDATE progress_item SET work = ?, updated_at = ? WHERE progress_id = ? AND item_id = ?', [
    work,
    now(),
    progressId,
    itemId,
  ]);
}

export async function setStatus(progressId: string, itemId: string, status: Status, reason?: string) {
  const db = await initStore();
  await db.runAsync(
    'UPDATE progress_item SET status = ?, reason = ?, updated_at = ? WHERE progress_id = ? AND item_id = ?',
    [status, reason ?? null, now(), progressId, itemId],
  );
}

// "Moved" and "already there" are final (SC-004).
export async function markAlreadyThere(progressId: string, itemIds: string[]) {
  const db = await initStore();
  await db.withTransactionAsync(async () => {
    for (const id of itemIds) {
      await db.runAsync(
        `UPDATE progress_item SET status = 'already_there', picked = 0, updated_at = ?
         WHERE progress_id = ? AND item_id = ? AND status NOT IN ('moved','already_there')`,
        [now(), progressId, id],
      );
    }
  });
}

export async function markWaitingAsLater(progressId: string) {
  const db = await initStore();
  await db.runAsync(
    `UPDATE progress_item SET status = 'later', updated_at = ?
     WHERE progress_id = ? AND picked = 1 AND status = 'waiting'`,
    [now(), progressId],
  );
}

export async function releaseLater(progressId: string) {
  const db = await initStore();
  await db.runAsync(
    `UPDATE progress_item SET status = 'waiting', updated_at = ?
     WHERE progress_id = ? AND status = 'later'`,
    [now(), progressId],
  );
}

export async function setLimitHit(progressId: string, at: number | null, resumeAt: number | null = null) {
  const db = await initStore();
  await db.runAsync('UPDATE progress SET limit_hit_at = ?, resume_at = ?, updated_at = ? WHERE id = ?', [
    at,
    resumeAt,
    now(),
    progressId,
  ]);
}

type ProgressRow = {
  id: string;
  platform: string;
  old_account_id: string; old_handle: string; old_name: string; old_photo_url: string | null;
  new_account_id: string | null; new_handle: string | null; new_name: string | null; new_photo_url: string | null;
  limit_hit_at: number | null;
  resume_at: number | null;
  left: number;
};

const toProgress = (r: ProgressRow): UnfinishedProgress => ({
  id: r.id,
  platform: r.platform,
  oldAccount: { id: r.old_account_id, handle: r.old_handle, name: r.old_name, photoUrl: r.old_photo_url },
  newAccount:
    r.new_account_id === null
      ? null
      : { id: r.new_account_id, handle: r.new_handle ?? '', name: r.new_name ?? '', photoUrl: r.new_photo_url },
  left: r.left,
  limitHitAt: r.limit_hit_at,
  resumeAt: r.resume_at,
});

const WITH_LEFT = `SELECT p.*, (SELECT COUNT(*) FROM progress_item c
  WHERE c.progress_id = p.id AND c.picked = 1
    AND c.status IN ('waiting','later','moving')) AS "left" FROM progress p`;

// Unfinished = at least one picked item still waiting (FR-032, FR-035). One platform, or all.
export async function listUnfinished(platform?: string): Promise<UnfinishedProgress[]> {
  const db = await initStore();
  const rows = await db.getAllAsync<ProgressRow>(
    `SELECT * FROM (${WITH_LEFT}) WHERE "left" > 0 AND (? IS NULL OR platform = ?) ORDER BY updated_at DESC`,
    [platform ?? null, platform ?? null],
  );
  return rows.map(toProgress);
}

export async function getProgress(id: string): Promise<UnfinishedProgress | null> {
  const db = await initStore();
  const row = await db.getFirstAsync<ProgressRow>(`SELECT * FROM (${WITH_LEFT}) WHERE id = ?`, [id]);
  return row ? toProgress(row) : null;
}

// The times of recent adds, for the pace (FR-GH-010). Rows older than 1 hour go on every write.
// keepMs: how long the pace needs this add on record (1 hour for GitHub, 1 day for Bluesky). Gone after that.
export async function recordAdd(accountKey: string, at: number, keepMs = 3_600_000) {
  const db = await initStore();
  await db.runAsync('DELETE FROM add_log WHERE keep_until < ?', [now()]);
  await db.runAsync('INSERT INTO add_log (account_key, at, keep_until) VALUES (?, ?, ?)', [accountKey, at, at + keepMs]);
}

export async function addsSince(accountKey: string, since: number): Promise<number[]> {
  const db = await initStore();
  const rows = await db.getAllAsync<{ at: number }>(
    'SELECT at FROM add_log WHERE account_key = ? AND at >= ? ORDER BY at',
    [accountKey, since],
  );
  return rows.map((r) => r.at);
}

export async function deleteProgress(id: string) {
  const db = await initStore();
  await db.runAsync('DELETE FROM progress WHERE id = ?', [id]);
}

// Saved platform data may be kept at most 30 days (YouTube API Developer Policies III.E.4.c).
export const MAX_AGE_MS = 30 * 24 * 3_600_000;

// Deletes every progress started before cutoff, except the ids in keep. Returns what went, and whether it was unfinished.
// ponytail: counts from created_at, so reading the old account again does not extend a move; add a per-item read time
// with an upsert in saveItems if long moves need it.
export async function deleteOlderThan(cutoff: number, keep: string[]): Promise<{ id: string; unfinished: boolean }[]> {
  const db = await initStore();
  const rows = await db.getAllAsync<{ id: string; left: number }>(
    `SELECT id, "left" FROM (${WITH_LEFT}) WHERE created_at < ?`,
    [cutoff],
  );
  const gone = rows.filter((r) => !keep.includes(r.id));
  for (const r of gone) await db.runAsync('DELETE FROM progress WHERE id = ?', [r.id]);
  return gone.map((r) => ({ id: r.id, unfinished: r.left > 0 }));
}

export async function deleteAll() {
  const db = await initStore();
  await db.runAsync('DELETE FROM progress');
  await db.runAsync('DELETE FROM setting');
  await db.runAsync('DELETE FROM add_log');
}

export async function getSetting(key: string): Promise<string | null> {
  const db = await initStore();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM setting WHERE key = ?', [key]);
  return row ? row.value : null;
}

export async function setSetting(key: string, value: string) {
  const db = await initStore();
  await db.runAsync('INSERT OR REPLACE INTO setting (key, value) VALUES (?, ?)', [key, value]);
}
