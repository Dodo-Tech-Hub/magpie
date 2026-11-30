import {
  addsSince,
  attachNew,
  recordAdd,
  closeStore,
  deleteAll,
  deleteOlderThan,
  deleteProgress,
  findProgressForPair,
  getItems,
  getOrCreateProgress,
  initStore,
  listUnfinished,
  markAlreadyThere,
  markWaitingAsLater,
  mergeItems,
  releaseLater,
  saveItems,
  setLimitHit,
  setPicked,
  setStatus,
  setWork,
} from '@/store/progressStore';

const acct = (id: string) => ({ id, handle: `${id}@x.com`, name: id, photoUrl: null });
const ch = (id: string) => ({ itemId: id, kind: 'channel', title: `T-${id}`, thumbnailUrl: null, data: null });

async function seed(oldId = 'o1', newId = 'n1', ids = ['a', 'b', 'c']) {
  const pid = await getOrCreateProgress('youtube', acct(oldId), acct(newId));
  await saveItems(pid, ids.map(ch));
  return pid;
}

beforeEach(async () => {
  await closeStore();
  await initStore();
});

describe('progress per account pair', () => {
  it('returns the same progress for the same pair and a new one for another pair', async () => {
    const p1 = await getOrCreateProgress('youtube', acct('o1'), acct('n1'));
    const p1again = await getOrCreateProgress('youtube', acct('o1'), acct('n1'));
    const p2 = await getOrCreateProgress('youtube', acct('o2'), acct('n1'));
    expect(p1again).toBe(p1);
    expect(p2).not.toBe(p1);
    expect(await findProgressForPair('youtube', 'o1', 'n1')).toBe(p1);
    expect(await findProgressForPair('youtube', 'o9', 'n9')).toBeNull();
  });
});

describe('channels', () => {
  it('saves channels picked and waiting by default', async () => {
    const pid = await seed();
    const rows = await getItems(pid);
    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.picked && r.status === 'waiting')).toBe(true);
  });

  it('keeps picks and statuses when the same list is saved again', async () => {
    const pid = await seed();
    await setPicked(pid, ['a'], false);
    await setStatus(pid, 'b', 'moved');
    await saveItems(pid, ['a', 'b', 'c', 'd'].map(ch));
    const rows = Object.fromEntries((await getItems(pid)).map((r) => [r.itemId, r]));
    expect(rows.a.picked).toBe(false);
    expect(rows.b.status).toBe('moved');
    expect(rows.d.status).toBe('waiting');
  });

  it('marks already-followed channels and unpicks them', async () => {
    const pid = await seed();
    await markAlreadyThere(pid, ['a', 'zzz']);
    const a = (await getItems(pid)).find((r) => r.itemId === 'a')!;
    expect(a.status).toBe('already_there');
    expect(a.picked).toBe(false);
  });

  it('does not change a channel that is already moved', async () => {
    const pid = await seed();
    await setStatus(pid, 'a', 'moved');
    await markAlreadyThere(pid, ['a']);
    expect((await getItems(pid)).find((r) => r.itemId === 'a')!.status).toBe('moved');
  });

  it('turns picked waiting channels into tomorrow and back', async () => {
    const pid = await seed();
    await setPicked(pid, ['c'], false);
    await setStatus(pid, 'a', 'moved');
    await markWaitingAsLater(pid);
    let s = Object.fromEntries((await getItems(pid)).map((r) => [r.itemId, r.status]));
    expect(s).toEqual({ a: 'moved', b: 'later', c: 'waiting' });
    await releaseLater(pid);
    s = Object.fromEntries((await getItems(pid)).map((r) => [r.itemId, r.status]));
    expect(s).toEqual({ a: 'moved', b: 'waiting', c: 'waiting' });
  });
});

describe('platforms, reasons, and order', () => {
  it('keeps the same two accounts on two platforms as two progresses', async () => {
    const a = await getOrCreateProgress('youtube', acct('o'), acct('n'));
    const b = await getOrCreateProgress('github', acct('o'), acct('n'));
    expect(b).not.toBe(a);
    await saveItems(a, [ch('x')]);
    await saveItems(b, [ch('y')]);
    expect((await listUnfinished('github')).map((p) => p.id)).toEqual([b]);
    expect((await listUnfinished('youtube')).map((p) => p.id)).toEqual([a]);
    expect(await listUnfinished()).toHaveLength(2);
  });

  it('saves the reason with a status and clears it with the next status', async () => {
    const pid = await seed();
    await setStatus(pid, 'a', 'couldnt_move', 'Account was deleted.');
    expect((await getItems(pid)).find((r) => r.itemId === 'a')!.reason).toBe('Account was deleted.');
    await setStatus(pid, 'a', 'waiting');
    expect((await getItems(pid)).find((r) => r.itemId === 'a')!.reason).toBeNull();
  });

  it('saves when the limit was hit and when the move can go on', async () => {
    const pid = await seed();
    await setLimitHit(pid, 1, 2);
    expect(await listUnfinished()).toMatchObject([{ limitHitAt: 1, resumeAt: 2 }]);
  });

  it('reads an unknown status as waiting', async () => {
    const pid = await seed();
    const db = await initStore();
    await db.runAsync("UPDATE progress_item SET status = 'from_the_future' WHERE item_id = 'a'");
    expect((await getItems(pid)).find((r) => r.itemId === 'a')!.status).toBe('waiting');
  });

  it('sorts by the position of the kind, then by title ignoring case', async () => {
    const pid = await getOrCreateProgress('github', acct('o'), acct('n'));
    await saveItems(pid, [
      { itemId: '1', kind: 'person', title: 'bob', thumbnailUrl: null, data: null },
      { itemId: '2', kind: 'repo', title: 'Zed', thumbnailUrl: null, data: null },
      { itemId: '3', kind: 'repo', title: 'apple', thumbnailUrl: null, data: null },
      { itemId: '4', kind: 'person', title: 'Amy', thumbnailUrl: null, data: null },
    ]);
    expect((await getItems(pid, ['repo', 'person'])).map((r) => r.title)).toEqual(['apple', 'Zed', 'Amy', 'bob']);
    expect((await getItems(pid, ['person', 'repo'])).map((r) => r.title)).toEqual(['Amy', 'bob', 'apple', 'Zed']);
  });
});

describe('unfinished list', () => {
  it('counts picked waiting and tomorrow channels and hides finished progresses', async () => {
    const p1 = await seed('o1', 'n1', ['a', 'b', 'c']);
    await setStatus(p1, 'a', 'moved');
    await setStatus(p1, 'b', 'couldnt_move');
    const p2 = await seed('o2', 'n2', ['x']);
    await setStatus(p2, 'x', 'moved');
    const list = await listUnfinished();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: p1, left: 1 });
    expect(list[0].oldAccount.handle).toBe('o1@x.com');
    expect(list[0].newAccount?.handle).toBe('n1@x.com');
  });

  it('records when the daily limit was hit', async () => {
    const pid = await seed();
    await setLimitHit(pid, 123, 456);
    expect((await listUnfinished())[0].limitHitAt).toBe(123);
  });
});

describe('deleting', () => {
  it('deleting a progress removes its channels too', async () => {
    const pid = await seed();
    await deleteProgress(pid);
    expect(await getItems(pid)).toEqual([]);
    expect(await listUnfinished()).toEqual([]);
  });

  it('delete all removes every progress', async () => {
    await seed('o1', 'n1');
    await seed('o2', 'n2');
    await deleteAll();
    expect(await listUnfinished()).toEqual([]);
  });
});

describe('30-day limit (YouTube API Developer Policies III.E.4.c)', () => {
  const DAY = 24 * 3_600_000;
  // A progress started this many days ago.
  async function seedAgo(days: number, oldId: string, newId: string) {
    const spy = jest.spyOn(Date, 'now').mockReturnValue(Date.now() - days * DAY);
    try {
      return await seed(oldId, newId);
    } finally {
      spy.mockRestore();
    }
  }

  it('deletes moves started before the cutoff with their items, and keeps newer ones', async () => {
    const old = await seedAgo(31, 'o1', 'n1');
    const fresh = await seedAgo(29, 'o2', 'n2');
    const gone = await deleteOlderThan(Date.now() - 30 * DAY, []);
    expect(gone).toEqual([{ id: old, unfinished: true }]);
    expect(await getItems(old)).toEqual([]);
    expect((await listUnfinished()).map((p) => p.id)).toEqual([fresh]);
  });

  it('keeps an old move it is told to keep', async () => {
    const old = await seedAgo(31, 'o1', 'n1');
    expect(await deleteOlderThan(Date.now() - 30 * DAY, [old])).toEqual([]);
    expect(await getItems(old)).toHaveLength(3);
  });

  it('reports a finished move as not unfinished', async () => {
    const old = await seedAgo(31, 'o1', 'n1');
    for (const id of ['a', 'b', 'c']) await setStatus(old, id, 'moved');
    expect(await deleteOlderThan(Date.now() - 30 * DAY, [])).toEqual([{ id: old, unfinished: false }]);
  });
});

describe('pace log', () => {
  it('stores adds per account key and returns those since a time, in order', async () => {
    const t = Date.now();
    await recordAdd('github:1', t + 20);
    await recordAdd('github:1', t + 10);
    await recordAdd('github:2', t + 15);
    expect(await addsSince('github:1', t)).toEqual([t + 10, t + 20]);
    expect(await addsSince('github:1', t + 15)).toEqual([t + 20]);
    expect(await addsSince('github:2', t)).toEqual([t + 15]);
  });

  it('deletes rows older than 1 hour on each write', async () => {
    await recordAdd('github:1', Date.now() - 2 * 3_600_000);
    await recordAdd('github:1', Date.now());
    expect(await addsSince('github:1', 0)).toHaveLength(1);
  });

  it('is emptied by delete all', async () => {
    await recordAdd('github:1', Date.now());
    await deleteAll();
    expect(await addsSince('github:1', 0)).toEqual([]);
  });
});

describe('progress with no new account (FR-GH-021)', () => {
  it('returns the same progress for the same old account and platform', async () => {
    const a = await getOrCreateProgress('github', acct('o1'), null);
    expect(await getOrCreateProgress('github', acct('o1'), null)).toBe(a);
    expect(await getOrCreateProgress('github', acct('o2'), null)).not.toBe(a);
    expect(await getOrCreateProgress('youtube', acct('o1'), null)).not.toBe(a);
  });

  it('shows in the unfinished list with no new account', async () => {
    const pid = await getOrCreateProgress('github', acct('o1'), null);
    await saveItems(pid, [ch('a'), ch('b')]);
    const [p] = await listUnfinished('github');
    expect(p).toMatchObject({ id: pid, left: 2, newAccount: null });
  });

  it('attachNew sets the new account on the same progress', async () => {
    const pid = await getOrCreateProgress('github', acct('o1'), null);
    await saveItems(pid, [ch('a')]);
    expect(await attachNew(pid, acct('n1'))).toBe(pid);
    expect(await findProgressForPair('github', 'o1', 'n1')).toBe(pid);
    expect((await listUnfinished('github'))[0].newAccount?.id).toBe('n1');
  });

  it('attachNew keeps the pair progress and deletes the one with no new account', async () => {
    const pair = await seed('o1', 'n1', ['a']);
    await setStatus(pair, 'a', 'moved');
    const draft = await getOrCreateProgress('youtube', acct('o1'), null);
    await saveItems(draft, [ch('a'), ch('b')]);
    expect(await attachNew(draft, acct('n1'))).toBe(pair);
    expect(await getItems(draft)).toEqual([]);
    expect((await getItems(pair)).map((c) => [c.itemId, c.status])).toEqual([['a', 'moved']]);
    expect(await listUnfinished('youtube')).toEqual([]);
  });

  it('saveItems drops waiting rows the old account no longer has and keeps finished ones', async () => {
    const pid = await seed('o1', 'n1', ['a', 'b', 'c', 'd']);
    await setStatus(pid, 'b', 'moved');
    await setStatus(pid, 'c', 'already_there');
    await setPicked(pid, ['d'], false);
    await saveItems(pid, [ch('e')]);
    const rows = await getItems(pid);
    expect(rows.map((c) => [c.itemId, c.status]).sort()).toEqual([
      ['b', 'moved'],
      ['c', 'already_there'],
      ['e', 'waiting'],
    ]);
  });
});

describe('work and default picks', () => {
  it('has no work until the driver saves some, and reads it back', async () => {
    const pid = await seed();
    expect((await getItems(pid)).every((r) => r.work === null)).toBe(true);
    await setWork(pid, 'a', '{"done":3}');
    const rows = Object.fromEntries((await getItems(pid)).map((r) => [r.itemId, r.work]));
    expect(rows).toEqual({ a: '{"done":3}', b: null, c: null });
  });

  it('saves a new item unpicked when asked, and picked when not', async () => {
    const pid = await getOrCreateProgress('youtube', acct('o1'), acct('n1'));
    await saveItems(pid, [ch('a'), { ...ch('b'), picked: false }]);
    const rows = Object.fromEntries((await getItems(pid)).map((r) => [r.itemId, r.picked]));
    expect(rows).toEqual({ a: true, b: false });
  });

  it('keeps pick, data, and work of an existing item when it is saved again', async () => {
    const pid = await getOrCreateProgress('youtube', acct('o1'), acct('n1'));
    await saveItems(pid, [{ ...ch('a'), data: '{"v":1}', picked: false }]);
    await setWork(pid, 'a', '{"done":2}');
    await saveItems(pid, [{ ...ch('a'), data: '{"v":2}', picked: true }]);
    const a = (await getItems(pid))[0];
    expect(a).toMatchObject({ picked: false, data: '{"v":1}', work: '{"done":2}' });
  });

  it('removes work with the progress', async () => {
    const pid = await seed();
    await setWork(pid, 'a', 'x');
    await deleteAll();
    expect(await getItems(pid)).toEqual([]);
  });

  it('keeps a copied playlist as moved with its work when the same list is read again', async () => {
    const pid = await getOrCreateProgress('youtube', acct('o1'), acct('n1'));
    const playlist = { itemId: 'playlist:PL1', kind: 'playlist', title: 'Music', thumbnailUrl: null, data: '{"videoIds":[]}', picked: false };
    await saveItems(pid, [playlist]);
    await setPicked(pid, ['playlist:PL1'], true);
    await setStatus(pid, 'playlist:PL1', 'moved', 'Moved as Music (2)');
    await saveItems(pid, [playlist]);
    expect((await getItems(pid))[0]).toMatchObject({ status: 'moved', picked: true, reason: 'Moved as Music (2)' });
  });
});

describe('mergeItems (spec 020)', () => {
  const pl = (id: string, title = `P-${id}`, data: string | null = '{"v":"old"}') => ({ itemId: id, kind: 'playlist', title, thumbnailUrl: null, data });
  const fresh = (item: { itemId: string; kind: string; title: string; thumbnailUrl: string | null; data: string | null }, picked = true) => ({ ...item, picked });
  const byId = async (pid: string) => Object.fromEntries((await getItems(pid)).map((c) => [c.itemId, c]));

  // One row per status, so every row of the Merge rules table is covered.
  async function seedAll() {
    const pid = await getOrCreateProgress('youtube', acct('o1'), acct('n1'));
    await saveItems(pid, [
      ch('waiting'), ch('later'), ch('couldnt'), ch('moved'), ch('there'), ch('moving'),
      pl('halfdone'), pl('fresh-pl'), pl('partial-pl'),
    ]);
    await setStatus(pid, 'later', 'later');
    await setStatus(pid, 'couldnt', 'couldnt_move', 'no');
    await setStatus(pid, 'moved', 'moved');
    await setStatus(pid, 'there', 'already_there');
    await setStatus(pid, 'moving', 'moving');
    await setStatus(pid, 'halfdone', 'later');
    await setWork(pid, 'halfdone', '{"name":"x","done":10,"skipped":0}');
    await setPicked(pid, ['waiting'], false);
    return pid;
  }

  it('updates name and picture of rows that are still there, and keeps pick, status, reason, and work', async () => {
    const pid = await seedAll();
    const ids = ['waiting', 'later', 'couldnt', 'moved', 'there', 'moving', 'halfdone'];
    const res = await mergeItems(pid, ids.map((id) => fresh({ ...ch(id), title: `New ${id}`, thumbnailUrl: 'u' }, true)).concat([fresh(pl('halfdone', 'New halfdone'))]), ['channel', 'playlist'], []);
    const rows = await byId(pid);
    expect(rows.waiting).toMatchObject({ title: 'New waiting', thumbnailUrl: 'u', picked: false, status: 'waiting' });
    expect(rows.moved).toMatchObject({ title: 'New moved', status: 'moved' });
    expect(rows.couldnt).toMatchObject({ status: 'couldnt_move', reason: 'no' });
    expect(rows.halfdone).toMatchObject({ title: 'New halfdone', status: 'later', work: '{"name":"x","done":10,"skipped":0}' });
    expect(res!.added).toBe(0);
  });

  it('replaces data only before moving starts', async () => {
    const pid = await seedAll();
    const newData = '{"v":"new"}';
    await mergeItems(pid, [fresh(pl('fresh-pl', 'P', newData)), fresh(pl('halfdone', 'P', newData)), fresh(pl('partial-pl', 'P', newData))], ['playlist'], ['partial-pl']);
    const rows = await byId(pid);
    expect(rows['fresh-pl'].data).toBe(newData);
    expect(rows.halfdone.data).toBe('{"v":"old"}');
    expect(rows['partial-pl'].data).toBe('{"v":"old"}');
  });

  it('keeps data of Moved, Already there, Couldn\'t move, and moving rows', async () => {
    const pid = await getOrCreateProgress('youtube', acct('o1'), acct('n1'));
    await saveItems(pid, ['m', 't', 'c', 'g'].map((id) => pl(id)));
    await setStatus(pid, 'm', 'moved');
    await setStatus(pid, 't', 'already_there');
    await setStatus(pid, 'c', 'couldnt_move');
    await setStatus(pid, 'g', 'moving');
    await mergeItems(pid, ['m', 't', 'c', 'g'].map((id) => fresh(pl(id, 'P', '{"v":"new"}'))), ['playlist'], []);
    for (const c of await getItems(pid)) expect(c.data).toBe('{"v":"old"}');
  });

  it('adds new items as waiting with the given pick, and skips a new item whose contents failed', async () => {
    const pid = await seedAll();
    const res = await mergeItems(pid, [fresh(ch('n1'), true), fresh(pl('n2'), false), fresh(pl('n3'))], ['channel', 'playlist'], ['n3']);
    const rows = await byId(pid);
    expect(rows.n1).toMatchObject({ status: 'waiting', picked: true });
    expect(rows.n2).toMatchObject({ status: 'waiting', picked: false });
    expect(rows.n3).toBeUndefined();
    expect(res!.added).toBe(2);
  });

  it('removes gone Waiting, Tomorrow, and Couldn\'t move rows, with or without work, and keeps the rest', async () => {
    const pid = await seedAll();
    const res = await mergeItems(pid, [], ['channel', 'playlist'], []);
    const rows = await byId(pid);
    expect(Object.keys(rows).sort()).toEqual(['moved', 'moving', 'there']);
    expect(res).toEqual({ added: 0, removed: 6 });
  });

  it('leaves kinds that were not read alone', async () => {
    const pid = await seedAll();
    const res = await mergeItems(pid, [fresh(pl('other-new'))], ['channel'], []);
    const rows = await byId(pid);
    expect(rows['fresh-pl']).toBeDefined();
    expect(rows.halfdone).toBeDefined();
    expect(rows['other-new']).toBeUndefined();
    expect(res!.added).toBe(0);
  });

  it('saves nothing when one statement fails (all or nothing)', async () => {
    const pid = await seedAll();
    const before = await getItems(pid);
    const bad = { ...ch('bad'), title: null as unknown as string, picked: true };
    await expect(mergeItems(pid, [fresh({ ...ch('waiting'), title: 'Changed' }), fresh(ch('new-ok')), bad], ['channel', 'playlist'], [])).rejects.toThrow();
    expect(await getItems(pid)).toEqual(before);
  });

  it('writes nothing when the progress is gone', async () => {
    const pid = await seedAll();
    await deleteProgress(pid);
    expect(await mergeItems(pid, [fresh(ch('x'))], ['channel'], [])).toBeNull();
    expect(await getItems(pid)).toEqual([]);
  });
});
